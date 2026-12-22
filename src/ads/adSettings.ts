import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { create } from 'zustand';

import { apiGet, isApiConfigured } from '../api/client';
import { AD_UNITS } from './config';
import { podcastCategory } from '../data/musicChannels';
import { parsePreroll, prerollGroup, type PrerollSettings } from './prerollSettings';

/**
 * 서버에서 바꿀 수 있는 광고 설정. 앱 시작 시 GET /config 를 한 번 읽는다(MHz-BE app_config 테이블).
 * 어드민 페이지(https://mhz.api.adpilot.co.kr/admin)에서 고치면 앱을 다시 실행할 때 반영된다.
 * 서버에 값이 없거나 못 받거나 형식이 틀린 항목은 앱 기본값을 쓴다.
 *
 * - audio_ads (오디오 광고, oaple):
 *   { "launch":  { "enabled": true, "media_script_no": "4900…" },
 *     "preroll": { "enabled": true, "media_script_no": "93c1…", "min_interval_sec": 10,
 *                  "channels": { "kbs-cool": "93c1…", … } } }   ← 채널별 지면, 없는 채널은 media_script_no
 * - admob_units (AdMob 광고 단위, 플랫폼별):
 *   { "live_native": { "enabled": true, "ios": "ca-app-pub-…/…", "android": "…" }, "schedule_banner": { "enabled": true, "ios": "…", "android": "…" } }
 *   enabled 가 false 면 그 영역의 광고 칸(자리)을 아예 빼고 광고를 요청하지 않는다. 값이 없으면 켜짐.
 */

export type AudioAdSlotSettings = {
  enabled: boolean;
  /** oaple 광고 지면 ID */
  mediaScriptNo: string;
};

export type AudioAdSettings = {
  /** 앱 시작 시 1회 */
  launch: AudioAdSlotSettings;
  /** 채널을 고를 때 라디오보다 먼저 */
  preroll: AudioAdSlotSettings & {
    /** 횟수 제한: 직전 프리롤이 끝나고 이 시간(초)이 지나야 다시 재생. 0 이면 매번 */
    minIntervalSec: number;
    /** 채널 id → 그 채널의 지면 ID. 없는 채널은 mediaScriptNo(기본 지면) */
    channels: Record<string, string>;
  };
};

export const DEFAULT_AUDIO_AD_SETTINGS: AudioAdSettings = {
  launch: { enabled: true, mediaScriptNo: '49003821-554a-437a-b1eb-1512a40570d1' },
  preroll: { enabled: true, mediaScriptNo: '93c12425-79c6-4a31-9ac6-cd23c63839a0', minIntervalSec: 10, channels: {} },
};

/** 광고 지면 ID → VAST 요청 주소 */
export function audioAdUrl(mediaScriptNo: string): string {
  return `https://dsp.oaple.co.kr/audio/ad?mediaScriptNo=${encodeURIComponent(mediaScriptNo)}&output=xml`;
}

let settings: AudioAdSettings = DEFAULT_AUDIO_AD_SETTINGS;
let musicPreroll = parsePreroll(undefined);
let asmrPreroll = parsePreroll(undefined);
let youtubePreroll = parsePreroll(undefined);

export function getPrerollSettings(channelId: string): PrerollSettings {
  const group = prerollGroup(channelId, podcastCategory(channelId));
  return group === 'asmr' ? asmrPreroll : group === 'music' ? musicPreroll : group === 'youtube' ? youtubePreroll : settings.preroll;
}
let loading: Promise<void> | null = null;

export function getAudioAdSettings(): AudioAdSettings {
  return settings;
}

/** 이 채널의 채널 재생 전 광고 지면 ID (채널별 값이 없으면 기본 지면) */
export function prerollMediaScriptNo(channelId: string): string {
  const slot = getPrerollSettings(channelId);
  return slot.channels[channelId] ?? slot.mediaScriptNo;
}

/** AdMob 광고 단위 ID (이 기기 플랫폼 것). 기본값은 config.ts 의 AD_UNITS */
export type AdUnits = { liveNative: string; scheduleBanner: string };
let adUnits: AdUnits = { ...AD_UNITS };

export function getAdUnits(): AdUnits {
  return adUnits;
}

/** 영역별 AdMob 광고 사용 여부(어드민 'AdMob 광고 단위' 카드). 설정을 받기 전엔 켜짐, 받으면 화면이 다시 그려진다 */
export type AdAreas = { liveNative: boolean; scheduleBanner: boolean };
const useAdAreaStore = create<AdAreas>(() => ({ liveNative: true, scheduleBanner: true }));

/** 웹에는 AdMob 이 없어서 광고 칸·배너 자리를 아예 넣지 않는다(빈 'AD' 칸이 보이지 않게) */
const NO_AD_AREAS: AdAreas = { liveNative: false, scheduleBanner: false };

export function useAdAreas(): AdAreas {
  const areas = useAdAreaStore();
  return Platform.OS === 'web' ? NO_AD_AREAS : areas;
}

/* ---------- 서버 값 해석 (형식이 틀린 항목은 기본값 유지) ---------- */

