import { Text, View } from 'react-native';

import { colors } from '../theme';

/**
 * 앱 아이콘(assets/design/icon-source.png)과 같은 "막대로 만든 M".
 * 양 끝은 전체 높이, 안쪽 막대는 위에서 내려온 이퀄라이저 모양. [위쪽 여백, 높이] 비율
 */
const BARS: [number, number][] = [
  [0, 1],
  [0.18, 0.41],
  [0.37, 0.4],
  [0.18, 0.41],
  [0, 1],
];

/** 파형 막대 M 마크 */
export function WaveMark({ size = 20, color = colors.primary }: { size?: number; color?: string }) {
  const barWidth = Math.max(2, Math.round(size * 0.2));
  const gap = Math.max(1, Math.round(size * 0.05));
  return (
    <View style={{ flexDirection: 'row', height: size, gap }}>
      {BARS.map(([top, h], i) => (
        <View
          key={i}
          style={{
            width: barWidth,
            marginTop: size * top,
            height: size * h,
            borderRadius: Math.max(1, barWidth * 0.15),
            backgroundColor: color,
          }}
        />
      ))}
    </View>
  );
}

/** 막대 M + Hz 워드마크 */
export function Wordmark({ size = 28 }: { size?: number }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
      <WaveMark size={size} />
      <Text
        style={{
          marginLeft: size * 0.08,
          fontSize: size * 1.3,
          lineHeight: size * 1.3,
          fontWeight: '800',
          color: colors.text,
          letterSpacing: -0.5,
        }}
      >
        Hz
      </Text>
    </View>
  );
}
