import type { ChannelLive } from '../api/client';
import type { LiveLoadState } from '../api/musicLive';
import type { YoutubeItem } from '../api/youtube';
import { CATEGORIES, type Channel } from '../data/channels';
import { MUSIC_CHANNELS, musicCategory, type LiveChannel, type MusicCategory } from '../data/musicChannels';

/**
 * LIVE 탭 목록을 '줄' 단위로 만든다. 카드(채널·광고)는 두 장씩 한 줄, 구역 제목·빈 안내는 한 줄을 다 쓴다.
 * (FlatList numColumns 로는 한 줄 전체를 쓰는 구역 제목을 넣을 수 없어서 줄을 직접 묶는다)
 */

export type Cell =
  | { kind: 'channel'; key: string; channel: Channel; now?: ChannelLive['now']; subtitle?: string }
  | { kind: 'ad'; key: string; slot: number }
  | { kind: 'youtube'; key: string; item: YoutubeItem };

export type Row =
  | { kind: 'cells'; key: string; cells: Cell[] }
  | { kind: 'section'; key: string; title: string; note?: string; action?: { label: string; onPress: () => void } }
  | { kind: 'empty'; key: string; text: string; onRetry?: () => void };

/** 대카테고리 */
export type Group = 'radio' | 'music';

export const GROUPS: { id: Group; label: string }[] = [
  { id: 'radio', label: '라디오' },
  { id: 'music', label: '뮤직' },
];

/** 뮤직 하위 분류: 전체 · 라이브(인라이브 회원 방송) · 유튜브(어드민이 고른 영상) · 인스테이션 분류 */
export type MusicCategoryId = 'all' | 'live' | 'youtube' | MusicCategory;

export const MUSIC_SUBCATEGORIES: { id: MusicCategoryId; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'live', label: '라이브' },
  { id: 'youtube', label: '유튜브' },
  { id: 'pop', label: '팝·가요' },
  { id: 'instrumental', label: '연주·집중' },
  { id: 'asmr', label: 'ASMR' },
];

/** '뮤직 > 전체' 에 보여 주는 인기 라이브 방송 수 (나머지는 '더보기' → 라이브) */
const POPULAR_LIVE = 6;
/** '뮤직 > 전체' 에 보여 주는 유튜브 수 (나머지는 '더보기' → 유튜브) */
const PREVIEW_YOUTUBE = 4;

/**
 * 광고 위치. 라디오 '전체'는 채널 8개마다 1개씩 최대 3개(30채널 기준 8·16·24번째 뒤),
 * 다른 분류·뮤직 목록은 가운데쯤(최대 8번째 뒤)에 1개만.
 */
const AD_EVERY = 8;
const AD_MAX = 3;

export function adPositions(count: number, many: boolean): number[] {
  if (count === 0) return [];
  if (!many) return [Math.min(AD_EVERY, Math.ceil(count / 2))];
  const at: number[] = [];
  for (let i = AD_EVERY; i < count && at.length < AD_MAX; i += AD_EVERY) at.push(i);
  return at;
}

/** 정해진 위치(채널 n개 뒤)에 광고 칸을 끼운다. 칸 번호(slot)는 1부터 — 받아 둔 광고를 칸 번호로 다시 쓴다 */
function withAds(cells: Cell[], ads: number[], firstSlot = 1): Cell[] {
  const out: Cell[] = [];
  cells.forEach((cell, i) => {
    out.push(cell);
    const n = ads.indexOf(i + 1);
    if (n >= 0) out.push({ kind: 'ad', key: `ad-${firstSlot + n}`, slot: firstSlot + n });
  });
  return out;
}

function pushPairs(rows: Row[], cells: Cell[]) {
  for (let i = 0; i < cells.length; i += 2) {
    const pair = cells.slice(i, i + 2);
    rows.push({ kind: 'cells', key: pair.map((c) => c.key).join('|'), cells: pair });
  }
}

const favoritesFirst = (favorites: string[]) => (a: Channel, b: Channel) =>
  (favorites.includes(a.id) ? 0 : 1) - (favorites.includes(b.id) ? 0 : 1);

/** 라디오: 분류에 맞는 채널을 즐겨찾기 먼저, 나머지는 원래 순서로(재생·선택에 따라 순서가 바뀌지 않는다) */
export function radioRows(args: {
  channels: Channel[];
  favorites: string[];
  categoryId: string;
  live: Map<string, ChannelLive>;
}): Row[] {
  const { channels, favorites, categoryId, live } = args;
  const allowed = CATEGORIES.find((c) => c.id === categoryId)?.broadcasters ?? null;
  const list = channels.filter((c) => !allowed || allowed.includes(c.broadcaster)).sort(favoritesFirst(favorites));
  const cells = list.map<Cell>((channel) => ({
    kind: 'channel',
    key: channel.id,
    channel,
    now: live.get(channel.id)?.now ?? null,
  }));
  const rows: Row[] = [];
  pushPairs(rows, withAds(cells, adPositions(cells.length, categoryId === 'all')));
  return rows;
}

