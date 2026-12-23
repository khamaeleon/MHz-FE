import { API_URL, apiGet, isApiConfigured, useApi } from './client';

/**
 * 뮤직 > 유튜브: 어드민 '유튜브' 탭에서 검색해 고른 재생목록·영상 (MHz-BE GET /music/youtube).
 * 재생은 유튜브 공식 퍼가기 플레이어로만 — 서버의 /music/youtube/embed 페이지를 WebView 로 띄운다(LIVE 상단 플레이어, src/player/youtubeSession.ts).
 * YouTube API 정책상 오디오만 떼어 쓰거나 백그라운드에서 재생하지 않는다(라디오 엔진·잠금화면과 무관).
 */

export type YoutubeItem = {
  id: number;
  kind: 'playlist' | 'video';
  yt_id: string;
  title: string;
  channel_title: string | null;
  thumbnail_url: string | null;
};

export const getYoutubeItems = () => apiGet<YoutubeItem[]>('/music/youtube');

/** enabled 인 동안 목록을 받는다(5분마다 갱신) */
export function useYoutubeItems(enabled: boolean) {
  return useApi<YoutubeItem[]>(enabled && isApiConfigured ? 'music:youtube' : null, getYoutubeItems, {
    ttlMs: 60_000,
    refreshMs: 5 * 60_000,
  });
}

export function youtubeEmbedUrl(kind: YoutubeItem['kind'], ytId: string): string {
  return `${API_URL}/music/youtube/embed/${kind}/${encodeURIComponent(ytId)}`;
}
