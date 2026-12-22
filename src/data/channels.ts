/**
 * 채널 목록. 서울·수도권 기준 채널만 넣었다(지역국은 지역 선택 기능과 함께 추가).
 * 스트림 주소 출처: https://github.com/BSofDeath/radio.bsod.kr (2026-11 기준)
 * MHz-BE db/seed.sql 과 같은 값을 유지한다.
 */

import { getLiveChannel, getPodcastChannel, podcastCategory } from './musicChannels';
import { PODCAST_CATEGORIES } from './podcasts';

export type Broadcaster =
  | 'kbs'
  | 'mbc'
  | 'sbs'
  | 'ebs'
  | 'cbs'
  | 'tbs'
  | 'tbn'
  | 'febc'
  | 'bbs'
  | 'cpbc'
  | 'wbs'
  | 'kugak'
  | 'ytn'
  | 'ifm'
  | 'obs'
  | 'kookbang'
  | 'arirang'
  /** 뮤직 탭: 인라이브 인스테이션 (src/data/musicChannels.ts) */
  | 'inlive'
  /** 어드민에서 추가한 팟캐스트 채널 (src/data/podcasts.ts) */
  | 'podcast';

export type Resolver =
  /** 방송사 API로 토큰이 붙은 URL을 받는다 (재생할 때마다 새로 호출) */
  | { type: 'kbs'; code: string }
  | { type: 'mbc'; channel: string }
  | { type: 'sbs'; path: string }
  | { type: 'cpbc' }
  /** PLS 재생 목록에서 주소를 받는다(인라이브 회원 라이브 방송 — src/data/musicChannels.ts) */
  | { type: 'pls'; url: string }
  /** 고정 주소. format 이 없으면 HLS(m3u8) */
  | { type: 'url'; url: string; format?: 'progressive' };

/**
 * 보이는 라디오(영상) 스트림. 방송 시간에만 열리는 채널도 있다.
 * KBS 3라디오(23)·한민족(26)은 API가 주소를 주지만 2026-11-26 확인 시 404라 넣지 않았다.
 * MBC 보이는 라디오(boraplay.ashx)는 채널 구분 없는 단일 스트림이고 확인 시 500이라 보류.
 */
export type VisualResolver =
  /** KBS 라이브 API 응답의 media_type 이 bora 인 항목 */
  | { type: 'kbs'; code: string }
  | { type: 'sbs'; path: string }
  | { type: 'url'; url: string };

export type Frequency = { band: 'FM' | 'AM'; value: string };

export type Channel = {
  id: string;
  broadcaster: Broadcaster;
  name: string;
  /** 카드 아트워크에 크게 쓰는 짧은 이름 */
  shortName: string;
  /** 서울 기준 주파수. 인터넷(앱) 전용 채널은 null */
  frequency: Frequency | null;
  /** 카드·플레이어 배경 그라데이션 */
  colors: [string, string];
  resolver: Resolver;
  /** 보이는 라디오를 지원하면 설정 */
  visual?: VisualResolver;
  /** 채널 대표 이미지(https). 있으면 채널 아트 대신 보여 준다 (뮤직 채널) */
  cover?: string;
  /** 인라이브 라이브 방송의 방 제목, 팟캐스트의 최근 회차 제목·설명 (플레이어·잠금화면 부제) */
  subtitle?: string;
  /** 처음부터 끝까지 있는 음원(팟캐스트 회차). 라이브와 달리 멈춘 곳부터 이어 듣는다 */
  onDemand?: boolean;
};

export const BROADCASTER_LABEL: Record<Broadcaster, string> = {
  kbs: 'KBS',
  mbc: 'MBC',
  sbs: 'SBS',
  ebs: 'EBS',
  cbs: 'CBS',
  tbs: 'TBS',
  tbn: 'TBN',
  febc: 'FEBC',
  bbs: 'BBS',
  cpbc: 'CPBC',
  wbs: 'WBS',
  kugak: '국악방송',
  ytn: 'YTN',
  ifm: '경인방송',
  obs: 'OBS',
  kookbang: '국방홍보원',
  arirang: 'ARIRANG',
  inlive: '인라이브',
  podcast: '팟캐스트',
};

/** LIVE 화면 상단 분류 칩 */
export const CATEGORIES: { id: string; label: string; broadcasters: Broadcaster[] | null }[] = [
  { id: 'all', label: '전체', broadcasters: null },
  { id: 'kbs', label: 'KBS', broadcasters: ['kbs'] },
  { id: 'mbc', label: 'MBC', broadcasters: ['mbc'] },
  { id: 'sbs', label: 'SBS', broadcasters: ['sbs'] },
  { id: 'public', label: '공영·교육', broadcasters: ['ebs', 'kugak', 'kookbang', 'arirang'] },
  { id: 'news', label: '뉴스·교통', broadcasters: ['ytn', 'tbs', 'tbn'] },
  { id: 'religion', label: '종교', broadcasters: ['cbs', 'febc', 'bbs', 'cpbc', 'wbs'] },
  { id: 'etc', label: '기타', broadcasters: ['ifm', 'obs'] },
];

