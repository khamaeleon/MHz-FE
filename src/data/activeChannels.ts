import { useMemo } from 'react';
import { create } from 'zustand';

import { applyChannelOrder } from './channelOrder';
import { CHANNELS, type Channel } from './channels';
import { getLiveChannel, isInstationHidden, isLiveChannelId, isMusicChannelId } from './musicChannels';

/**
 * 서버에서 켜 둔 채널(어드민 페이지 '채널' 탭). GET /channels 는 켜진 채널만 내려 주므로
 * 그 응답의 id 목록을 '켜진 채널'로 쓴다(useChannelsLive 가 받을 때마다 setActiveChannelIds).
 * 아직 못 받았거나 서버 오류면 null → 앱의 채널을 전부 보여 준다.
 * 꺼진 채널은 목록·검색·편성 탭·즐겨찾기·이전/다음에서 빠진다. 이미 듣고 있던 재생은 끊지 않는다.
 */
const useActiveStore = create<{ ids: Set<string> | null; order: string[] }>(() => ({ ids: null, order: [] }));

export function setActiveChannelIds(ids: string[]) {
  // 빈 응답(서버 DB 문제 등)으로 채널이 모두 사라지지 않게 무시한다
  if (ids.length === 0) return;
  const prev = useActiveStore.getState().ids;
  if (prev && useActiveStore.getState().order.join('|') === ids.join('|')) return;
  useActiveStore.setState({ ids: new Set(ids), order: ids });
}

export function isChannelActive(id: string): boolean {
  // 뮤직 채널(인라이브)은 서버 채널 목록에 없으므로 늘 켜진 것으로 본다
  // 인스테이션은 어드민 '뮤직 채널' 탭에서 끈 것만 빼고 켜짐
  if (isMusicChannelId(id)) return !isInstationHidden(id);
  // 인라이브 라이브 방송은 지금 받아 둔 목록에 있을 때만(끝난 방송·아직 목록을 못 받음 → 자동 재생은 첫 라디오 채널로)
  if (isLiveChannelId(id)) return getLiveChannel(id) !== undefined;
  const ids = useActiveStore.getState().ids;
  return !ids || ids.has(id);
}

/** 앱 채널 목록 중 켜진 것만 서버에서 정한 순서대로 */
export function activeChannels(): Channel[] {
  const ids = useActiveStore.getState().ids;
  return ids ? applyChannelOrder(CHANNELS.filter((c) => ids.has(c.id)), useActiveStore.getState().order, (c) => c.id) : CHANNELS;
}

export function useActiveChannels(): Channel[] {
  const { ids, order } = useActiveStore();
  return useMemo(() => ids ? applyChannelOrder(CHANNELS.filter((c) => ids.has(c.id)), order, (c) => c.id) : CHANNELS, [ids, order]);
}
