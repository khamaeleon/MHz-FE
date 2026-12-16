import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

import { setHiddenInstation, setMusicChannelOrder, setLiveRooms, type LiveRoom } from '../data/musicChannels';
import { usePlayerStore } from '../store/player';
import { apiGet, isApiConfigured } from './client';

/**
 * 인라이브 회원 라이브 방송 목록 (MHz-BE GET /music/inlive/live — 서버가 인라이브 사이트에서 1분마다 받아 둔다).
 * 받은 목록은 src/data/musicChannels.ts 에 넣어 getChannel·이전/다음·플레이어가 같은 채널을 쓰게 한다.
 */

const REFRESH_MS = 60_000;

export const getInliveLive = () => apiGet<{ rooms: LiveRoom[] }>('/music/inlive/live');
/** 어드민 '뮤직 채널' 탭에서 끈 인스테이션 (라이브 방송국 숨김은 서버가 목록에서 이미 뺀다) */
export const getMusicSettings = () => apiGet<{ hidden_instation: string[]; order_music?: string[]; order_asmr?: string[] }>('/music/settings');

export type LiveLoadState = 'idle' | 'loading' | 'ok' | 'error';

/** 화면이 보이고 enabled 인 동안 1분마다 목록을 받는다. 실패해도 지난 목록은 그대로 둔다 */
export function useInliveLiveRefresh(enabled = true, includeLive = true): { state: LiveLoadState; reload: () => void } {
  const [state, setState] = useState<LiveLoadState>(isApiConfigured ? 'loading' : 'error');
  const [nonce, setNonce] = useState(0);

  useFocusEffect(
    useCallback(() => {
      if (!isApiConfigured || !enabled) return;
      let alive = true;
      const load = async () => {
        // 숨긴 인스테이션은 따로 받는다(실패해도 라이브 목록에는 영향 없음 — 지난 값 유지)
        getMusicSettings()
          .then((s) => {
            if (!alive) return;
            setHiddenInstation(Array.isArray(s.hidden_instation) ? s.hidden_instation : []);
            setMusicChannelOrder(Array.isArray(s.order_music) ? s.order_music : [], Array.isArray(s.order_asmr) ? s.order_asmr : []);
          })
          .catch(() => undefined);
        if (!includeLive) return;
        try {
          const { rooms } = await getInliveLive();
          if (!alive) return;
          setLiveRooms(Array.isArray(rooms) ? rooms : [], usePlayerStore.getState().currentId);
          setState('ok');
        } catch {
          if (alive) setState((s) => (s === 'ok' ? 'ok' : 'error'));
        }
      };
      void load();
      const timer = setInterval(load, REFRESH_MS);
      return () => {
        alive = false;
        clearInterval(timer);
      };
    }, [nonce, enabled, includeLive]),
  );

  const reload = useCallback(() => {
    setState('loading');
    setNonce((n) => n + 1);
  }, []);

  return { state, reload };
}
