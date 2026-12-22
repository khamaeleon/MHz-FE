import { useEffect } from 'react';

import { API_URL, isApiConfigured, useChannelsLive } from '../api/client';
import { useMusicStatus } from '../api/musicNow';
import { BROADCASTER_LABEL, frequencyLabel, getChannel, isMusicOrPodcast } from '../data/channels';
import { usePlayerStore } from '../store/player';
import { setNowPlaying } from './engine';

/**
 * 알림·잠금화면용 아트워크. 프로그램 이미지는 16:9 인데 갤럭시 알림 플레이어·iOS 잠금화면은 정사각형으로 잘라 크게 키워
 * 글자 일부만 보였다 → 서버(MHz-BE GET /artwork)가 정사각형 캔버스 가운데에 원본을 통째로 넣은 이미지를 쓴다.
 */
function artworkFor(thumb: string | null | undefined): string | null {
  if (!thumb?.startsWith('https://')) return null;
  return isApiConfigured ? `${API_URL}/artwork?src=${encodeURIComponent(thumb)}` : thumb;
}

/**
 * 잠금화면·알림 플레이어에 지금 방송 중인 프로그램 제목·이미지를 보여 준다.
 * 채널별 현재 방송은 LIVE 탭과 같은 GET /channels(1분마다 갱신)에서 꺼낸다. 앱 루트(app/_layout.tsx)에서 한 번만 쓴다.
 * 편성 정보가 없는 채널은 채널 이름 + "방송사 · 주파수" + 앱 아이콘.
 */
export function useNowPlayingSync() {
  const currentId = usePlayerStore((s) => s.currentId);
  const live = useChannelsLive();
  const music = useMusicStatus(getChannel(currentId));

  useEffect(() => {
    const channel = getChannel(currentId);
    if (!channel) return;
    // 인라이브·팟캐스트: 제목 = 지금 곡(회차 제목), 부제 = 채널 이름, 이미지 = 채널 이미지
    if (isMusicOrPodcast(channel)) {
      // 팟캐스트 스트림의 부제는 채널 설명이라 제목으로 쓰지 않는다
      const subtitle = channel.broadcaster === 'podcast' && !channel.onDemand ? undefined : channel.subtitle;
      void setNowPlaying({
        channelId: channel.id,
        title: music?.song ?? subtitle ?? channel.name,
        artist: music?.song || subtitle ? channel.name : frequencyLabel(channel),
        artworkUrl: channel.cover ?? null,
      });
      return;
    }
    const now = live.get(channel.id)?.now;
    const program = now?.program_title || now?.title || null;
    const freq = frequencyLabel(channel);
    void setNowPlaying({
      channelId: channel.id,
      title: program ?? channel.name,
      artist: program ? `${channel.name} · ${freq}` : `${BROADCASTER_LABEL[channel.broadcaster]} · ${freq}`,
      artworkUrl: artworkFor(now?.thumbnail_url),
    });
  }, [currentId, live, music]);
}
