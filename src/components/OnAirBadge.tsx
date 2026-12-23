import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { darkColors as colors, radius } from '../theme';

/** 재생 중인 채널 표시: 빨간 ON AIR 배지. active 면 흰 점이 천천히 깜빡인다 */
export function OnAirBadge({ active, style }: { active: boolean; style?: StyleProp<ViewStyle> }) {
  const pulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (!active) {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.25, duration: 600, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: 600, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [active, pulse]);

  return (
    <View style={[styles.badge, style]}>
      <Animated.View style={[styles.dot, { opacity: pulse }]} />
      <Text style={styles.text}>ON AIR</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.live,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFFFFF', marginRight: 4 },
  text: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
});
