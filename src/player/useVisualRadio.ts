import { useEvent } from 'expo';
import { useVideoPlayer, type VideoPlayer } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, AppState } from 'react-native';

import { getVisualStreamUrl } from '../api/stream';
import { hasVisual, type Channel } from '../data/channels';
import { registerVisualStop } from './cellularGuard';
import { cellularAllowed, isRadioActive, pause as pauseRadio, resume, setRadioMuted } from './controller';

/**
 * 상세(플레이어) 화면의 보이는 라디오.
 * - 켜면 같은 채널의 영상 스트림을 expo-video 로 재생한다(소리도 영상에서 나온다).
 *   라디오는 멈추지 않고 소리만 끈 채 계속 튼다(controller setRadioMuted) — 재생 서비스·알림 플레이어가 살아 있게.
 * - 끄거나 화면을 닫거나 앱이 백그라운드로 가면 영상을 끄고 라디오 소리를 켠다 → 끊김 없이 라디오로 이어진다.
 *   (예전엔 라디오를 멈춰 두어서, 보이는 라디오를 보다 앱을 내리면 영상이 멈추고 라디오도 다시 시작되지 않아 소리가 끊겼다)
 * - 이전/다음 채널로 넘어가면 라디오가 새 채널을 재생하므로 영상만 끈다.
 * 영상은 화면이 떠 있을 때만 재생한다(백그라운드·잠금화면 제어는 라디오).
 * '셀룰러 데이터로 재생'이 꺼져 있으면 셀룰러에서는 켜지지 않고, 재생 중 셀룰러로 바뀌면 cellularGuard 가 영상과 라디오를 끈다.
 */
export function useVisualRadio(channel: Channel | undefined) {
  const [on, setOn] = useState(false);
  const [loading, setLoading] = useState(false);
  const onRef = useRef(false);
  onRef.current = on;

  const player: VideoPlayer = useVideoPlayer(null, (p) => {
    p.loop = false;
    // 소리 없이 틀어 둔 라디오가 오디오 포커스를 잃고 멈추지 않게, 영상은 포커스를 혼자 차지하지 않는다
    p.audioMixingMode = 'mixWithOthers';
  });
  const { isPlaying } = useEvent(player, 'playingChange', { isPlaying: player.playing });
  const { status } = useEvent(player, 'statusChange', { status: player.status });

  /**
   * 영상을 끄고 라디오로.
   * - 'radio': 라디오 소리를 켜고, 라디오가 멈춰 있으면 다시 붙는다(끄기·화면 닫기·백그라운드·영상 오류)
   * - 'unmute': 소리만 켠다(이전/다음 채널 — 라디오가 이미 새 채널을 튼다)
   * - 'silent': 소리는 켜지 않는다(셀룰러 전환 — cellularGuard 가 라디오도 멈춘다. 다음 재생 때 소리가 켜진다)
   */
  const turnOff = useCallback(
    (mode: 'radio' | 'unmute' | 'silent') => {
      onRef.current = false;
      player.pause();
      player.replace(null, true);
      setOn(false);
      setLoading(false);
      void (async () => {
        await setRadioMuted(false, mode !== 'silent');
        if (mode === 'radio' && !(await isRadioActive())) await resume();
      })();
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
    try {
      const url = await getVisualStreamUrl(channel);
      if (!onRef.current) return; // 그 사이 사용자가 껐다
      // 라디오는 소리만 끄고 계속 튼다. 멈춰 있었으면 소리 없이 다시 붙여 둔다(앱을 내리면 바로 이어지게)
      await setRadioMuted(true);
      if (!(await isRadioActive())) void resume();
      await player.replaceAsync({ uri: url, contentType: 'hls' });
      if (!onRef.current) return;
      player.play();
    } catch (e) {
      turnOff('radio');
      Alert.alert('보이는 라디오를 열 수 없어요', e instanceof Error ? e.message : '잠시 후 다시 시도해 주세요.');
    }
  }, [channel, player, turnOff]);

  // 영상 로딩이 끝나거나 실패하면 상태 반영
  useEffect(() => {
    if (!onRef.current) return;
    if (status === 'readyToPlay') setLoading(false);
    if (status === 'error') {
      turnOff('radio');
      Alert.alert('보이는 라디오를 열 수 없어요', '지금은 보이는 라디오를 하지 않는 시간이거나 연결이 불안정해요.');
    }
  }, [status, turnOff]);

  // 켜져 있는 동안 셀룰러 감시에 등록: 셀룰러로 바뀌면 영상을 끈다(라디오도 cellularGuard 가 멈춘다)
  useEffect(() => {
    if (!on) return;
    return registerVisualStop(() => turnOff('silent'));
  }, [on, turnOff]);

  // 켜져 있는 동안 앱이 백그라운드로 가면(홈·잠금·다른 앱) 영상은 멈추므로 끄고 라디오 소리로 이어 간다
  useEffect(() => {
    if (!on) return;
    const sub = AppState.addEventListener('change', (state) => {
      // 영상을 일시정지해 둔 상태였으면 라디오도 멈춰 있으니 소리만 켜 두고 다시 틀지 않는다
      if (state === 'background' && onRef.current) turnOff(player.playing ? 'radio' : 'unmute');
    });
    return () => sub.remove();
  }, [on, turnOff, player]);

  // 채널이 바뀌면(이전/다음) 오디오가 이미 새 채널을 재생하므로 영상만 끈다
  const channelId = channel?.id;
  useEffect(() => {
    if (onRef.current) turnOff('unmute');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channelId]);

  // 화면을 닫으면 라디오 소리로 돌아간다(라디오가 멈춰 있었으면 다시 붙는다)
  useEffect(
    () => () => {
      if (!onRef.current) return;
      onRef.current = false;
      void (async () => {
        await setRadioMuted(false);
        if (!(await isRadioActive())) await resume();
      })();
    },
    [],
  );

  const toggle = useCallback(() => {
    if (onRef.current) turnOff('radio');
    else void turnOn();
  }, [turnOff, turnOn]);

  // 영상 일시정지/재생: 소리 없이 틀어 둔 라디오도 같이 멈추고 다시 붙는다(일시정지한 채 앱을 내려도 소리가 나지 않게)
  const togglePlay = useCallback(async () => {
    if (player.playing) {
      player.pause();
      void pauseRadio();
      return;
    }
    if (!(await cellularAllowed(true))) return;
    player.play();
    if (!(await isRadioActive())) void resume();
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
