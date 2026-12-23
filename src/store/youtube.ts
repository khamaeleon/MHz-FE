import { create } from 'zustand';

import type { YoutubeItem } from '../api/youtube';
import type { YoutubeStatus } from '../player/youtubeMessage';

/** 상단 플레이어에서 재생 중인 유튜브. 상태만 둔다(동작은 src/player/youtubeSession.ts) */
type YoutubeState = {
  /** null 이면 상단 플레이어는 라디오 */
  item: YoutubeItem | null;
  /** loading 준비 중 · ad 재생 전 광고 · player 유튜브 플레이어 표시 · idle 멈춤(플레이어 없음) */
  phase: 'loading' | 'ad' | 'player' | 'idle';
  /** 퍼가기 페이지가 알려 준 상태. null 이면 아직 못 받음(예전 서버 페이지면 계속 null) */
  status: YoutubeStatus | null;
  /** 이전/다음 버튼이 도는 목록 */
  queue: YoutubeItem[];
  /** 고르거나 닫을 때마다 증가. 기다리던 준비 과정이 아직 유효한지 확인한다 */
  token: number;
};

export const useYoutubeStore = create<YoutubeState>(() => ({ item: null, phase: 'idle', status: null, queue: [], token: 0 }));

/** 유튜브를 끝내고 상단 플레이어를 라디오로 되돌린다. 라디오를 시작할 때 controller 도 부른다 */
export function clearYoutube() {
  const { item, token } = useYoutubeStore.getState();
  if (item) useYoutubeStore.setState({ item: null, phase: 'idle', status: null, token: token + 1 });
}
