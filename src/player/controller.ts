import NetInfo from '@react-native-community/netinfo';
import { Alert, Platform } from 'react-native';

import { currentAudioAd, playPrerollAudioAd, prerollAllowed, stopAudioAd } from '../ads/audioAd';
import { activeChannels } from '../data/activeChannels';
import { getChannel } from '../data/channels';
import { isLiveChannelId, isPodcastChannelId, liveChannels, podcastCategory, podcasts } from '../data/musicChannels';
import { usePlayerStore } from '../store/player';
import { usePrefs } from '../store/prefs';
import { clearYoutube, useYoutubeStore } from '../store/youtube';
import { isStreamActive, pauseStream, playStream, resumeStream, setStreamVolume, stopStream } from './engine';

/** 화면과 잠금화면(service.ts)이 같이 쓰는 재생 명령 모음 */

let requestSeq = 0;
let retriedFor: string | null = null;

type StartOptions = { fromUser?: boolean; isRetry?: boolean; preroll?: boolean };

/** 나오고 있는 채널 재생 전 광고(프리롤). 끝나거나 멈추면 resolve */
let prerollWait: Promise<boolean> | null = null;

/**
 * Android: 프리롤 광고 동안 라디오를 멈추지 않고 소리만 끈 채(볼륨 0) 미리 틀어 두고, 광고가 끝나면 소리를 켠다.
 * 라디오를 멈춰 두면 track-player 재생 서비스가 5초 뒤 포그라운드에서 내려와서, 광고 중에 화면을 잠그면
 * (백그라운드 → 광고 정지 → 라디오 시작) 백그라운드에서 포그라운드 서비스를 다시 시작해야 했고 갤럭시에서 앱이 꺼졌다.
 * 미리 틀어 두면 재생 서비스·알림 플레이어가 광고 내내 살아 있고, 광고가 끝나면 버퍼링 없이 바로 나온다.
 * 광고(expo-audio)는 Android 에서 오디오 포커스를 잡지 않게 해(audioAd.ts) 소리 없는 라디오가 멈추지 않는다.
 */
const MUTED_RADIO_DURING_AD = Platform.OS === 'android';

/**
 * 보이는 라디오가 켜져 있는 동안 라디오는 멈추지 않고 소리만 끈 채 계속 튼다(useVisualRadio).
 * 앱이 백그라운드로 가면 영상(expo-video)은 멈추지만, 라디오는 재생 서비스·알림 플레이어와 함께 살아 있어
 * 소리만 켜면 끊김 없이 이어서 들린다. (라디오를 멈춰 두면 백그라운드에서 재생 서비스를 다시 시작해야 해서
 * 재생이 멈춘 채로 남았다 — 2026-12-18 사용자 보고)
 */
let radioMuted = false;
const radioVolume = () => (radioMuted ? 0 : 1);

/**
 * 라디오 소리 끄기/켜기(재생은 그대로). apply=false 면 표시만 바꾸고 볼륨은 다음 재생 때 반영.
 * 프리롤 광고 중(Android 는 라디오를 소리 없이 틀어 둠)에는 광고가 끝날 때 controller 가 볼륨을 맞추므로 건드리지 않는다.
 */
export async function setRadioMuted(muted: boolean, apply = true) {
  radioMuted = muted;
  if (!apply || (MUTED_RADIO_DURING_AD && currentAudioAd() === 'preroll')) return;
  await setStreamVolume(radioVolume()).catch(() => undefined);
}

/** 라디오가 지금 재생 중인지(소리를 꺼 둔 경우도 포함) */
export async function isRadioActive(): Promise<boolean> {
  return isStreamActive().catch(() => false);
}

async function blockedByCellular(fromUser: boolean): Promise<boolean> {
  if (usePrefs.getState().settings.cellular) return false;
  const net = await NetInfo.fetch();
  if (net.type !== 'cellular') return false;
  if (fromUser) {
    Alert.alert(
      '셀룰러 데이터 재생이 꺼져 있어요',
      '마이 > 셀룰러 데이터로 재생을 켜면 Wi-Fi가 아닐 때도 들을 수 있어요.',
    );
  }
  return true;
}