const fm = (value: string): Frequency => ({ band: 'FM', value });

export const CHANNELS: Channel[] = [
  /* KBS */
  {
    id: 'kbs-1radio',
    broadcaster: 'kbs',
    name: 'KBS 1라디오',
    shortName: '1Radio',
    frequency: fm('97.3'),
    colors: ['#2B3A67', '#11162B'],
    resolver: { type: 'kbs', code: '21' },
    visual: { type: 'kbs', code: '21' },
  },
  {
    id: 'kbs-2radio',
    broadcaster: 'kbs',
    name: 'KBS 2라디오',
    shortName: 'Happy FM',
    frequency: fm('106.1'),
    colors: ['#E0743A', '#3A1A0E'],
    resolver: { type: 'kbs', code: '22' },
    visual: { type: 'kbs', code: '22' },
  },
  {
    id: 'kbs-cool',
    broadcaster: 'kbs',
    name: 'KBS 쿨FM',
    shortName: 'Cool FM',
    frequency: fm('89.1'),
    colors: ['#1FA2D6', '#0B2A3D'],
    resolver: { type: 'kbs', code: '25' },
    visual: { type: 'kbs', code: '25' },
  },
  {
    id: 'kbs-classic',
    broadcaster: 'kbs',
    name: 'KBS 클래식FM',
    shortName: 'Classic',
    frequency: fm('93.1'),
    colors: ['#7A5C3E', '#21180F'],
    resolver: { type: 'kbs', code: '24' },
    visual: { type: 'kbs', code: '24' },
  },
  {
    id: 'kbs-3radio',
    broadcaster: 'kbs',
    name: 'KBS 3라디오',
    shortName: '3Radio',
    frequency: fm('104.9'),
    colors: ['#3E8E7E', '#0F2722'],
    resolver: { type: 'kbs', code: '23' },
  },
  {
    id: 'kbs-hanminjok',
    broadcaster: 'kbs',
    name: 'KBS 한민족방송',
    shortName: '한민족',
    frequency: { band: 'AM', value: '972' },
    colors: ['#5B6B8C', '#171C26'],
    resolver: { type: 'kbs', code: '26' },
  },
  /* MBC */
  {
    id: 'mbc-sfm',
    broadcaster: 'mbc',
    name: 'MBC 표준FM',
    shortName: 'MBC 표준',
    frequency: fm('95.9'),
    colors: ['#6A5CFF', '#1B1640'],
    resolver: { type: 'mbc', channel: 'sfm' },
  },
  {
    id: 'mbc-fm4u',
    broadcaster: 'mbc',
    name: 'MBC FM4U',
    shortName: 'FM4U',
    frequency: fm('91.9'),
    colors: ['#E5484D', '#3D1214'],
    resolver: { type: 'mbc', channel: 'mfm' },
  },
  {
    id: 'mbc-allthat',
    broadcaster: 'mbc',
    name: 'MBC 올댓뮤직',
    shortName: 'All That',
    frequency: null,
    colors: ['#B455E0', '#2A1236'],
    resolver: { type: 'mbc', channel: 'chm' },
  },
  /* SBS */
  {
    id: 'sbs-love',
    broadcaster: 'sbs',
    name: 'SBS 러브FM',
    shortName: 'Love FM',
    frequency: fm('103.5'),
    colors: ['#E85D9E', '#3B1229'],
    resolver: { type: 'sbs', path: 'lovepc/lovefm' },
    visual: { type: 'sbs', path: 'visuallove/visuallove4' },
  },
  {
    id: 'sbs-power',
    broadcaster: 'sbs',
    name: 'SBS 파워FM',
    shortName: 'Power FM',
    frequency: fm('107.7'),
    colors: ['#F5A524', '#3D2706'],
    resolver: { type: 'sbs', path: 'powerpc/powerfm' },
    visual: { type: 'sbs', path: 'visualpower/visualpower4' },
  },
  {
    id: 'sbs-gorealra',
    broadcaster: 'sbs',
    name: 'SBS 고릴라디오M',
    shortName: '고릴라M',
    frequency: null,
    colors: ['#4CB86B', '#11301A'],
    resolver: { type: 'sbs', path: 'sbsdmbpc/sbsdmb' },
  },
  /* 공영·교육 */
  {
    id: 'ebs-fm',
    broadcaster: 'ebs',
    name: 'EBS FM',
    shortName: 'EBS FM',
    frequency: fm('104.5'),
    colors: ['#2FA84F', '#0D2A15'],
    resolver: { type: 'url', url: 'https://ebsonair.ebs.co.kr/fmradiofamilypc/familypc1m/playlist.m3u8' },
  },
  {
    id: 'ebs-bandi',
    broadcaster: 'ebs',
    name: 'EBS 반디',
    shortName: '반디',
    frequency: null,
    colors: ['#E0C23A', '#332A0B'],
    resolver: { type: 'url', url: 'https://ebsonair.ebs.co.kr/cloud1/iradio/playlist.m3u8' },
  },
  {
    id: 'kugak',
    broadcaster: 'kugak',
    name: '국악방송',
    shortName: '국악',
    frequency: fm('99.1'),
    colors: ['#C0533A', '#33140D'],
    resolver: { type: 'url', url: 'https://mgugaklive.nowcdn.co.kr/gugakradio/gugakradio.stream/playlist.m3u8' },
  },
  {
    id: 'kookbang',
    broadcaster: 'kookbang',
    name: '국방FM',
    shortName: '국방FM',
    frequency: fm('100.9'),
    colors: ['#5E7A3A', '#1A220F'],
    resolver: { type: 'url', url: 'https://mediaworks.dema.mil.kr/live_edge/audio.sdp/playlist.m3u8' },
  },
  {
    id: 'arirang',
    broadcaster: 'arirang',
    name: 'Arirang Radio',
    shortName: 'Arirang',
    frequency: null,
    colors: ['#2E7DD7', '#0B1F36'],
    resolver: {
      type: 'url',
      url: 'https://amdlive-ch03-ctnd-com.akamaized.net/arirang_3ch/smil:arirang_3ch.smil/playlist.m3u8',
    },
  },
  /* 뉴스·교통 */
  {
    id: 'ytn',
    broadcaster: 'ytn',
    name: 'YTN 라디오',
    shortName: 'YTN',
    frequency: fm('94.5'),
    colors: ['#3A6FE0', '#0E1C3A'],
    resolver: { type: 'url', url: 'https://radiolive.ytn.co.kr/radio/_definst_/20211118_fmlive/playlist.m3u8' },
  },
  {
    id: 'tbs-fm',
    broadcaster: 'tbs',
    name: 'TBS FM',
    shortName: 'TBS',
    frequency: fm('95.1'),
    colors: ['#00A3A1', '#002B2B'],
    resolver: { type: 'url', url: 'https://cdnfm.tbs.seoul.kr/tbs/_definst_/tbs_fm_web_360.smil/playlist.m3u8' },
  },
  {
    id: 'tbs-efm',
    broadcaster: 'tbs',
    name: 'TBS eFM',
    shortName: 'eFM',
    frequency: fm('101.3'),
    colors: ['#7FB82E', '#20300B'],
    resolver: { type: 'url', url: 'https://cdnefm.tbs.seoul.kr/tbs/_definst_/tbs_efm_web_360.smil/playlist.m3u8' },
  },
  {
    id: 'tbn-gyeongin',
    broadcaster: 'tbn',
    name: 'TBN 경인교통방송',
    shortName: 'TBN',
    frequency: fm('99.9'),
    colors: ['#F06A2A', '#3A190A'],
    resolver: { type: 'url', url: 'https://www.tbn.it.kr/gyeongin/myStream/playlist.m3u8' },
  },
  /* 종교 */
  {
    id: 'cbs-sfm',
    broadcaster: 'cbs',
    name: 'CBS 표준FM',
    shortName: 'CBS 표준',
    frequency: fm('98.1'),
    colors: ['#1D5FA8', '#0A1A2E'],
    resolver: { type: 'url', url: 'https://m-aac.cbs.co.kr/mweb_cbs981/_definst_/cbs981.stream/playlist.m3u8' },
    visual: { type: 'url', url: 'https://event-aac.cbs.co.kr/fm/_definst_/fm.stream/playlist.m3u8' },
  },
  {
    id: 'cbs-mfm',
    broadcaster: 'cbs',
    name: 'CBS 음악FM',
    shortName: 'CBS 음악',
    frequency: fm('93.9'),
    colors: ['#D2416E', '#36101C'],
    resolver: { type: 'url', url: 'https://m-aac.cbs.co.kr/mweb_cbs939/_definst_/cbs939.stream/playlist.m3u8' },
  },
  {
    id: 'cbs-joy4u',
    broadcaster: 'cbs',
    name: 'CBS JOY4U',
    shortName: 'JOY4U',
    frequency: null,
    colors: ['#F2B33D', '#3A2A0C'],
    resolver: { type: 'url', url: 'https://m-aac.cbs.co.kr/mweb_cbscmc/_definst_/cbscmc.stream/playlist.m3u8' },
  },
  {
    id: 'febc',
    broadcaster: 'febc',
    name: 'FEBC 극동방송',
    shortName: '극동',
    frequency: fm('106.9'),
    colors: ['#3D9BD1', '#0D2533'],
    resolver: { type: 'url', url: 'https://mlive3.febc.net/live5/seoulfm/playlist.m3u8' },
  },
  {
    id: 'bbs',
    broadcaster: 'bbs',
    name: 'BBS 불교방송',
    shortName: 'BBS',
    frequency: fm('101.9'),
    colors: ['#D98A2B', '#35210A'],
    resolver: { type: 'url', url: 'https://bbslive.clouducs.com/bbsradio-mlive/radio.stream/playlist.m3u8' },
  },
  {
    id: 'cpbc',
    broadcaster: 'cpbc',
    name: 'CPBC 가톨릭평화방송',
    shortName: 'CPBC',
    frequency: fm('105.3'),
    colors: ['#8C3B4A', '#260F14'],
    resolver: { type: 'cpbc' },
  },
  {
    id: 'wbs',
    broadcaster: 'wbs',
    name: 'WBS 원음방송',
    shortName: 'WBS',
    frequency: fm('89.7'),
    colors: ['#4B5FC7', '#121833'],
    resolver: { type: 'url', url: 'https://wbsradio.kr/wbs-seoul', format: 'progressive' },
  },
  /* 기타 */
  {
    id: 'ifm',
    broadcaster: 'ifm',
    name: 'iFM 경인방송',
    shortName: 'iFM',
    frequency: fm('90.7'),
    colors: ['#E04A8A', '#360F22'],
    resolver: { type: 'url', url: 'https://stream.ifm.kr/live/aod1/playlist.m3u8' },
    visual: { type: 'url', url: 'https://stream.ifm.kr/live/bora1/playlist.m3u8' },
  },
  {
    id: 'obs',
    broadcaster: 'obs',
    name: 'OBS 라디오',
    shortName: 'OBS',
    frequency: null,
    colors: ['#2C9C8F', '#0B2824'],
    resolver: { type: 'url', url: 'https://vod3.obs.co.kr:444/live/obsstream1/radio.stream/playlist.m3u8' },
  },
];

