import NetInfo, { type NetInfoState } from '@react-native-community/netinfo';
import { Alert } from 'react-native';

import { usePrefs } from '../store/prefs';
import { pause } from './controller';
import { isStreamActive } from './engine';
import { suspendYoutube } from './youtubeSession';
import { useYoutubeStore } from '../store/youtube';

/**
 * '셀룰러 데이터로 재생'이 꺼져 있을 때, 재생 도중에도 셀룰러를 쓰지 않게 지킨다.
 * - 재생 중 Wi-Fi → 셀룰러로 바뀌면 라디오·보이는 라디오를 멈추고 안내한다.
 * - 셀룰러로 듣는 중에 설정을 끄면 바로 멈춘다.
 * 재생을 시작하는 순간의 확인은 controller(라디오)와 useVisualRadio(영상)가 한다.
 */

/** 지금 켜져 있는 보이는 라디오를 끄는 함수 (useVisualRadio 가 켜져 있는 동안만 등록) */
let stopVisual: (() => void) | null = null;

export function registerVisualStop(fn: () => void): () => void {
  stopVisual = fn;
  return () => {
    if (stopVisual === fn) stopVisual = null;
  };
}

async function enforce(state: Pick<NetInfoState, 'type'>) {
  if (usePrefs.getState().settings.cellular || state.type !== 'cellular') return;
  let stopped = false;
  if (stopVisual) {
    stopVisual();
    stopped = true;
  }
  const youtube = useYoutubeStore.getState();
  if (youtube.item && youtube.phase !== 'idle') {
    suspendYoutube();
    stopped = true;
  }
  try {
    if (await isStreamActive()) {
      await pause();
      stopped = true;
    }
  } catch {
    // 엔진이 아직 준비되지 않았으면 멈출 것도 없다
  }
  if (stopped) {
    Alert.alert(
      '셀룰러 데이터로 바뀌어 재생을 멈췄어요',
      'Wi-Fi에 다시 연결하거나 마이 > 셀룰러 데이터로 재생을 켜면 계속 들을 수 있어요.',
    );
  }
}

let started = false;

/** 앱 시작 시 한 번 (app/_layout.tsx) */
export function startCellularGuard() {
  if (started) return;
  started = true;
  NetInfo.addEventListener((state) => void enforce(state));
  usePrefs.subscribe((s, prev) => {
    if (prev.settings.cellular && !s.settings.cellular) {
      void NetInfo.fetch().then(enforce);
    }
  });
}