function liveSubtitle({ room }: LiveChannel): string {
  return `👤 ${room.listeners.toLocaleString()} · ${room.title || room.dj}`;
}

/** 라이브 방송 장르(방송국이 고른 첫 번째 해시태그) — 많은 순 */
export function liveTags(rooms: LiveChannel[]): string[] {
  const count = new Map<string, number>();
  for (const { room } of rooms) if (room.tags[0]) count.set(room.tags[0], (count.get(room.tags[0]) ?? 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([tag]) => tag);
}

/** 뮤직: 인스테이션(24시간 음악·ASMR) + 인라이브 라이브 방송 */
export function musicRows(args: {
  favorites: string[];
  categoryId: MusicCategoryId;
  liveTag: string | null;
  live: LiveChannel[];
  liveState: LiveLoadState;
  reloadLive: () => void;
  showAllLive: () => void;
  songs: Record<string, string | null>;
  youtube: YoutubeItem[];
  youtubeError: string | null;
  reloadYoutube: () => void;
  showAllYoutube: () => void;
}): Row[] {
  const { favorites, categoryId, liveTag, live, liveState, reloadLive, showAllLive, songs } = args;
  const { youtube, youtubeError, reloadYoutube, showAllYoutube } = args;
  const sort = favoritesFirst(favorites);
  const rows: Row[] = [];

  // 유튜브: '전체'에서는 앞의 몇 개만(어드민 순서), '유튜브'에서는 전부. 유튜브만 보는 화면이면 다른 구역은 없다
  const youtubeRows = (preview: boolean) => {
    const items = preview ? youtube.slice(0, PREVIEW_YOUTUBE) : youtube;
    if (preview && !items.length) return; // 전체에서는 등록한 게 없으면 구역을 숨긴다
    rows.push({
      kind: 'section',
      key: 's-youtube',
      title: '유튜브',
      note: '화면이 켜져 있을 때만 재생',
      action: preview && youtube.length > PREVIEW_YOUTUBE ? { label: '더보기', onPress: showAllYoutube } : undefined,
    });
    if (items.length) {
      pushPairs(rows, items.map<Cell>((item) => ({ kind: 'youtube', key: `yt-${item.id}`, item })));
    } else if (youtubeError) {
      rows.push({ kind: 'empty', key: 'e-youtube', text: '유튜브 목록을 불러오지 못했어요', onRetry: reloadYoutube });
    } else {
      rows.push({ kind: 'empty', key: 'e-youtube', text: '아직 준비 중이에요' });
    }
  };
  if (categoryId === 'youtube') {
    youtubeRows(false);
    return rows;
  }

  if (categoryId !== 'live') {
    const stations = MUSIC_CHANNELS.filter((c) => categoryId === 'all' || musicCategory(c.id) === categoryId)
      .sort(sort)
      .map<Cell>((channel) => ({ kind: 'channel', key: channel.id, channel, subtitle: songs[channel.id] ?? '24시간 방송' }));
    if (categoryId === 'all') rows.push({ kind: 'section', key: 's-station', title: '인스테이션', note: '24시간 음악·ASMR' });
    pushPairs(rows, withAds(stations, adPositions(stations.length, false)));
    if (categoryId !== 'all') return rows;
    youtubeRows(true);
  }

  // 라이브 방송: '전체'에서는 청취자 많은 몇 곳만(서버가 인기순으로 준다), '라이브'에서는 전부 + 장르 거르기
  const popularOnly = categoryId === 'all';
  const rooms = live
    .filter((l) => !liveTag || l.room.tags[0] === liveTag)
    .slice(0, popularOnly ? POPULAR_LIVE : undefined)
    .sort((a, b) => sort(a.channel, b.channel));
  rows.push({
    kind: 'section',
    key: 's-live',
    title: popularOnly ? '인기 라이브' : '라이브 방송',
    note: live.length ? `지금 ${live.length}곳 방송 중` : undefined,
    action: popularOnly && live.length > POPULAR_LIVE ? { label: '더보기', onPress: showAllLive } : undefined,
  });
  if (rooms.length) {
    const cells = rooms.map<Cell>((l) => ({ kind: 'channel', key: l.channel.id, channel: l.channel, subtitle: liveSubtitle(l) }));
    pushPairs(rows, popularOnly ? cells : withAds(cells, adPositions(cells.length, false)));
  } else if (liveState === 'loading') {
    rows.push({ kind: 'empty', key: 'e-live', text: '방송 목록을 불러오는 중이에요' });
  } else if (liveState === 'error') {
    rows.push({ kind: 'empty', key: 'e-live', text: '방송 목록을 불러오지 못했어요', onRetry: reloadLive });
  } else {
    rows.push({ kind: 'empty', key: 'e-live', text: '지금 방송 중인 곳이 없어요' });
  }
  return rows;
}
