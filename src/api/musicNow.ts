import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';

import type { Channel } from '../data/channels';
import { usePodcasts } from '../data/musicChannels';
import { parseShoutcast7, statusUrl, type ShoutcastStatus } from '../music/shoutcast';

/**
 * 뮤직 채널(인라이브)의 지금 나오는 곡. SHOUTcast 상태 페이지(/7.html)를 읽는다.
 * 이 서버는 브라우저(User-Agent 에 Mozilla)가 아니면 상태 페이지 대신 오디오를 보내서 User-Agent 를 붙인다.
 * 같은 채널을 여러 화면(플레이어·뮤직 탭·잠금화면 동기화)이 함께 물어도 15초 안에는 한 번만 받는다.
 */

const REFRESH_MS = 20_000;
const FRESH_MS = 15_000;
const TIMEOUT_MS = 5000;

const cache = new Map<string, { at: number; value: ShoutcastStatus | null; pending?: Promise<ShoutcastStatus | null> }>();

async function fetchStatus(url: string): Promise<ShoutcastStatus | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0' }, signal: controller.signal });
    if (!res.ok) return null;
    return parseShoutcast7(await res.text());
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export function getMusicStatus(channel: Channel): Promise<ShoutcastStatus | null> {
  if (channel.resolver.type !== 'url') return Promise.resolve(null);
  const url = statusUrl(channel.resolver.url);
  const hit = cache.get(url);
  if (hit?.pending) return hit.pending;
  if (hit && Date.now() - hit.at < FRESH_MS) return Promise.resolve(hit.value);
  const pending = fetchStatus(url).then((value) => {
    cache.set(url, { at: Date.now(), value });
    return value;
  });
  cache.set(url, { at: hit?.at ?? 0, value: hit?.value ?? null, pending });
  return pending;
}

/** channel 이 없거나 뮤직 채널이 아니면 null. 20초마다 갱신 */
export function useMusicStatus(channel: Channel | undefined | null): ShoutcastStatus | null {
  const [status, setStatus] = useState<ShoutcastStatus | null>(null);
  const target = channel?.broadcaster === 'inlive' ? channel : null;

  useEffect(() => {
    setStatus(null);
    if (!target) return;
    let alive = true;
    const load = () => getMusicStatus(target).then((s) => alive && setStatus(s));
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [target]);

  return status;
}

/** 화면이 보이고 enabled 인 동안 인라이브 인스테이션의 지금 곡을 30초마다 받는다 (채널 id → 곡) */
export function useInstationSongs(enabled: boolean): Record<string, string | null> {
  const [songs, setSongs] = useState<Record<string, string | null>>({});
  const list = usePodcasts();
  useFocusEffect(
    useCallback(() => {
      if (!enabled) return;
      let alive = true;
      const stations = list.map((p) => p.channel).filter((c) => c.broadcaster === 'inlive');
      const load = () =>
        Promise.all(stations.map(async (c) => [c.id, (await getMusicStatus(c))?.song ?? null] as const)).then(
          (entries) => alive && setSongs(Object.fromEntries(entries)),
        );
      void load();
      const timer = setInterval(load, 30_000);
      return () => {
        alive = false;
        clearInterval(timer);
      };
    }, [enabled, list]),
  );
  return songs;
}
