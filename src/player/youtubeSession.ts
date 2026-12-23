import { AppState } from 'react-native';

import { loadAdSettingsWithin } from '../ads/adSettings';
import { getAudioAdSession, playPrerollAudioAd, prerollAllowed, stopAudioAd } from '../ads/audioAd';
import { youtubeAdChannelId } from '../ads/prerollSettings';
import type { YoutubeItem } from '../api/youtube';
import { clearYoutube, useYoutubeStore } from '../store/youtube';
import { cellularAllowed, suspendRadio } from './controller';
import { stepItem, type YoutubeCommand } from './youtubeMessage';

/**
 * 상단 플레이어(LIVE 탭)에서 유튜브 재생. 라디오와 동시에 나오지 않는다:
 * 유튜브를 열면 라디오를 멈추고, 라디오를 틀면 controller 가 유튜브를 닫는다.
 * YouTube 정책 때문에 플레이어가 보이는 동안만 재생한다(다른 화면·백그라운드에서는 멈춤, 돌아오면 처음부터).
 */

const get = useYoutubeStore.getState;
const set = useYoutubeStore.setState;

/** 우리가 튼 재생 전 광고 */
let adSession: number | undefined;
let send: ((command: YoutubeCommand) => void) | null = null;

/** 화면에 떠 있는 플레이어가 명령 받는 함수를 등록한다 */
export function registerYoutubePlayer(fn: (command: YoutubeCommand) => void): () => void {
  send = fn;
  return () => {
    if (send === fn) send = null;
  };
}

export function skipYoutubeAd() {
  if (adSession !== undefined) stopAudioAd(adSession);
  adSession = undefined;
}

async function prepare() {
  const token = get().token + 1;
  set({ token, phase: 'loading', status: null });
  const stale = () => get().token !== token;
  await suspendRadio().catch(() => undefined);
  await loadAdSettingsWithin(1500).catch(() => undefined);
  const item = get().item;
  if (stale() || !item) return;
  const adChannelId = youtubeAdChannelId(item.kind, item.yt_id);
  if (prerollAllowed(adChannelId) && AppState.currentState === 'active') {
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

/** LIVE 화면을 벗어남: 고른 것은 기억하고 재생만 멈춘다 */
export function suspendYoutube() {
  if (!get().item) return;
  set({ token: get().token + 1, phase: 'idle', status: null });
  skipYoutubeAd();
}

/** LIVE 화면으로 돌아옴 / 멈춘 상태에서 재생 */
export async function resumeYoutube(fromUser = false) {
  if (!get().item || get().phase !== 'idle') return;
  if (!(await cellularAllowed(fromUser))) return;
  if (get().item && get().phase === 'idle') await prepare();
}

export function toggleYoutube() {
  const { phase, status } = get();
  if (phase === 'idle') void resumeYoutube(true);
  else if (phase !== 'player') suspendYoutube();
  else if (status) send?.(status.playing ? 'pause' : 'play');
  // 상태를 못 받으면(예전 서버 페이지) 플레이어를 내려서 멈춘다
  else suspendYoutube();
}

export function stepYoutube(delta: number) {
  const { item, queue } = get();
  const next = item && stepItem(queue, item.id, delta);
  if (next) void openYoutube(next);
}
