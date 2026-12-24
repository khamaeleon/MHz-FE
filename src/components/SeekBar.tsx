import { useMemo, useRef, useState } from 'react';
import { PanResponder, StyleSheet, Text, View, type AccessibilityActionEvent } from 'react-native';

import { clockLabel, seekTarget } from '../player/youtubeMessage';
import { seekYoutube } from '../player/youtubeSession';
import { useYoutubeStore } from '../store/youtube';
import { darkColors as colors } from '../theme';

/** 화면 읽기 기능에서 한 번에 옮기는 시간 */
const STEP_SECONDS = 10;

/**
 * 유튜브 재생 위치. 누르거나 끌면 그 위치로 옮긴다(손을 뗄 때 한 번만).
 * 1초마다 바뀌므로 상세 화면과 따로 다시 그려지게 떼어 둔다.
 */
export function SeekBar() {
  const time = useYoutubeStore((s) => s.status?.time ?? 0);
  const duration = useYoutubeStore((s) => s.status?.duration ?? 0);
  const [width, setWidth] = useState(0);
  /** 끄는 중인 위치(초). null 이면 실제 재생 위치를 보여 준다 */
  const [drag, setDrag] = useState<number | null>(null);
  const live = useRef({ width, duration });
  live.current = { width, duration };

  const pan = useMemo(() => {
    let startX = 0;
    const at = (x: number) => seekTarget(x, live.current.width, live.current.duration);
    return PanResponder.create({
      onStartShouldSetPanResponder: () => live.current.duration > 0,
      onMoveShouldSetPanResponder: () => live.current.duration > 0,
      // 끄는 동안 화면 스크롤이 가로채지 않게
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e) => {
        startX = e.nativeEvent.locationX;
        setDrag(at(startX));
      },
      onPanResponderMove: (_, g) => setDrag(at(startX + g.dx)),
      onPanResponderRelease: (_, g) => {
        if (live.current.duration > 0) seekYoutube(at(startX + g.dx));
        setDrag(null);
      },
      onPanResponderTerminate: () => setDrag(null),
    });
  }, []);

  const shown = drag ?? time;
  const x = duration ? Math.min(1, shown / duration) * width : 0;
  const onAction = (e: AccessibilityActionEvent) => {
    const delta = e.nativeEvent.actionName === 'increment' ? STEP_SECONDS : -STEP_SECONDS;
    if (duration) seekYoutube(Math.min(duration, Math.max(0, time + delta)));
  };

  return (
    <View style={styles.wrap}>
      <View
        {...pan.panHandlers}
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={styles.touch}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel="재생 위치"
        accessibilityState={{ disabled: !duration }}
        accessibilityValue={{ min: 0, max: duration, now: shown, text: duration ? `${clockLabel(shown)} / ${clockLabel(duration)}` : undefined }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={onAction}
      >
        {/* 누른 위치(locationX)가 늘 바 전체 기준이 되게 안쪽은 터치를 받지 않는다 */}
        <View style={styles.track} pointerEvents="none">
          <View style={[styles.fill, { width: x }]} />
        </View>
        {duration > 0 && (
          <View style={[styles.thumb, { left: x - THUMB / 2 }, drag !== null && styles.thumbOn]} pointerEvents="none" />
        )}
      </View>
      <View style={styles.times}>
        <Text style={styles.time}>{duration ? clockLabel(shown) : ''}</Text>
        <Text style={styles.time}>{duration ? clockLabel(duration) : ''}</Text>
      </View>
    </View>
  );
}

const THUMB = 14;
const styles = StyleSheet.create({
  wrap: { marginTop: 4 },
  // 얇은 바를 누르기 쉽게 터치 영역은 높게
  touch: { height: 36, justifyContent: 'center', userSelect: 'none' },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.15)' },
  fill: { height: 4, backgroundColor: colors.primary },
  thumb: { position: 'absolute', top: (36 - THUMB) / 2, width: THUMB, height: THUMB, borderRadius: THUMB / 2, backgroundColor: '#FFFFFF' },
  thumbOn: { transform: [{ scale: 1.4 }] },
  times: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -4, minHeight: 16 },
  time: { color: colors.textSecondary, fontSize: 12, fontVariant: ['tabular-nums'] },
});
