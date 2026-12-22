import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { create } from 'zustand';

import { getStreamUrl } from '../api/stream';
import type { Engine, PlaybackStatus } from './types';

/**
 * Expo Go 확인용 엔진 (expo-audio).
 * 앱이 화면에 떠 있을 때의 재생만 확인할 수 있고, 백그라운드 재생·잠금화면 제어는 없다.
 */

const useStatusStore = create<PlaybackStatus>(() => ({ isPlaying: false, isBuffering: false }));

let player: AudioPlayer | null = null;
let currentChannelId: string | null = null;

const engine: Engine = {
  async setup() {
    console.log('[MHz] Expo Go 확인 모드: expo-audio 로 재생합니다 (백그라운드·잠금화면 제어 없음)');
    await setAudioModeAsync({ playsInSilentMode: true });
  },

  async play(channel, isLatest) {
    const url = await getStreamUrl(channel);
    if (!isLatest()) return;
    currentChannelId = channel.id;
    useStatusStore.setState({ isBuffering: true });

    if (!player) {
      player = createAudioPlayer({ uri: url });
      player.addListener('playbackStatusUpdate', (status) => {
        // 재생 중에는 0.5초마다 상태가 오므로 값이 바뀔 때만 알린다(아니면 구독 화면이 계속 다시 그려진다)
        const prev = useStatusStore.getState();
        if (prev.isPlaying !== status.playing || prev.isBuffering !== status.isBuffering) {
          useStatusStore.setState({ isPlaying: status.playing, isBuffering: status.isBuffering });
        }
      });
    } else {
      player.replace({ uri: url });
    }
    player.play();
  },

  async pause() {
    player?.pause();
  },

  async resume(channelId) {
    if (!player || player.playing || currentChannelId !== channelId || player.currentStatus.didJustFinish) return false;
    player.play();
    return true;
  },

  async stop() {
    currentChannelId = null;
    player?.pause();
  },

  async setVolume(volume) {
    if (player) player.volume = volume;
  },

  // Expo Go 확인 모드: 잠금화면·알림 플레이어가 없어서 아무것도 하지 않는다
  async setNowPlaying() {},

  async isActive() {
    return player?.playing ?? false;
  },

  useStatus() {
    const isPlaying = useStatusStore((s) => s.isPlaying);
    const isBuffering = useStatusStore((s) => s.isBuffering);
    return { isPlaying, isBuffering };
  },
};

export default engine;
