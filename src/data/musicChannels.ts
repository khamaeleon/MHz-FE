import { create } from 'zustand';

import type { Channel } from './channels';
import { colorsFor, isPodcastRow, podcastToChannel, type PodcastCategory, type PodcastRow } from './podcasts';

/**
 * 팟캐스트 채널 목록(뮤직 포함)과 인라이브 회원 라이브 방송.
 *
 * 팟캐스트 채널은 서버(MHz-BE GET /podcasts, 어드민 '팟캐스트 채널')가 준다. 아래 DEFS 는 서버 목록을 한 번도 못 받았을 때 쓰는
 * 기본 목록 = 인라이브 인스테이션 17채널(https://www.inlive.co.kr/instation/list, 인라이브가 직접 운영하는 24시간 음악·ASMR 방송).
 *
 * ⚠️ 인라이브는 제휴 전 개발용. 인라이브 이용약관 제6조 ⑪(회사가 정하지 않은 방식의 이용)·음원 저작권 문제로
 *    제휴(help_inlive@ilv.co.kr) 없이 출시하지 않는다.
 *
 * 인스테이션 스트림: SHOUTcast v1.9.8, AAC+ 128kbps, http 전용(https 없음 — app.json 에 inlive.co.kr ATS 예외·Android cleartext 허용).
 * 서버 점검 뒤 주소·포트가 바뀔 수 있다 → https://www.inlive.co.kr/instation/content/<seq> 에서 확인해 어드민에서 고친다.
 * 지금 곡은 같은 서버의 /7.html (src/music/shoutcast.ts, src/api/musicNow.ts).
 * id 는 인스테이션 'inlive-<번호>', 어드민에서 추가한 채널 'podcast-<번호>'.
 */

/** 뮤직 하위 분류. 기본 인스테이션에만 있고, 어드민에서 추가한 뮤직 채널은 '전체'에만 나온다 */
export type MusicGenre = 'pop' | 'instrumental';

const COVER = 'https://cdn.inlive.co.kr/inLive/image/instation';

type Def = [seq: number, port: number, img: number, name: string, shortName: string, genre: MusicGenre | 'asmr', colors: [string, string]];

const DEFS: Def[] = [
  [61539, 10020, 2, '빌보드 POP 100', 'POP 100', 'pop', ['#C2475B', '#2A0F16']],
  [61540, 10030, 3, '하루종일 신나는 음악', '신나는', 'pop', ['#E07FA8', '#33121F']],
  [61541, 10040, 4, '하루종일 잔잔한 음악', '잔잔한', 'pop', ['#8F9C8A', '#1C211B']],
  [61542, 10050, 5, '가슴을 후벼파는 트로트', '트로트', 'pop', ['#B0783E', '#2B1A0B']],
  [61543, 10060, 6, '아이와 함께 - 창의력과 상상력을 키우는 음악', '키즈', 'pop', ['#5FA8D3', '#0F2433']],
  [375630, 12070, 22, '가을 감성 듬뿍 담은 노래', '가을', 'pop', ['#C46A2B', '#2E1608']],
  [377542, 12090, 23, '겨울에 어울리는 포근한 노래들', '겨울', 'pop', ['#7C93B8', '#141B29']],
  [61544, 10070, 7, '집중할 수 있는 클래식과 뉴에이지', '클래식', 'instrumental', ['#D4B03A', '#2E260A']],
  [445734, 12110, 119, '통통 튀는 산뜻한 연주', '산뜻한 연주', 'instrumental', ['#5BB59A', '#0E2A22']],
  [445735, 12120, 120, '커피와 잘 어울리는 재즈', '재즈', 'instrumental', ['#8A5A3C', '#24150C']],
  [445736, 12130, 121, '편안한 독서 & 집중', '독서·집중', 'instrumental', ['#6E7FA6', '#151A28']],
  [445738, 12150, 123, '마음이 평온해지는 힐링 피아노 연주', '피아노', 'instrumental', ['#9A8FC2', '#1D1A2E']],
  [61545, 12010, 8, '부슬부슬 운치있는 빗소리', '빗소리', 'asmr', ['#5C7385', '#121A20']],
  [61546, 12020, 9, '해변가로 밀려오는 아름다운 파도소리', '파도소리', 'asmr', ['#3E8FB5', '#0A2130']],
  [61547, 12030, 10, '포근함을 안겨주는 밤소리', '밤소리', 'asmr', ['#3F4A7A', '#0D0F1F']],
  [61548, 12040, 11, '화창한 날씨의 산뜻한 새소리', '새소리', 'asmr', ['#7FB069', '#18260F']],
  [61549, 12050, 12, '카.공족들을 위한 커피향 같은 소리', '카페', 'asmr', ['#A0785A', '#261A10']],
];

const DEF_BY_ID = new Map(DEFS.map((d) => [`inlive-${d[0]}`, d]));

const DEFAULT_ROWS: PodcastRow[] = DEFS.map(([seq, port, img, name, short_name, genre]) => ({
  id: `inlive-${seq}`,
  category: genre === 'asmr' ? 'asmr' : 'music',
  name,
  short_name,
  description: null,
  cover_url: `${COVER}/ori_img${img}.png`,
  source_type: 'stream',
  url: `http://live01.inlive.co.kr:${port}/`,
  episode_title: null,
}));

export type Podcast = { channel: Channel; category: PodcastCategory; row: PodcastRow };

