import type { ChannelLive } from '../api/client';
import type { LiveLoadState } from '../api/musicLive';
import type { YoutubeItem } from '../api/youtube';
import { CATEGORIES, type Channel } from '../data/channels';
import { musicCategory, visibleInstation, type LiveChannel, type MusicCategory } from '../data/musicChannels';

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

/** 대카테고리: 지상파 라디오 | Music | AI 음원 List | 즐겨찾기 | ASMR (2026-12-14 ASMR 분리, 12-16 즐겨찾기 추가) */
export type Group = 'radio' | 'music' | 'ai' | 'favorites' | 'asmr';

export const GROUPS: { id: Group; label: string; badge?: 'LIVE' | 'HOT' }[] = [
  { id: 'radio', label: '지상파 라디오', badge: 'LIVE' },
  { id: 'music', label: 'Music' },
  { id: 'ai', label: 'AI 음원 List', badge: 'HOT' },
  { id: 'favorites', label: '즐겨찾기' },
  { id: 'asmr', label: 'ASMR' },
];

/** 뮤직 하위 분류: 전체 · 라이브(인라이브 회원 방송) · 인스테이션 분류 (ASMR 은 대카테고리) */
export type MusicCategoryId = 'all' | 'live' | Exclude<MusicCategory, 'asmr'>;

export const MUSIC_SUBCATEGORIES: { id: MusicCategoryId; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'live', label: '라이브' },
  { id: 'pop', label: '팝·가요' },
  { id: 'instrumental', label: '연주·집중' },
];

/** '뮤직 > 전체' 에 보여 주는 인기 라이브 방송 수 (나머지는 '더보기' → 라이브) */
const POPULAR_LIVE = 6;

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

/** 정해진 위치(채널 n개 뒤)에 광고 칸을 끼운다. 칸 번호(slot)는 1부터 — 받아 둔 광고를 칸 번호로 다시 쓴다.
 *  showAds 가 false 면(어드민에서 LIVE 네이티브 광고를 끔) 광고 칸 자체를 넣지 않는다 */
function withAds(cells: Cell[], ads: number[], showAds: boolean, firstSlot = 1): Cell[] {
  if (!showAds) return cells;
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


/** 라디오: 분류에 맞는 채널을 원래 순서대로(즐겨찾기·재생·선택으로 순서가 바뀌지 않는다 — 즐겨찾기는 별 표시와 즐겨찾기 화면으로만) */
export function radioRows(args: {
  channels: Channel[];
  categoryId: string;
  live: Map<string, ChannelLive>;
  /** 광고 칸을 넣을지 (어드민 LIVE 네이티브 광고 사용 여부) */
  showAds: boolean;
}): Row[] {
  const { channels, categoryId, live, showAds } = args;
  const allowed = CATEGORIES.find((c) => c.id === categoryId)?.broadcasters ?? null;
  const list = channels.filter((c) => !allowed || allowed.includes(c.broadcaster));
  const cells = list.map<Cell>((channel) => ({
    kind: 'channel',
    key: channel.id,
    channel,
    now: live.get(channel.id)?.now ?? null,
  }));
  const rows: Row[] = [];
  pushPairs(rows, withAds(cells, adPositions(cells.length, categoryId === 'all'), showAds));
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
  categoryId: MusicCategoryId;
  liveTag: string | null;
  live: LiveChannel[];
  liveState: LiveLoadState;
  reloadLive: () => void;
  showAllLive: () => void;
  songs: Record<string, string | null>;
  /** 광고 칸을 넣을지 (어드민 LIVE 네이티브 광고 사용 여부) */
  showAds: boolean;
}): Row[] {
  const { categoryId, liveTag, live, liveState, reloadLive, showAllLive, songs, showAds } = args;
  const rows: Row[] = [];

  if (categoryId !== 'live') {
    const stations = visibleInstation()
      .filter((c) => musicCategory(c.id) !== 'asmr' && (categoryId === 'all' || musicCategory(c.id) === categoryId))
      .map<Cell>((channel) => ({ kind: 'channel', key: channel.id, channel, subtitle: songs[channel.id] ?? '24시간 방송' }));
    if (categoryId === 'all') rows.push({ kind: 'section', key: 's-station', title: '인스테이션', note: '24시간 음악' });
    pushPairs(rows, withAds(stations, adPositions(stations.length, false), showAds));
    if (categoryId !== 'all') return rows;
  }

  // 라이브 방송: '전체'에서는 청취자 많은 몇 곳만(서버가 인기순으로 준다), '라이브'에서는 전부 + 장르 거르기
  const popularOnly = categoryId === 'all';
  const rooms = live
    .filter((l) => !liveTag || l.room.tags[0] === liveTag)
    .slice(0, popularOnly ? POPULAR_LIVE : undefined);
  rows.push({
    kind: 'section',
    key: 's-live',
    title: popularOnly ? '인기 라이브' : '라이브 방송',
    note: live.length ? `지금 ${live.length}곳 방송 중` : undefined,
    action: popularOnly && live.length > POPULAR_LIVE ? { label: '더보기', onPress: showAllLive } : undefined,
  });
  if (rooms.length) {
    const cells = rooms.map<Cell>((l) => ({ kind: 'channel', key: l.channel.id, channel: l.channel, subtitle: liveSubtitle(l) }));
    pushPairs(rows, popularOnly ? cells : withAds(cells, adPositions(cells.length, false), showAds));
  } else if (liveState === 'loading') {
    rows.push({ kind: 'empty', key: 'e-live', text: '방송 목록을 불러오는 중이에요' });
  } else if (liveState === 'error') {
    rows.push({ kind: 'empty', key: 'e-live', text: '방송 목록을 불러오지 못했어요', onRetry: reloadLive });
  } else {
    rows.push({ kind: 'empty', key: 'e-live', text: '지금 방송 중인 곳이 없어요' });
  }
  return rows;
}

