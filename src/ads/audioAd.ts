import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { AppState, Platform } from 'react-native';

import { audioAdUrl, getAudioAdSettings, getPrerollSettings, prerollMediaScriptNo } from './adSettings';
import { canPlayPreroll } from './prerollSettings';
import { parseVastAudio, type AudioAd } from './vast';

/**
 * 오디오 광고 (oaple DSP, VAST 3.0 XML). 두 가지 자리가 있다.
 * - 시작 광고: 앱 실행 시 1회 (playLaunchAudioAd)
 * - 채널 재생 전 광고(프리롤): 사용자가 채널을 고르면 라디오보다 먼저 (playPrerollAudioAd). 횟수 제한은 prerollAllowed(channelId)
 * 광고 지면 ID·켜고 끄기·횟수 제한은 adSettings.ts (서버 /config 의 audio_ads 로 바꿀 수 있음).
 *
 * 공통 흐름: 1) 광고 API 호출 → 2) 실제로 소리가 나기 시작하면 Impression URL 을 한 번 호출
 *  → 3) MediaFile mp3 를 VAST Duration 만큼 재생(파일이 더 길면 그 시점에 짧게 페이드아웃 후 정지, Duration 이 없으면 파일 끝까지).
 * 광고를 못 받거나 재생에 실패하면 조용히 넘어간다(라디오 재생에 영향 없음).
 * 한 번에 광고 하나만 재생한다. stopAudioAd() 는 받는 중이든 재생 중이든 멈추고 기다리던 쪽을 풀어 준다.
 *
 * expo-audio 로 재생하므로 Expo Go 와 개발 빌드 모두에서 동작한다.
 */

export type AudioAdKind = 'launch' | 'preroll';

const FETCH_TIMEOUT_MS = 6000;
/** Duration 이 없을 때 안전장치: 이 시간이 지나도 끝나지 않으면 정리한다 */
const MAX_PLAY_MS = 90_000;
/** Duration 에서 멈추기 직전 볼륨을 줄이는 시간 */
const FADE_MS = 800;
/** 이 시간 안에 소리가 나지 않으면(파일 오류 등) 포기한다 */
const START_TIMEOUT_MS = 10_000;

let player: AudioPlayer | null = null;
let finish: (() => void) | null = null;
let timers: ReturnType<typeof setTimeout>[] = [];
/** 지금 받는 중이거나 재생 중인 광고 종류 */
let activeKind: AudioAdKind | null = null;
/** stopAudioAd 가 부를 때마다 증가. 받는 동안 멈추라고 했는지 확인한다 */
let session = 0;
let launchPlayed = false;
/** 직전 프리롤이 (실제로 소리가 난 뒤) 끝난 시각 */
let lastPrerollEndedAt = 0;

function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

async function fetchAudioAd(url: string): Promise<AudioAd | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return parseVastAudio(await res.text());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/** 노출 보고: 결과는 기다리지 않고 한 번씩만 호출한다 */
function fireImpressions(urls: string[]) {
  for (const url of urls) {
    fetch(encodeURI(decodeURI(url))).catch(() => undefined);
  }
}

/** 지금 받는 중이거나 재생 중인 광고 종류 (없으면 null) */
export function currentAudioAd(): AudioAdKind | null {
  return activeKind;
}

/**
 * 광고 중에 앱이 백그라운드로 가면(홈 버튼 등) 광고를 끝내고 바로 다음(라디오)으로 넘어간다.
 * expo-audio 광고는 백그라운드에서 멈춰서(갤럭시 A17·Android 16 확인, shouldPlayInBackground 로도 안 됨)
 * 광고가 끝나기만 기다리던 라디오가 영영 시작되지 않았다. stopAudioAd 가 기다리던 쪽(controller·시작 광고)을 풀어 준다.
 */
AppState.addEventListener('change', (state) => {
  if (state === 'background' && activeKind) stopAudioAd();
});

/** 받는 중이거나 재생 중인 광고를 멈추고 정리한다 */
export function getAudioAdSession(): number { return session; }

export function stopAudioAd(expectedSession?: number) {
  if (expectedSession !== undefined && expectedSession !== session) return;
  session += 1;
  activeKind = null;
  clearTimers();
  if (player) {
    try {
      player.pause();
      player.remove();
    } catch {
      // 이미 정리됨
    }
    player = null;
  }
  const done = finish;
  finish = null;
  done?.();
}

