import TrackPlayer, {
  AppKilledPlaybackBehavior,
  Capability,
  State,
  TrackType,
  usePlaybackState,
} from 'react-native-track-player';

import { getStreamUrl } from '../api/stream';
import { BROADCASTER_LABEL, frequencyLabel, streamFormat } from '../data/channels';
import type { Engine, NowPlayingInfo } from './types';

/** 실제 앱용 엔진: 백그라운드 재생, 잠금화면·제어센터·이어폰 버튼 지원 */

const ARTWORK = require('../../assets/icon.png');

/** 마지막으로 받은 '지금 방송' 정보. play() 가 트랙을 넣을 때 같은 채널이면 이 값으로 시작한다 */
let nowPlaying: NowPlayingInfo | null = null;
let appliedKey = '';

const infoKey = (i: NowPlayingInfo) => `${i.channelId}|${i.title}|${i.artist}|${i.artworkUrl ?? ''}`;
const trackMeta = (i: NowPlayingInfo) => ({ title: i.title, artist: i.artist, artwork: i.artworkUrl ?? ARTWORK });

let setupPromise: Promise<void> | null = null;

const engine: Engine = {
  setup() {
    if (!setupPromise) {
      setupPromise = (async () => {
        try {
          await TrackPlayer.setupPlayer({ autoHandleInterruptions: true });
        } catch (e) {
          // 핫 리로드 등으로 이미 초기화된 경우는 무시
          if (!String((e as Error)?.message ?? e).includes('already been initialized')) throw e;
        }
        await TrackPlayer.updateOptions({
          // 앱을 내려도(백그라운드) 계속 재생. 최근 앱 목록에서 앱을 닫으면 재생을 멈추고 알림 플레이어도 없앤다
          android: {
            appKilledPlaybackBehavior: AppKilledPlaybackBehavior.StopPlaybackAndRemoveNotification,
            // stopForegroundGracePeriod 는 기본값(5초) — 채널을 바꿀 때 reset→add 사이에 알림 플레이어가 사라지지 않게.
            // 0 으로 하면 알림의 이전/다음 버튼을 누를 때마다 플레이어가 꺼졌다(2026-12-02)
          },
          capabilities: [
            Capability.Play,
            Capability.Pause,
            Capability.SkipToNext,
            Capability.SkipToPrevious,
          ],
          compactCapabilities: [Capability.Play, Capability.Pause, Capability.SkipToNext],
        });
      })().catch((e) => {
        setupPromise = null;
        throw e;
      });
    }
    return setupPromise;
  },

  async play(channel, isLatest) {
    await engine.setup();
    const url = await getStreamUrl(channel);
    if (!isLatest()) return;
    await TrackPlayer.reset();
    const info = nowPlaying?.channelId === channel.id ? nowPlaying : null;
    appliedKey = info ? infoKey(info) : '';
    await TrackPlayer.add({
      id: channel.id,
      url,
      type: streamFormat(channel) === 'hls' ? TrackType.HLS : TrackType.Default,
      title: channel.name,
      artist: `${BROADCASTER_LABEL[channel.broadcaster]} · ${frequencyLabel(channel)}`,
      artwork: ARTWORK,
      ...(info ? trackMeta(info) : null),
      isLiveStream: !channel.onDemand,
    });
    if (!isLatest()) return;
    await TrackPlayer.play();
  },

  async pause() {
    await TrackPlayer.pause();
  },

  async resume(channelId) {
    const { state } = await TrackPlayer.getPlaybackState();
    if (state !== State.Paused || (await TrackPlayer.getActiveTrack())?.id !== channelId) return false;
    await TrackPlayer.play();
    return true;
  },

  async stop() {
    await TrackPlayer.reset();
  },

  async setVolume(volume) {
    await engine.setup();
    await TrackPlayer.setVolume(volume);
  },

  async setNowPlaying(info) {
    nowPlaying = info;
    const key = infoKey(info);
    if (key === appliedKey) return;
    try {
      const track = await TrackPlayer.getActiveTrack();
      if (track?.id !== info.channelId) return; // 다른 채널이거나 아직 트랙이 없음 → play() 때 반영
      const index = await TrackPlayer.getActiveTrackIndex();
      if (index == null) return;
      await TrackPlayer.updateMetadataForTrack(index, trackMeta(info));
      appliedKey = key;
    } catch {
      // 플레이어가 아직 준비 전이면 다음 갱신 때 다시 시도
    }
  },

  async isActive() {
    const { state } = await TrackPlayer.getPlaybackState();
    return state === State.Playing || state === State.Buffering || state === State.Loading;
  },

  useStatus() {
    const { state } = usePlaybackState();
    return {
      isPlaying: state === State.Playing,
      isBuffering: state === State.Buffering || state === State.Loading,
    };
  },
};

export default engine;