/** ASMR: 인스테이션 ASMR 채널(빗소리·파도소리 등, 24시간) */
export function asmrRows(args: { songs: Record<string, string | null>; showAds: boolean }): Row[] {
  const stations = visibleInstation()
    .filter((c) => musicCategory(c.id) === 'asmr')
    .map<Cell>((channel) => ({ kind: 'channel', key: channel.id, channel, subtitle: args.songs[channel.id] ?? '24시간 방송' }));
  const rows: Row[] = [];
  pushPairs(rows, withAds(stations, adPositions(stations.length, false), args.showAds));
  return rows;
}

/**
 * 즐겨찾기: 별을 누른 채널(라디오·뮤직·ASMR)을 추가한 순서대로. 즐겨찾기 화면(app/favorites.tsx)과 같은 기준으로
 * 어드민에서 끈 라디오 채널·숨긴 인스테이션, 지금 방송하지 않는 라이브 방송국은 빠진다.
 */
export function favoriteRows(args: {
  favorites: string[];
  channels: Channel[];
  live: Map<string, ChannelLive>;
  liveRooms: LiveChannel[];
  songs: Record<string, string | null>;
  showAds: boolean;
}): Row[] {
  const { favorites, channels, live, liveRooms, songs, showAds } = args;
  const stations = visibleInstation();
  const cells = favorites.flatMap<Cell>((id) => {
    const radio = channels.find((c) => c.id === id);
    if (radio) return [{ kind: 'channel', key: id, channel: radio, now: live.get(id)?.now ?? null }];
    const station = stations.find((c) => c.id === id);
    if (station) return [{ kind: 'channel', key: id, channel: station, subtitle: songs[id] ?? '24시간 방송' }];
    const room = liveRooms.find((l) => l.channel.id === id);
    return room ? [{ kind: 'channel', key: id, channel: room.channel, subtitle: liveSubtitle(room) }] : [];
  });
  if (!cells.length) return [{ kind: 'empty', key: 'e-fav', text: favorites.length ? '즐겨찾기한 채널이 지금은 방송하지 않아요' : '채널 카드의 별을 눌러 즐겨찾기를 추가해 보세요' }];
  const rows: Row[] = [];
  pushPairs(rows, withAds(cells, adPositions(cells.length, false), showAds));
  return rows;
}

/** AI음원모음: 어드민 '유튜브 채널' 탭에서 고른 유튜브 재생목록·영상 (화면이 켜져 있을 때만 재생) */
export function aiRows(args: { youtube: YoutubeItem[]; loading: boolean; error: string | null; reload: () => void }): Row[] {
  const { youtube, loading, error, reload } = args;
  const rows: Row[] = [
    { kind: 'section', key: 's-ai', title: 'AI 음원 모음', note: 'YouTube · 화면이 켜져 있을 때만 재생' },
  ];
  if (youtube.length) {
    pushPairs(rows, youtube.map<Cell>((item) => ({ kind: 'youtube', key: `yt-${item.id}`, item })));
  } else if (loading) {
    rows.push({ kind: 'empty', key: 'e-ai', text: '불러오는 중이에요' });
  } else if (error) {
    rows.push({ kind: 'empty', key: 'e-ai', text: '목록을 불러오지 못했어요', onRetry: reload });
  } else {
    rows.push({ kind: 'empty', key: 'e-ai', text: '아직 준비 중이에요' });
  }
  return rows;
}
