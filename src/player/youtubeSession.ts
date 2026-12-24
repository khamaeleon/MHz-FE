import { AppState } from 'react-native';

import { loadAdSettingsWithin } from '../ads/adSettings';
import { getAudioAdSession, playPrerollAudioAd, prerollAllowed, stopAudioAd } from '../ads/audioAd';
import { youtubeAdChannelId } from '../ads/prerollSettings';
import { getYoutubeItems, type YoutubeItem } from '../api/youtube';
import { findYoutubeFavorite, youtubeFavoriteId } from '../data/youtubeFavorites';
import { usePlayerStore } from '../store/player';
import { usePrefs } from '../store/prefs';
import { clearYoutube, useYoutubeStore } from '../store/youtube';
import { cellularAllowed, suspendRadio } from './controller';
import { YT_BACKGROUND_TEST } from './youtubeBackground';
import { stepItem, type YoutubeCommand } from './youtubeMessage';

/**
 * 상단 플레이어(LIVE 탭)에서 유튜브 재생. 라디오와 동시에 나오지 않는다:
 * 유튜브를 열면 라디오를 멈추고, 라디오를 틀면 controller 가 유튜브를 닫는다.
 * 목록을 내려 영상이 안 보이거나 다른 화면·백그라운드로 가도 재생은 이어진다(youtubeBackground.ts 에서 끌 수 있음).
 */

const get = useYoutubeStore.getState;
const set = useYoutubeStore.setState;

/** 우리가 튼 재생 전 광고 */
let adSession: number | undefined;
type Send = (command: YoutubeCommand, time?: number) => void;
let send: Send | null = null;

/** 화면에 떠 있는 플레이어가 명령 받는 함수를 등록한다 */
export function registerYoutubePlayer(fn: Send): () => void {
  send = fn;
  return () => {
    if (send === fn) send = null;
  };
}

export function skipYoutubeAd() {
  if (adSession !== undefined) stopAudioAd(adSession);
  adSession = undefined;
}

async function prepare(preroll = true) {
  const token = get().token + 1;
  set({ token, phase: 'loading', status: null });
  const stale = () => get().token !== token;
  // 백그라운드 재생이면 라디오 알림을 내려서 알림·잠금화면 플레이어가 둘이 되지 않게 한다
  await suspendRadio(YT_BACKGROUND_TEST).catch(() => undefined);
  await loadAdSettingsWithin(1500).catch(() => undefined);
  const item = get().item;
  if (stale() || !item) return;
  const adChannelId = youtubeAdChannelId(item.kind, item.yt_id);
  if (preroll && prerollAllowed(adChannelId) && AppState.currentState === 'active') {
    set({ phase: 'ad' });
    const playing = playPrerollAudioAd(adChannelId);
    adSession = getAudioAdSession();
    await playing.catch(() => false);
    if (stale()) return;
    adSession = undefined;
  }
  set({ phase: 'player' });
}

export async function openYoutube(item: YoutubeItem) {
  const now = get();
  if (now.item?.id === item.id && now.phase !== 'idle') return;
  if (!(await cellularAllowed())) return;
  usePrefs.getState().markPlayed(youtubeFavoriteId(item));
  // 광고가 나오는 중에 다른 것을 고르면 라디오처럼 광고는 이어 듣고 마지막에 고른 것을 튼다
  if (get().item && get().phase === 'ad') {
    set({ item });
    return;
  }
  set({ item });
  await prepare();
}

export function closeYoutube() {
  clearYoutube();
  skipYoutubeAd();
}

/** LIVE 화면을 벗어남. 백그라운드 재생이면 이어서 재생한다 */
export function leaveYoutube() {
  if (YT_BACKGROUND_TEST) send?.('left');
  else suspendYoutube();
}

/** LIVE 화면으로 돌아옴 */
export function returnYoutube() {
  if (!YT_BACKGROUND_TEST) void resumeYoutube();
}

/** 고른 것은 기억하고 재생만 멈춘다 */
export function suspendYoutube() {
  if (!get().item) return;
  set({ token: get().token + 1, phase: 'idle', status: null });
  skipYoutubeAd();
}

/** 앱을 켰을 때 마지막에 들은 유튜브를 멈춘 상태로 올려 둔다. 어드민에서 뺐거나 목록을 못 받으면 아무것도 하지 않는다 */
export async function restoreYoutube(savedId: string) {
  const item = findYoutubeFavorite(savedId, await getYoutubeItems().catch(() => []));
  // 목록을 받는 사이 사용자가 다른 것을 틀었으면 그대로 둔다
  if (item && !get().item && !usePlayerStore.getState().currentId) set({ item, phase: 'idle', status: null });
}

/** 멈춘 상태에서 다시 재생. preroll=false 면 재생 전 광고 없이(앱을 켤 때 자동 재생) */
export async function resumeYoutube(fromUser = false, preroll = true) {
  if (!get().item || get().phase !== 'idle') return;
  if (!(await cellularAllowed(fromUser))) return;
  if (get().item && get().phase === 'idle') await prepare(preroll);
}

export function toggleYoutube() {
  const { phase, status } = get();
  if (phase === 'idle') void resumeYoutube(true);
  else if (phase !== 'player') suspendYoutube();
  else if (status) send?.(status.playing ? 'pause' : 'play');
  // 상태를 못 받으면(예전 서버 페이지) 플레이어를 내려서 멈춘다
  else suspendYoutube();
}

/** 재생 위치를 옮긴다(초). 화면은 플레이어의 답을 기다리지 않고 바로 옮긴다 */
export function seekYoutube(time: number) {
  const { status } = get();
  if (!send || !status) return;
  send('seek', time);
  set({ status: { ...status, time } });
}

export function stepYoutube(delta: number) {
  const { item, queue } = get();
  const next = item && stepItem(queue, item.id, delta);
  if (next) void openYoutube(next);
}
