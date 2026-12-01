import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import { AUDIO_AD_URL } from './config';
import { parseVastAudio, type AudioAd } from './vast';

/**
 * 앱 시작 시 오디오 광고 (oaple DSP, VAST 3.0 XML).
 * 1) 광고 API 호출 → 2) 재생을 시작할 때 Impression URL 을 한 번 호출 → 3) MediaFile mp3 를 VAST Duration 만큼 재생.
 *    (파일이 Duration 보다 길면 그 시점에 짧게 페이드아웃하고 멈춘다. Duration 이 없으면 파일 끝까지)
 * 광고를 못 받거나 재생에 실패하면 조용히 넘어간다(앱 사용에 영향 없음).
 * 라디오와 겹치지 않도록, 사용자가 채널을 재생하면 controller 가 stopAudioAd() 로 광고를 멈춘다.
 *
 * expo-audio 로 재생하므로 Expo Go 와 개발 빌드 모두에서 동작한다.
 */

const FETCH_TIMEOUT_MS = 6000;
/** Duration 이 없을 때 안전장치: 이 시간이 지나도 끝나지 않으면 정리한다 */
const MAX_PLAY_MS = 90_000;
/** Duration 에서 멈추기 직전 볼륨을 줄이는 시간 */
const FADE_MS = 800;

let player: AudioPlayer | null = null;
let finish: (() => void) | null = null;
let played = false;
let timers: ReturnType<typeof setTimeout>[] = [];

function clearTimers() {
  timers.forEach(clearTimeout);
  timers = [];
}

async function fetchAudioAd(): Promise<AudioAd | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(AUDIO_AD_URL, { signal: controller.signal });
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

/** 재생 중인 광고를 멈추고 정리한다(채널 재생 시 controller 가 부른다) */
export function stopAudioAd() {
  clearTimers();
  if (!player) return;
  try {
    player.pause();
    player.remove();
  } catch {
    // 이미 정리됨
  }
  player = null;
  const done = finish;
  finish = null;
  done?.();
}

/**
 * 앱 실행당 한 번만: 광고를 받아 재생하고, 끝나거나(또는 실패·중단되면) resolve 한다.
 * 반환값: 광고를 실제로 재생했는지
 */
export async function playLaunchAudioAd(): Promise<boolean> {
  if (played) return false;
  played = true;

  const ad = await fetchAudioAd();
  if (!ad) return false;

  try {
    await setAudioModeAsync({ playsInSilentMode: true });
  } catch {
    // 오디오 모드 설정 실패해도 재생은 시도
  }

  return new Promise<boolean>((resolve) => {
    let started = false;
    const limitMs = ad.durationSec ? ad.durationSec * 1000 : null;
    // 안전장치: Duration 이 있으면 그보다 조금 더, 없으면 MAX_PLAY_MS
    timers.push(setTimeout(stopAudioAd, limitMs ? limitMs + 15_000 : MAX_PLAY_MS));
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
      timers.push(setTimeout(stopAudioAd, limitMs));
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
      // 일정 시간 안에 재생이 시작되지 않으면(파일 오류 등) 포기
      timers.push(
        setTimeout(() => {
          if (!started) stopAudioAd();
        }, 10_000),
      );
    } catch {
      stopAudioAd();
      resolve(false);
    }
  });
}
