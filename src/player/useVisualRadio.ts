import { useEvent } from 'expo';
import { useVideoPlayer, type VideoPlayer } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { getVisualStreamUrl } from '../api/stream';
import { hasVisual, type Channel } from '../data/channels';
import { registerVisualStop } from './cellularGuard';
import { cellularAllowed, resume, stop } from './controller';

/**
 * 상세(플레이어) 화면의 보이는 라디오.
 * - 켜면 오디오 엔진을 멈추고 같은 채널의 영상 스트림을 expo-video 로 재생한다(소리도 영상에서 나온다).
 * - 끄거나 화면을 닫으면 영상을 멈추고 오디오로 다시 붙는다.
 * - 이전/다음 채널로 넘어가면 오디오가 새 채널을 재생하므로 영상만 끈다.
 * 영상은 화면이 떠 있을 때만 재생한다(백그라운드·잠금화면 제어는 오디오 모드에서만).
 * '셀룰러 데이터로 재생'이 꺼져 있으면 셀룰러에서는 켜지지 않고, 재생 중 셀룰러로 바뀌면 cellularGuard 가 끈다.
 */
export function useVisualRadio(channel: Channel | undefined) {
  const [on, setOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const onRef = useRef(false);
  onRef.current = on;

  const player: VideoPlayer = useVideoPlayer(null, (p) => {
    p.loop = false;
  });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  const turnOff = useCallback(
    (resumeAudio: boolean) => {
      onRef.current = false;
      player.pause();
      player.replace(null, true);
      setOn(false);
      setLoading(false);
      if (resumeAudio) void resume();
    },
    [player],
  );

  const turnOn = useCallback(async () => {
    if (!channel || !hasVisual(channel)) return;
    // 영상은 데이터를 많이 쓰므로 라디오와 같은 셀룰러 설정을 따른다(막히면 안내가 뜬다)
    if (!(await cellularAllowed(true))) return;
    setLoading(true);
    setOn(true);
    onRef.current = true;
    let audioStopped = false;
    try {
      const url = await getVisualStreamUrl(channel);
      if (!onRef.current) return; // 그 사이 사용자가 껐다
      await stop();
      audioStopped = true;
      await player.replaceAsync({ uri: url, contentType: 'hls' });
      if (!onRef.current) return;
      player.play();
    } catch (e) {
      // 주소를 못 받은 경우엔 오디오가 그대로 재생 중이라 다시 붙지 않는다
      turnOff(audioStopped);
      Alert.alert('보이는 라디오를 열 수 없어요', e instanceof Error ? e.message : '잠시 후 다시 시도해 주세요.');
    }
  }, [channel, player, turnOff]);

  // 영상 로딩이 끝나거나 실패하면 상태 반영
  useEffect(() => {
    if (!onRef.current) return;
    if (status === 'readyToPlay') setLoading(false);
    if (status === 'error') {
      turnOff(true);
      Alert.alert('보이는 라디오를 열 수 없어요', '지금은 보이는 라디오를 하지 않는 시간이거나 연결이 불안정해요.');
    }
  }, [status, turnOff]);

  // 켜져 있는 동안 셀룰러 감시에 등록: 셀룰러로 바뀌면 영상만 끈다(오디오로 넘어가지 않음)
  useEffect(() => {
    if (!on) return;
    return registerVisualStop(() => turnOff(false));
  }, [on, turnOff]);

  // 채널이 바뀌면(이전/다음) 오디오가 이미 새 채널을 재생하므로 영상만 끈다
  const channelId = channel?.id;
  useEffect(() => {
    if (onRef.current) turnOff(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId]);

  // 화면을 닫으면 오디오로 돌아간다
  useEffect(
    () => () => {
      if (onRef.current) void resume();
    },
    [],
  );

  const toggle = useCallback(() => {
    if (onRef.current) turnOff(true);
    else void turnOn();
  }, [turnOff, turnOn]);

  const togglePlay = useCallback(async () => {
    if (player.playing) {
      player.pause();
      return;
    }
    if (await cellularAllowed(true)) player.play();
  }, [player]);

  return {
    available: channel ? hasVisual(channel) : false,
    on,
    loading: on && (loading || status === 'loading'),
    isPlaying: on && isPlaying,
    player,
    toggle,
    togglePlay,
  };
}