/**
 * 지금 재생을 시작해도 되는지(셀룰러 데이터 설정). 보이는 라디오처럼 controller 를 거치지 않는 재생에서 쓴다.
 * fromUser 면 막힐 때 안내를 띄운다.
 */
export async function cellularAllowed(fromUser = true): Promise<boolean> {
  return !(await blockedByCellular(fromUser));
}

async function start(id: string, { fromUser = false, isRetry = false, preroll = false }: StartOptions) {
  const channel = getChannel(id);
  if (!channel) return;
  clearYoutube(); // 상단 플레이어는 하나: 라디오를 틀면 유튜브는 끝난다
  const adKind = currentAudioAd();
  // 프리롤이 나오는 중에 다른 채널을 또 고르면 광고는 이어서 듣고, 끝나면 마지막에 고른 채널을 튼다
  const joinPreroll = preroll && adKind === 'preroll' && prerollWait !== null;
  // 그 밖의 광고(시작 광고 등)가 나오는 중이면 멈추고 라디오로 넘어간다
  if (!joinPreroll) stopAudioAd();
  if (await blockedByCellular(fromUser)) return;

  const seq = ++requestSeq;
  if (!isRetry) retriedFor = null;
  usePlayerStore.setState({ currentId: id, loading: true, error: null });
  usePrefs.getState().markPlayed(id);

  // 채널 재생 전 광고. 시작 광고를 듣다가 고른 경우는 방금 광고를 들었으니 건너뛰고,
  // 횟수 제한(직전 광고가 끝나고 10초 안 등, prerollAllowed)에 걸리면 광고 없이 바로 튼다
  /** Android: 광고 동안 소리 없이 미리 틀어 둔 라디오 */
  let mutedRadio: Promise<void> | null = null;
  if (preroll && adKind !== 'launch' && (joinPreroll || prerollAllowed(id))) {
    if (MUTED_RADIO_DURING_AD) {
      await setStreamVolume(0).catch(() => undefined);
      if (seq !== requestSeq) return;
      mutedRadio = playStream(channel, () => seq === requestSeq);
      mutedRadio.catch(() => undefined); // 오류는 광고가 끝난 뒤 아래에서 처리
    }
    if (!joinPreroll) {
      // 광고와 라디오가 겹치지 않게 지금 나오는 라디오를 먼저 멈춘다 (Android 는 위에서 소리만 껐다)
      if (!MUTED_RADIO_DURING_AD) await stopStream().catch(() => undefined);
      if (seq !== requestSeq) return;
      usePlayerStore.setState({ adPlaying: true });
      const wait: Promise<boolean> = playPrerollAudioAd(id).finally(() => {
        if (prerollWait !== wait) return; // 이미 다음 광고가 시작됐으면 건드리지 않는다
        prerollWait = null;
        usePlayerStore.setState({ adPlaying: false });
      });
      prerollWait = wait;
    }
    await prerollWait;
    // 광고 중에 다른 채널을 골랐거나 멈췄으면 여기서 끝
    if (seq !== requestSeq) return;
  }

  try {
    await setStreamVolume(radioVolume()).catch(() => undefined);
    await (mutedRadio ?? playStream(channel, () => seq === requestSeq));
    if (seq === requestSeq) usePlayerStore.setState({ loading: false });
  } catch (e) {
    if (seq !== requestSeq) return;
    const message = e instanceof Error ? e.message : '알 수 없는 오류';
    usePlayerStore.setState({ loading: false, error: message });
    if (fromUser) Alert.alert('재생할 수 없어요', message);
  }
}

/** 사용자가 채널을 고르면(fromUser) 채널 재생 전 광고를 먼저 튼다. 자동 재생·잠금화면 조작은 광고 없이 */
export function playChannelById(id: string, opts: { fromUser?: boolean } = {}) {
  return start(id, { fromUser: opts.fromUser, preroll: opts.fromUser });
}