type Raw = Record<string, unknown>;
const isObj = (v: unknown): v is Raw => typeof v === 'object' && v !== null && !Array.isArray(v);
const str = (v: unknown, fallback: string) => (typeof v === 'string' && v.trim() ? v.trim() : fallback);
const bool = (v: unknown, fallback: boolean) => (typeof v === 'boolean' ? v : fallback);
const MEDIA_SCRIPT_RE = /^[A-Za-z0-9-]{1,64}$/;
const AD_UNIT_RE = /^ca-app-pub-\d{10,20}\/\d{6,12}$/;
const unit = (v: unknown, fallback: string) => (typeof v === 'string' && AD_UNIT_RE.test(v.trim()) ? v.trim() : fallback);
const sec = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.min(v, 24 * 3600) : fallback;

function parse(raw: unknown): AudioAdSettings {
  const d = DEFAULT_AUDIO_AD_SETTINGS;
  if (!isObj(raw)) return d;
  const launch = isObj(raw.launch) ? raw.launch : {};
  const preroll = isObj(raw.preroll) ? raw.preroll : {};
  return {
    launch: {
      enabled: bool(launch.enabled, d.launch.enabled),
      mediaScriptNo: str(launch.media_script_no, d.launch.mediaScriptNo),
    },
    preroll: {
      enabled: bool(preroll.enabled, d.preroll.enabled),
      mediaScriptNo: str(preroll.media_script_no, d.preroll.mediaScriptNo),
      minIntervalSec: sec(preroll.min_interval_sec, d.preroll.minIntervalSec),
      channels: isObj(preroll.channels)
        ? Object.fromEntries(
            Object.entries(preroll.channels).flatMap(([id, v]) => {
              const no = str(v, '');
              return no && MEDIA_SCRIPT_RE.test(no) ? [[id, no]] : [];
            }),
          )
        : {},
    },
  };
}

function parseAdAreas(raw: unknown): AdAreas {
  const on = (area: unknown) => (isObj(area) ? bool(area.enabled, true) : true);
  return isObj(raw)
    ? { liveNative: on(raw.live_native), scheduleBanner: on(raw.schedule_banner) }
    : { liveNative: true, scheduleBanner: true };
}

function parseAdUnits(raw: unknown): AdUnits {
  if (!isObj(raw)) return { ...AD_UNITS };
  const os = Platform.OS === 'android' ? 'android' : 'ios';
  const pick = (area: unknown, fallback: string) => (isObj(area) ? unit(area[os], fallback) : fallback);
  return {
    liveNative: pick(raw.live_native, AD_UNITS.liveNative),
    scheduleBanner: pick(raw.schedule_banner, AD_UNITS.scheduleBanner),
  };
}

function apply(cfg: Raw) {
  settings = parse(cfg.audio_ads);
  musicPreroll = parsePreroll(isObj(cfg.music_audio_ads) ? cfg.music_audio_ads.preroll : undefined);
  // 팟캐스트 광고(서버 키는 asmr_audio_ads). ASMR 분리 전 서버에서는 기존 뮤직 설정을 이어받는다.
  asmrPreroll = isObj(cfg.asmr_audio_ads) ? parsePreroll(cfg.asmr_audio_ads.preroll) : musicPreroll;
  youtubePreroll = parsePreroll(isObj(cfg.youtube_audio_ads) ? cfg.youtube_audio_ads.preroll : undefined);
  adUnits = parseAdUnits(cfg.admob_units);
  useAdAreaStore.setState(parseAdAreas(cfg.admob_units));
}

/** 지난 실행에서 받은 /config 를 기기에 저장해 두고, 다음 실행 때 서버 응답을 기다리지 않고 바로 쓴다(인트로 광고를 바로 시작하려고) */
const CACHE_KEY = 'mhz-ad-config';
let fresh = false; // 이번 실행에서 서버 값을 받았는지

/** 앱 시작 시 1회 서버 설정을 읽는다. 실패하면 기본값(또는 지난 실행 값) 그대로. 여러 번 불러도 요청은 한 번 */
export function loadAdSettings(): Promise<void> {
  if (!isApiConfigured) return Promise.resolve();
  loading ??= apiGet<Raw>('/config')
    .then((cfg) => {
      fresh = true;
      apply(cfg);
      AsyncStorage.setItem(CACHE_KEY, JSON.stringify(cfg)).catch(() => undefined);
    })
    .catch(() => undefined);
  return loading;
}

/**
 * 인트로 광고용: 서버 요청을 바로 시작하고, 지난 실행에서 저장해 둔 값이 있으면 그걸 먼저 적용해
 * 서버를 짧게(0.3초)만 기다린다. 처음 설치처럼 저장된 값이 없으면 지금처럼 최대 1.5초 기다린다.
 * (어드민에서 바꾼 값이 서버에서 0.3초 안에 안 오면 그 실행은 지난 값, 다음 실행부터 새 값)
 */
export async function loadAdSettingsForLaunch(): Promise<void> {
  const request = loadAdSettings();
  let cached: Raw | null = null;
  try {
    const raw = await AsyncStorage.getItem(CACHE_KEY);
    cached = raw ? (JSON.parse(raw) as Raw) : null;
  } catch {
    cached = null;
  }
  if (cached && isObj(cached) && !fresh) apply(cached);
  await Promise.race([request, new Promise<void>((r) => setTimeout(r, cached ? 300 : 1500))]);
}

/** 설정을 기다리되 ms 를 넘기면 기본값으로 진행 */
export function loadAdSettingsWithin(ms: number): Promise<void> {
  return Promise.race([loadAdSettings(), new Promise<void>((r) => setTimeout(r, ms))]);
}
