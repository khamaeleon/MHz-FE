import { create } from 'zustand';

type PlayerState = {
  currentId: string | null;
  /** 스트림 URL을 받아오는 중 */
  loading: boolean;
  error: string | null;
  /** 채널 재생 전 오디오 광고(프리롤)가 나오는 중 */
  adPlaying: boolean;
};

export const usePlayerStore = create<PlayerState>(() => ({
  currentId: null,
  loading: false,
  error: null,
  adPlaying: false,
}));