/** 프리롤 광고 중이면 광고를 멈추고 이어질 라디오 재생도 취소한다 */
function cancelPreroll(): boolean {
  if (currentAudioAd() !== 'preroll') return false;
  requestSeq++;
  stopAudioAd();
  usePlayerStore.setState({ loading: false });
  // 광고 동안 소리 없이 틀어 둔 라디오도 멈추고 소리는 되돌린다
  if (MUTED_RADIO_DURING_AD) void pauseStream().finally(() => setStreamVolume(radioVolume()).catch(() => undefined));
  return true;
}

/** 라이브는 멈춘 지점부터 이어 들을 수 없으니, 다시 재생할 때 새 URL로 현재 방송에 붙는다. 팟캐스트 회차는 멈춘 곳부터 잇는다. */
export async function resume(fromUser = false) {
  const { currentId } = usePlayerStore.getState();
  if (!currentId) return;
  if (getChannel(currentId)?.onDemand) {
    if (await blockedByCellular(fromUser)) return;
    clearYoutube();
    if (await resumeStream(currentId).catch(() => false)) return;
  }
  await start(currentId, { fromUser });
}

export async function pause() {
  if (cancelPreroll()) return;
  await pauseStream();
}

/** 유튜브를 틀기 전에 라디오를 멈춘다. 주소를 받는 중이던 재생도 취소해서 나중에 겹쳐 나오지 않게 한다 */
export async function suspendRadio(release = false) {
  // release: 알림 플레이어까지 내린다. 팟캐스트 회차는 멈춘 곳을 기억하도록 일시정지만
  if (release && !getChannel(usePlayerStore.getState().currentId)?.onDemand) return stop();
  cancelPreroll();
  requestSeq++;
  usePlayerStore.setState({ loading: false });
  await pauseStream();
}

export async function stop() {
  cancelPreroll();
  requestSeq++;
  await stopStream();
  usePlayerStore.setState({ loading: false });
}

export async function togglePlay() {
  const active = await isStreamActive();
  if (active || usePlayerStore.getState().loading) await pause();
  else await resume(true);
}

function step(delta: number, fromUser: boolean) {
  const { currentId } = usePlayerStore.getState();
  // 팟캐스트 채널은 같은 카테고리끼리, 인라이브 라이브 방송은 지금 방송 중인 라이브끼리, 아니면 라디오 채널끼리.
  // 라디오는 어드민에서 끈 채널을 건너뛴다. 지금 채널이 꺼졌거나 끝난 방송이면 목록 처음부터
  const category = currentId && isPodcastChannelId(currentId) ? podcastCategory(currentId) : undefined;
  const siblings = category ? podcasts().filter((p) => p.category === category).map((p) => p.channel) : [];
  const list = siblings.length > 0
    ? siblings
    : isLiveChannelId(currentId) && liveChannels().length > 0
      ? liveChannels()
      : activeChannels();
  const index = Math.max(0, list.findIndex((c) => c.id === currentId));
  const next = list[(index + delta + list.length) % list.length];
  // 화면의 이전/다음 버튼도 채널 고르기라 광고를 먼저 튼다(잠금화면 버튼은 fromUser=false 라 광고 없음)
  return start(next.id, { fromUser, preroll: fromUser });
}

export const playNext = (fromUser = false) => step(1, fromUser);
export const playPrev = (fromUser = false) => step(-1, fromUser);

/** 재생 오류가 나면 토큰이 만료됐을 수 있으니 새 URL로 한 번만 다시 시도한다. */
export async function retryCurrent() {
  const { currentId } = usePlayerStore.getState();
  // 유튜브를 보는 중이면 멈춰 둔 라디오를 되살리지 않는다
  if (!currentId || useYoutubeStore.getState().item) return;
  if (retriedFor === currentId) {
    usePlayerStore.setState({ loading: false, error: '스트림이 끊겼어요. 잠시 후 다시 시도해 주세요.' });
    return;
  }
  retriedFor = currentId;
  await start(currentId, { isRetry: true });
}
