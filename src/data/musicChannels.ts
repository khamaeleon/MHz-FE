import { create } from 'zustand';

import { applyChannelOrder } from './channelOrder';
import type { Channel } from './channels';

/**
 * 뮤직 탭 채널: 인라이브 인스테이션(https://www.inlive.co.kr/instation/list) — 인라이브가 직접 운영하는 24시간 음악·ASMR 방송.
 *
 * ⚠️ 제휴 전 개발용. 인라이브 이용약관 제6조 ⑪(회사가 정하지 않은 방식의 이용)·음원 저작권 문제로
 *    제휴(help_inlive@ilv.co.kr) 없이 출시하지 않는다.
 *
 * 스트림: SHOUTcast v1.9.8, AAC+ 128kbps, http 전용(https 없음 — app.json 에 inlive.co.kr ATS 예외·Android cleartext 허용).
 * 주소는 2026-12-10 인스테이션 페이지가 쓰는 getscInfo 응답(f_domain:f_port)을 옮겨 적은 것이다. 인라이브 운영정책상
 * 서버 점검 뒤 주소·포트가 바뀔 수 있다 → 재생이 안 되면 https://www.inlive.co.kr/instation/content/<seq> 에서 다시 확인.
 * 지금 곡은 같은 서버의 /7.html (src/music/shoutcast.ts, src/api/musicNow.ts).
 * id 는 'inlive-<인스테이션 번호>'. 서버(MHz-BE) 채널 목록에는 없다.
 */

export type MusicCategory = 'pop' | 'instrumental' | 'asmr';

/** 뮤직 탭 상단 분류 칩 */
export const MUSIC_CATEGORIES: { id: 'all' | MusicCategory; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'pop', label: '팝·가요' },
  { id: 'instrumental', label: '연주·집중' },
  { id: 'asmr', label: 'ASMR' },
];

const COVER = 'https://cdn.inlive.co.kr/inLive/image/instation';

type Def = [seq: number, port: number, img: number, name: string, shortName: string, category: MusicCategory, colors: [string, string]];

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

export const MUSIC_CHANNELS: Channel[] = DEFS.map(([seq, port, img, name, shortName, , colors]) => ({
  id: `inlive-${seq}`,
  broadcaster: 'inlive',
  name,
  shortName,
  frequency: null,
  colors,
  cover: `${COVER}/ori_img${img}.png`,
  resolver: { type: 'url', url: `http://live01.inlive.co.kr:${port}/`, format: 'progressive' },
}));

/**
 * 어드민 '뮤직 채널' 탭에서 끈 인스테이션 채널(MHz-BE GET /music/settings — src/api/musicLive.ts 가 넣는다).
 * 아직 못 받았으면 빈 집합 → 전부 보인다.
 */
const useHiddenInstation = create<{ ids: Set<string>; musicOrder: string[]; asmrOrder: string[]; version: number }>(() => ({ ids: new Set(), musicOrder: [], asmrOrder: [], version: 0 }));

export function setHiddenInstation(ids: string[]) {
  const prev = useHiddenInstation.getState().ids;
  if (prev.size === ids.length && ids.every((id) => prev.has(id))) return;
  useHiddenInstation.setState((s) => ({ ids: new Set(ids), version: s.version + 1 }));
}

export function isInstationHidden(id: string): boolean {
  return useHiddenInstation.getState().ids.has(id);
}

/** 앱에 보여 줄 인스테이션 채널(어드민에서 끈 채널 제외) */
export function setMusicChannelOrder(music: string[], asmr: string[]) {
  const state = useHiddenInstation.getState();
  if (JSON.stringify([state.musicOrder, state.asmrOrder]) === JSON.stringify([music, asmr])) return;
  useHiddenInstation.setState({ musicOrder: music, asmrOrder: asmr, version: state.version + 1 });
}

export function visibleInstation(): Channel[] {
  const { ids, musicOrder, asmrOrder } = useHiddenInstation.getState();
  const visible = MUSIC_CHANNELS.filter((c) => !ids.has(c.id));
  return [
    ...applyChannelOrder(visible.filter((c) => musicCategory(c.id) !== 'asmr'), musicOrder, (c) => c.id),
    ...applyChannelOrder(visible.filter((c) => musicCategory(c.id) === 'asmr'), asmrOrder, (c) => c.id),
  ];
}

/** 숨김이나 정렬 변경 시 화면을 다시 그린다. */
export function useHiddenInstationVersion(): number {
  return useHiddenInstation((s) => s.version);
}

const CATEGORY_BY_ID = new Map(DEFS.map(([seq, , , , , category]) => [`inlive-${seq}`, category]));

export function musicCategory(id: string): MusicCategory | undefined {
  return CATEGORY_BY_ID.get(id);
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

const LIVE_COLORS: [string, string][] = [
  ['#C2475B', '#2A0F16'],
  ['#5FA8D3', '#0F2433'],
  ['#B0783E', '#2B1A0B'],
  ['#7FB069', '#18260F'],
  ['#9A8FC2', '#1D1A2E'],
  ['#3E8FB5', '#0A2130'],
];

function colorsFor(id: string): [string, string] {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return LIVE_COLORS[h % LIVE_COLORS.length];
}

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

/** 인스테이션 채널이면 true. 라이브 방송은 isLiveChannelId */
export function isMusicChannelId(id: string | null | undefined): boolean {
  return !!id && CATEGORY_BY_ID.has(id);
}
