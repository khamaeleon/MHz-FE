import type { YoutubeItem } from '../api/youtube';

/**
 * 유튜브 즐겨찾기. 라디오와 같은 목록(prefs.favorites)에 'yt-<유튜브 id>' 로 넣는다.
 * 서버 목록의 번호(id)는 어드민에서 지웠다 다시 넣으면 바뀌므로 유튜브 id 를 쓴다.
 */
const PREFIX = 'yt-';

export const youtubeFavoriteId = (item: Pick<YoutubeItem, 'yt_id'>): string => `${PREFIX}${item.yt_id}`;

export const isYoutubeFavorite = (id: string): boolean => id.startsWith(PREFIX);

/** 어드민에서 뺀 항목이면 undefined */
export const findYoutubeFavorite = (id: string, items: YoutubeItem[]): YoutubeItem | undefined =>
  isYoutubeFavorite(id) ? items.find((item) => youtubeFavoriteId(item) === id) : undefined;
