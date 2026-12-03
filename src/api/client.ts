import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { setActiveChannelIds } from '../data/activeChannels';

/**
 * MHz-BE API 클라이언트 (편성표·선곡표).
 * 주소는 빌드 시 EXPO_PUBLIC_API_URL 로 넣는다(.env.local 또는 EAS 환경변수). 예: https://api.example.com
 * iOS 는 http 주소를 막으므로 실서버는 https 여야 한다(개발 중 시뮬레이터의 localhost 는 예외).
 */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');
export const isApiConfigured = API_URL !== '';

const TIMEOUT_MS = 8000;

export class ApiError extends Error {}

export async function apiGet<T>(path: string): Promise<T> {
  if (!isApiConfigured) throw new ApiError('편성 서버 주소가 설정되지 않았어요');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API_URL}${path}`, { signal: controller.signal });
    if (!res.ok) throw new ApiError(`편성 서버 오류 (HTTP ${res.status})`);
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError('편성 서버에 연결하지 못했어요');
  } finally {
    clearTimeout(timer);
  }
}

/* ---------- 응답 타입 (MHz-BE src/server.js) ---------- */

export type ScheduleSlot = {
  id: number;
  title: string;
  starts_at: string;
  ends_at: string;
  program_id: number | null;
  program_title: string | null;
  thumbnail_url: string | null;
};

export type Song = {
  id?: number;
  title: string;
  artist: string | null;
  played_at: string;
};

export type NowInfo = {
  current: Omit<ScheduleSlot, 'id'> | null;
  next: Omit<ScheduleSlot, 'id'> | null;
  latest_song: Song | null;
};

/** GET /channels 의 채널별 현재 방송 (채널 메타데이터는 앱의 channels.ts 를 쓰므로 필요한 필드만) */
export type ChannelLive = {
  id: string;
  now: Omit<ScheduleSlot, 'id'> | null;
  latest_song: Song | null;
};

export const getSchedule = (channelId: string, date: string) =>
  apiGet<ScheduleSlot[]>(`/schedule?channel=${encodeURIComponent(channelId)}&date=${date}`);
export const getSongs = (channelId: string, date: string) =>
  apiGet<Song[]>(`/songs?channel=${encodeURIComponent(channelId)}&date=${date}`);
export const getChannelsLive = () => apiGet<ChannelLive[]>('/channels');

/** 마이 탭: 공지사항·FAQ (MHz-BE notices / faqs 테이블) */
export type Notice = { id: number; title: string; body: string; is_pinned: boolean; published_at: string };
export type Faq = { id: number; question: string; answer: string; sort_order: number };
export const getNotices = () => apiGet<Notice[]>('/notices');

/** 검색 (GET /search?q=). 채널은 앱에서 바로 찾으므로 프로그램 결과만 쓴다 */
export type ProgramHit = {
  id: number;
  title: string;
  thumbnail_url: string | null;
  channel: { id: string; name: string };
};
export const searchPrograms = (q: string) =>
  apiGet<{ programs: ProgramHit[] }>(`/search?q=${encodeURIComponent(q)}`).then((r) => r.programs ?? []);
export const getFaqs = () => apiGet<Faq[]>('/faqs');
export const getNow = (channelId: string) => apiGet<NowInfo>(`/channels/${encodeURIComponent(channelId)}/now`);

/* ---------- 화면용 훅 ---------- */

type CacheEntry = { at: number; data: unknown };
const cache = new Map<string, CacheEntry>();

/**
 * key 가 바뀌면 다시 불러온다. key 가 null 이면 호출하지 않는다.
 * 같은 key 는 ttlMs 동안 메모리 캐시를 먼저 보여 준다. refreshMs 를 주면 화면이 떠 있는 동안 주기적으로 갱신한다.
 */
export function useApi<T>(
  key: string | null,
  load: () => Promise<T>,
  { ttlMs = 60_000, refreshMs }: { ttlMs?: number; refreshMs?: number } = {},
) {
  // 상태에 어느 key 의 결과인지 함께 저장한다. key 가 바뀐 직후나 이전 key 의 요청이 늦게 끝났을 때
  // 다른 채널·날짜의 데이터가 섞여 보이지 않게, 반환할 때 현재 key 의 것만 돌려준다.
  type State = { key: string | null; data: T | null; error: string | null; loading: boolean };
  const fresh = (k: string | null): State => {
    const hit = k ? cache.get(k) : undefined;
    return { key: k, data: (hit?.data as T) ?? null, error: null, loading: k !== null && !hit };
  };
  const [state, setState] = useState<State>(() => fresh(key));
  const loadRef = useRef(load);
  loadRef.current = load;

  const run = useCallback(
    async (force: boolean) => {
      if (!key) return;
      const hit = cache.get(key);
      if (hit && !force && Date.now() - hit.at < ttlMs) {
        setState({ key, data: hit.data as T, error: null, loading: false });
        return;
      }
      setState((s) => ({
        key,
        data: hit ? (hit.data as T) : s.key === key ? s.data : null,
        error: null,
        loading: !hit,
      }));
      try {
        const data = await loadRef.current();
        cache.set(key, { at: Date.now(), data });
        setState({ key, data, error: null, loading: false });
      } catch (e) {
        const error = e instanceof Error ? e.message : '알 수 없는 오류';
        setState((s) => ({ key, data: s.key === key ? s.data : null, error, loading: false }));
      }
    },
    [key, ttlMs],
  );

  useEffect(() => {
    let alive = true;
    setState(fresh(key));
    if (!key) return;
    void run(false);
    const timer = refreshMs ? setInterval(() => alive && void run(true), refreshMs) : undefined;
    return () => {
      alive = false;
      if (timer) clearInterval(timer);
    };
    // fresh 는 key 로만 결정된다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, run, refreshMs]);

  // 지금 key 의 결과가 아니면(바뀐 직후·늦게 도착한 이전 요청) 현재 key 기준으로 다시 계산해 돌려준다
  const current = state.key === key ? state : fresh(key);
  return { data: current.data, error: current.error, loading: current.loading, reload: () => run(true) };
}

/**
 * 모든 채널의 지금 방송 (채널 id → 현재 슬롯). LIVE 목록 카드에 쓴다.
 * 서버 응답 캐시가 60초라 1분마다 갱신한다. 서버 미설정·오류면 빈 Map(카드는 채널 아트로 표시).
 */
export function useChannelsLive(): Map<string, ChannelLive> {
  const { data } = useApi<ChannelLive[]>(isApiConfigured ? 'channels-live' : null, getChannelsLive, {
    ttlMs: 60_000,
    refreshMs: 60_000,
  });
  // 서버는 켜진 채널만 내려 준다 → 어드민에서 끈 채널을 앱 목록에서 숨긴다
  useEffect(() => {
    if (data) setActiveChannelIds(data.map((c) => c.id));
  }, [data]);
  return useMemo(() => new Map((data ?? []).map((c) => [c.id, c])), [data]);
}

/* ---------- KST 시각 도우미 (기기 시간대와 무관하게 한국 시간으로 표시) ---------- */

const KST_MS = 9 * 3600_000;

/** KST 기준 오늘(+offset일) 'YYYY-MM-DD' */
export function kstDate(offsetDays = 0): string {
  return new Date(Date.now() + KST_MS + offsetDays * 86400_000).toISOString().slice(0, 10);
}

/** ISO 시각 → 'HH:MM' (KST) */
export function kstTime(iso: string): string {
  return new Date(Date.parse(iso) + KST_MS).toISOString().slice(11, 16);
}

export function isOnAir(slot: { starts_at: string; ends_at: string }, now = Date.now()): boolean {
  return Date.parse(slot.starts_at) <= now && now < Date.parse(slot.ends_at);
}

/** 방송 진행률 0~1 */
export function slotProgress(slot: { starts_at: string; ends_at: string }, now = Date.now()): number {
  const start = Date.parse(slot.starts_at);
  const end = Date.parse(slot.ends_at);
  if (!(end > start)) return 0;
  return Math.min(1, Math.max(0, (now - start) / (end - start)));
}

/** intervalMs 마다 다시 그리게 하는 현재 시각 (진행 바용) */
export function useNowTick(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