/** 라디오 채널(CHANNELS)·팟캐스트 채널(뮤직 포함)·지금 받아 둔 인라이브 라이브 방송을 함께 찾는다 */
export function getChannel(id: string | null | undefined): Channel | undefined {
  if (!id) return undefined;
  return CHANNELS.find((c) => c.id === id) ?? getPodcastChannel(id) ?? getLiveChannel(id);
}

/** "97.3MHz", "AM 972kHz", 인터넷 전용이면 "인터넷 라디오" */
export function frequencyLabel(channel: Channel): string {
  if (channel.broadcaster === 'inlive') return '인라이브 뮤직';
  if (channel.broadcaster === 'podcast') {
    const category = podcastCategory(channel.id);
    return PODCAST_CATEGORIES.find((c) => c.id === category)?.label ?? '팟캐스트';
  }
  const f = channel.frequency;
  if (!f) return '인터넷 라디오';
  return f.band === 'AM' ? `AM ${f.value}kHz` : `${f.value}MHz`;
}

/** 편성 정보가 없을 때 채널 아래에 쓰는 한 줄: "97.3MHz 라이브", 팟캐스트는 "팟캐스트 · 경제"(뮤직은 "뮤직") */
export function liveLabel(channel: Channel): string {
  const label = frequencyLabel(channel);
  if (channel.broadcaster !== 'podcast') return `${label} 라이브`;
  return podcastCategory(channel.id) === 'music' ? label : `팟캐스트 · ${label}`;
}

