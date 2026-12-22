import type { Channel } from './channels';

/**
 * 팟캐스트 채널 (MHz-BE GET /podcasts — 어드민 '채널 관리 > 팟캐스트 채널 / 채널 추가').
 * '뮤직' 카테고리는 앱 뮤직과 팟캐스트 양쪽에, 나머지는 팟캐스트의 해당 카테고리에 나온다.
 * 값이 있는 import 를 넣지 않는다(tests/podcasts.test.ts 가 node --test 로 바로 읽는다).
 */

export type PodcastCategory = 'music' | 'economy' | 'drama' | 'novel' | 'ebook' | 'asmr';

/** 표시 순서. MHz-BE src/music/podcasts.js PODCAST_CATEGORIES 와 같게 유지한다 */
export const PODCAST_CATEGORIES: { id: PodcastCategory; label: string }[] = [
  { id: 'music', label: '뮤직' },
  { id: 'economy', label: '경제' },
  { id: 'drama', label: '드라마' },
  { id: 'novel', label: '소설' },
  { id: 'ebook', label: 'e-book' },
  { id: 'asmr', label: 'ASMR' },
];

/** 서버 응답의 채널 하나 */
export type PodcastRow = {
  id: string;
  category: PodcastCategory;
  name: string;
  short_name: string;
  description: string | null;
  cover_url: string | null;
  /** rss 의 url 은 가장 최근 회차의 음원 주소 */
  source_type: 'stream' | 'hls' | 'pls' | 'rss';
  url: string;
  episode_title: string | null;
};

const PALETTE: [string, string][] = [
  ['#C2475B', '#2A0F16'],
  ['#5FA8D3', '#0F2433'],
  ['#B0783E', '#2B1A0B'],
  ['#7FB069', '#18260F'],
  ['#9A8FC2', '#1D1A2E'],
  ['#3E8FB5', '#0A2130'],
];

export function colorsFor(id: string): [string, string] {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** 모르는 카테고리·형식이거나 재생 주소가 없으면 false (서버가 먼저 새 값을 줘도 앱이 깨지지 않게) */
export function isPodcastRow(v: unknown): v is PodcastRow {
  if (typeof v !== 'object' || v === null) return false;
  const r = v as Partial<PodcastRow>;
  return (
    typeof r.id === 'string' &&
    typeof r.name === 'string' &&
    typeof r.url === 'string' &&
    r.url !== '' &&
    PODCAST_CATEGORIES.some((c) => c.id === r.category) &&
    ['stream', 'hls', 'pls', 'rss'].includes(r.source_type ?? '')
  );
}

export function podcastToChannel(row: PodcastRow, colors: [string, string] = colorsFor(row.id)): Channel {
  const inlive = /^https?:\/\/([^/]+\.)?inlive\.co\.kr(?=[:/]|$)/i.test(row.url);
  return {
    id: row.id,
    broadcaster: inlive ? 'inlive' : 'podcast',
    name: row.name,
    shortName: row.short_name || row.name.slice(0, 8),
    frequency: null,
    colors,
    cover: row.cover_url ?? undefined,
    subtitle: row.episode_title ?? row.description ?? undefined,
    resolver:
      row.source_type === 'pls'
        ? { type: 'pls', url: row.url }
        : row.source_type === 'hls'
          ? { type: 'url', url: row.url }
          : { type: 'url', url: row.url, format: 'progressive' },
    ...(row.source_type === 'rss' ? { onDemand: true } : null),
  };
}