/**
 * 광고 하나를 받아 재생하고, 끝나거나(또는 실패·중단되면) resolve 한다.
 * 반환값: 광고를 실제로 재생했는지
 */
async function playAudioAd(url: string, kind: AudioAdKind): Promise<boolean> {
  stopAudioAd(); // 이전 광고가 남아 있으면 정리
  const mySession = session;
  activeKind = kind;

  const ad = await fetchAudioAd(url);
  if (mySession !== session) return false; // 받는 사이 멈춤
  if (!ad) {
    activeKind = null;
    return false;
  }

  try {
    // Android 프리롤: 소리 없이 미리 틀어 둔 라디오(track-player)가 포커스를 잃고 멈추지 않게 포커스를 잡지 않는다
    // (player/controller.ts MUTED_RADIO_DURING_AD). 시작 광고는 기본값(다른 앱 소리를 잠시 멈춤)
    await setAudioModeAsync({
      playsInSilentMode: true,
      ...(Platform.OS === 'android' ? { interruptionMode: kind === 'preroll' ? 'mixWithOthers' : 'doNotMix' } : null),
    });
  } catch {
    // 오디오 모드 설정 실패해도 재생은 시도
  }
  if (mySession !== session) return false;

  return new Promise<boolean>((resolve) => {
    let started = false;
    const limitMs = ad.durationSec ? ad.durationSec * 1000 : null;
    // 안전장치: Duration 이 있으면 그보다 조금 더, 없으면 MAX_PLAY_MS
    timers.push(setTimeout(() => stopAudioAd(), limitMs ? limitMs + 15_000 : MAX_PLAY_MS));
    finish = () => resolve(started);

    /** 실제 재생이 시작된 시점부터 Duration 만큼 재생하고, 끝나기 직전 페이드아웃 */
    const scheduleDurationStop = () => {
      if (!limitMs) return;
      const fadeFrom = Math.max(0, limitMs - FADE_MS);
      const steps = 8;
      for (let i = 1; i <= steps; i++) {
        timers.push(
          setTimeout(
            () => {
              if (player) player.volume = Math.max(0, 1 - i / steps);
            },
            fadeFrom + (FADE_MS * i) / steps,
          ),
        );
      }
      timers.push(setTimeout(() => stopAudioAd(), limitMs));
    };

    try {
      player = createAudioPlayer({ uri: ad.mediaUrl });
      player.addListener('playbackStatusUpdate', (status) => {
        // 실제로 소리가 나기 시작한 순간 노출 1회
        if (!started && status.playing) {
          started = true;
          fireImpressions(ad.impressions);
          scheduleDurationStop();
        }
        if (status.didJustFinish) stopAudioAd();
      });
      player.play();
      timers.push(
        setTimeout(() => {
          if (!started) stopAudioAd();
        }, START_TIMEOUT_MS),
      );
    } catch {
      stopAudioAd();
      resolve(false);
    }
  });
}

/** 앱 실행당 한 번만: 시작 광고 (스플래시가 떠 있는 동안 시작 — app/_layout.tsx) */
export function playLaunchAudioAd(): Promise<boolean> {
  const { launch } = getAudioAdSettings();
  if (launchPlayed || !launch.enabled) return Promise.resolve(false);
  launchPlayed = true;
  return playAudioAd(audioAdUrl(launch.mediaScriptNo), 'launch');
}

/**
 * 지금 채널 재생 전 광고를 틀어도 되는지. 꺼져 있거나,
 * 어느 탭에서든 직전 프리롤이 끝난 지 해당 탭의 minIntervalSec이 안 지났으면 false.
 */
export function prerollAllowed(channelId: string): boolean {
  return canPlayPreroll(getPrerollSettings(channelId), lastPrerollEndedAt, Date.now());
}

/** 채널 재생 전 광고 (controller 가 사용자가 채널을 골랐을 때 prerollAllowed(channelId) 확인 후 부른다). 지면은 채널별 설정 */
export function playPrerollAudioAd(channelId: string): Promise<boolean> {
  if (!prerollAllowed(channelId)) return Promise.resolve(false);
  return playAudioAd(audioAdUrl(prerollMediaScriptNo(channelId)), 'preroll').then((played) => {
    // 실제로 재생한 광고만 횟수 제한에 센다(못 받거나 실패한 경우는 다음 선택 때 다시 시도)
    if (played) lastPrerollEndedAt = Date.now();
    return played;
  });
}