const toPodcast = (row: PodcastRow): Podcast => ({ channel: podcastToChannel(row, DEF_BY_ID.get(row.id)?.[6]), category: row.category, row });
const indexById = (list: Podcast[]) => new Map(list.map((p) => [p.channel.id, p]));

const usePodcastStore = create<{ list: Podcast[]; byId: Map<string, Podcast> }>(() => {
  const list = DEFAULT_ROWS.map(toPodcast);
  return { list, byId: indexById(list) };
});

/**
 * 서버 목록으로 바꾼다. keepId: 지금 듣고 있는 채널 — 목록에서 빠져도 플레이어가 정보를 잃지 않게 남겨 두고,
 * 최근 회차가 바뀌어도 듣던 회차의 제목·주소를 유지한다.
 */
export function setPodcasts(rows: unknown[], keepId?: string | null) {
  const { list: prevList, byId: prev } = usePodcastStore.getState();
  const list = rows.filter(isPodcastRow).map((row) => {
    const old = prev.get(row.id);
    if (!old) return toPodcast(row);
    // 바뀐 게 없으면 같은 객체를 써서 카드·플레이어가 다시 그려지지 않게
    if (JSON.stringify(old.row) === JSON.stringify(row)) return old;
    if (row.id === keepId && old.channel.onDemand && row.source_type === 'rss') return { ...old, category: row.category };
    return toPodcast(row);
  });
  const byId = indexById(list);
  const kept = keepId ? prev.get(keepId) : undefined;
  if (kept && !byId.has(kept.channel.id)) byId.set(kept.channel.id, kept);
  if (list.length === prevList.length && list.every((p, i) => p === prevList[i])) return;
  usePodcastStore.setState({ list, byId });
}

/** 어드민에서 켜 둔 채널을 어드민에서 정한 순서로 */
export function podcasts(): Podcast[] {
  return usePodcastStore.getState().list;
}

export function usePodcasts(): Podcast[] {
  return usePodcastStore((s) => s.list);
}

export function getPodcastChannel(id: string): Channel | undefined {
  return usePodcastStore.getState().byId.get(id)?.channel;
}

export function podcastCategory(id: string): PodcastCategory | undefined {
  return usePodcastStore.getState().byId.get(id)?.category;
}

export function musicGenre(id: string): MusicGenre | undefined {
  const genre = DEF_BY_ID.get(id)?.[5];
  return genre === 'asmr' ? undefined : genre;
}

/** 팟캐스트 채널(인스테이션 포함) id 모양이면 true. 라이브 방송은 isLiveChannelId */
export function isPodcastChannelId(id: string | null | undefined): boolean {
  return !!id && /^(inlive|podcast)-\d+$/.test(id);
}

/* ---------- 인라이브 회원 라이브 방송 (뮤직 탭 '라이브') ---------- */

/** MHz-BE GET /music/inlive/live 의 방 하나 (MHz-BE src/music/inlive.js mapLiveRoom) */
export type LiveRoom = {
  id: string;
  station: string;
  title: string;
  dj: string;
  listeners: number;
  tags: string[];
  image: string | null;
  pls: string;
};

export type LiveChannel = { channel: Channel; room: LiveRoom };

export const LIVE_ID_PREFIX = 'inlive-live-';

export function liveRoomToChannel(room: LiveRoom): Channel {
  const id = `${LIVE_ID_PREFIX}${room.id}`;
  return {
    id,
    broadcaster: 'inlive',
    name: room.station,
    shortName: room.station.slice(0, 8),
    frequency: null,
    colors: colorsFor(id),
    cover: room.image ?? undefined,
    subtitle: room.title || room.dj || undefined,
    resolver: { type: 'pls', url: room.pls },
  };
}

/**
 * 지금 받아 둔 라이브 방송. 뮤직 탭이 1분마다 서버에서 받아 넣는다(src/api/musicLive.ts).
 * 목록에서 빠진 방송(끝난 방송)은 getChannel 로 찾을 수 없다 — 듣고 있던 재생은 끊지 않고, 지금 채널 정보만 유지한다.
 */
const useLiveStore = create<{ list: LiveChannel[]; byId: Map<string, LiveChannel> }>(() => ({ list: [], byId: new Map() }));

/** keepId: 지금 듣고 있는 채널. 그 방송이 목록에서 빠져도(끝났거나 일시적으로 안 보임) 플레이어가 정보를 잃지 않게 남겨 둔다 */
export function setLiveRooms(rooms: LiveRoom[], keepId?: string | null) {
  const prev = useLiveStore.getState().byId;
  const list = rooms.map((room) => {
    const channel = liveRoomToChannel(room);
    const old = prev.get(channel.id);
    // 바뀐 게 없으면 같은 객체를 써서 카드·플레이어가 다시 그려지지 않게
    const same = old && JSON.stringify(old.room) === JSON.stringify(room);
    return same ? old : { channel, room };
  });
  const byId = new Map(list.map((l) => [l.channel.id, l]));
  const kept = keepId ? prev.get(keepId) : undefined;
  if (kept && !byId.has(kept.channel.id)) byId.set(kept.channel.id, kept);
  useLiveStore.setState({ list, byId });
}

export function getLiveChannel(id: string): Channel | undefined {
  return useLiveStore.getState().byId.get(id)?.channel;
}

export function liveChannels(): Channel[] {
  return useLiveStore.getState().list.map((l) => l.channel);
}

export function useLiveRooms(): LiveChannel[] {
  return useLiveStore((s) => s.list);
}

export function isLiveChannelId(id: string | null | undefined): boolean {
  return !!id && id.startsWith(LIVE_ID_PREFIX);
}
