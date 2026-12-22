import type { Channel } from '../data/channels';

/** 잠금화면·알림 플레이어에 보여 줄 정보 (지금 방송 중인 프로그램) */
export type NowPlayingInfo = {
  channelId: string;
  title: string;
  artist: string;
  /** https 이미지 주소. 없으면 앱 아이콘 */
  artworkUrl: string | null;
};

export type PlaybackStatus = {
  isPlaying: boolean;
  isBuffering: boolean;
};

/** 오디오 엔진이 지켜야 할 형태. 실제 앱(trackplayer)과 Expo Go 확인용(expoaudio) 두 가지 구현이 있다. */
export type Engine = {
  setup(): Promise<void>;
  /** isLatest()가 false면 사용자가 그 사이 다른 채널을 눌렀다는 뜻이라 아무것도 하지 않는다. */
  play(channel: Channel, isLatest: () => boolean): Promise<void>;
  pause(): Promise<void>;
  /** 멈춰 둔 음원을 멈춘 곳부터 잇는다(팟캐스트 회차). 이 채널이 멈춰 있는 상태가 아니면 false */
  resume(channelId: string): Promise<boolean>;
  stop(): Promise<void>;
  /** 0~1. Android 프리롤 광고 동안 라디오를 소리 없이 미리 틀어 둘 때 쓴다(controller.ts) */
  setVolume(volume: number): Promise<void>;
  isActive(): Promise<boolean>;
  /** 잠금화면·알림 플레이어 정보 바꾸기 (그 채널을 재생 중이 아니면 다음 재생 때 쓴다) */
  setNowPlaying(info: NowPlayingInfo): Promise<void>;
  /** React hook */
  useStatus(): PlaybackStatus;
};