/** 편성표 없이 지금 곡·회차 제목만 보여 주는 채널(인라이브·팟캐스트) */
export function isMusicOrPodcast(channel: Channel): boolean {
  return channel.broadcaster === 'inlive' || channel.broadcaster === 'podcast';
}

/** 아트워크에 작게 쓰는 주파수 숫자. 인터넷 전용이면 빈 문자열 */
export function frequencyShort(channel: Channel): string {
  const f = channel.frequency;
  if (!f) return '';
  return f.band === 'AM' ? `AM ${f.value}` : f.value;
}

/** 편성표·선곡표를 수집하는 채널 (MHz-BE src/crawl/sources). 그 외 채널은 "제공 예정"으로 표시 */
export function hasProgramData(channel: Channel): boolean {
  return ['kbs', 'mbc', 'sbs'].includes(channel.broadcaster) && channel.id !== 'sbs-gorealra';
}

export function hasVisual(channel: Channel): boolean {
  return channel.visual !== undefined;
}

/** 재생 엔진에 넘길 스트림 형식 */
export function streamFormat(channel: Channel): 'hls' | 'progressive' {
  if (channel.resolver.type === 'pls') return 'progressive';
  return channel.resolver.type === 'url' && channel.resolver.format === 'progressive' ? 'progressive' : 'hls';
}
