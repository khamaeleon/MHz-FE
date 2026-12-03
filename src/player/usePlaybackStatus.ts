import { usePlayerStore } from '../store/player';
import { useEngineStatus } from './engine';

/**
 * 화면에 보여 줄 재생 상태. 채널을 고르면 스트림 주소 받기·버퍼링·채널 재생 전 광고(프리롤) 중에도
 * 바로 '재생 중'으로 보여 준다(로딩 표시 없음). 재생에 실패하면 controller 가 loading 을 풀어 재생 전 상태로 돌아간다.
 */
export function usePlaybackStatus() {
  const { isPlaying, isBuffering } = useEngineStatus();
  const starting = usePlayerStore((s) => s.loading || s.adPlaying);
  return { isPlaying: isPlaying || isBuffering || starting };
}
