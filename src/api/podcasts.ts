import { useEffect } from 'react';

import { setPodcasts } from '../data/musicChannels';
import { usePlayerStore } from '../store/player';
import { apiGet, isApiConfigured } from './client';

const REFRESH_MS = 60_000;

/**
 * 어드민에서 등록한 팟캐스트 채널을 1분마다 받아 src/data/musicChannels.ts 에 넣는다. 앱 루트(app/_layout.tsx)에서 한 번만 쓴다.
 * (마지막에 들은 채널을 시작할 때 이어 틀려면 어느 화면이든 목록이 있어야 한다)
 * 실패하면 지난 목록을, 한 번도 못 받았으면 앱에 들어 있는 기본 목록을 쓴다.
 */
export function usePodcastsSync() {
  useEffect(() => {
    if (!isApiConfigured) return;
    let alive = true;
    const load = () =>
      apiGet<{ channels?: unknown }>('/podcasts')
        .then((res) => {
          if (alive && Array.isArray(res.channels)) setPodcasts(res.channels, usePlayerStore.getState().currentId);
        })
        .catch(() => undefined);
    void load();
    const timer = setInterval(load, REFRESH_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);
}
