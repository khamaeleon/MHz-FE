import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import type { Channel } from '../data/channels';
import { BROADCASTER_LABEL, frequencyShort } from '../data/channels';

/**
 * 프로그램 썸네일 대신 쓰는 채널 아트워크.
 * - 기본: 방송사 · 짧은 이름 · 주파수
 * - compact: 짧은 이름만 작게 (썸네일 로딩 자리 등)
 * - tile: 편성 탭 채널 아이콘처럼 작은 정사각형에 짧은 이름 + 아래 주파수(인터넷 전용은 '인터넷')
 * 채널 이미지(cover, 뮤직 채널)가 있으면 모양과 상관없이 그 이미지를 채운다(로딩 중·실패 시 그라데이션).
 */
export function ChannelArt({
  channel,
  size,
  style,
  compact = false,
  tile = false,
}: {
  channel: Channel;
  size?: number;
  style?: StyleProp<ViewStyle>;
  compact?: boolean;
  tile?: boolean;
}) {
  if (channel.cover) {
    return (
      <View style={[{ overflow: 'hidden' }, size ? { width: size, height: size } : null, style]}>
        <LinearGradient colors={channel.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Image
          source={channel.cover}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={150}
          cachePolicy="memory-disk"
          recyclingKey={channel.id}
        />
      </View>
    );
  }
  if (tile) {
    return (
      <View style={[{ overflow: 'hidden' }, size ? { width: size, height: size } : null, style]}>
        <LinearGradient colors={channel.colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.tileCenter}>
          <Text style={styles.tileName} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {channel.shortName}
          </Text>
          <Text style={styles.tileFreq} numberOfLines={1}>
            {frequencyShort(channel) || '인터넷'}
          </Text>
        </View>
      </View>
    );
  }
  const scale = compact ? 0.45 : 1;
  return (
    <View style={[{ overflow: 'hidden' }, size ? { width: size, height: size } : null, style]}>
      <LinearGradient
        colors={channel.colors}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={styles.center}>
        {!compact && (
          <Text style={[styles.broadcaster, { fontSize: 13 * scale }]}>
            {BROADCASTER_LABEL[channel.broadcaster]}
          </Text>
        )}
        <Text
          style={[styles.short, { fontSize: 26 * scale }]}
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {channel.shortName}
        </Text>
        {!compact && frequencyShort(channel) !== '' && (
          <Text style={styles.freq}>{frequencyShort(channel)}</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  broadcaster: { color: 'rgba(255,255,255,0.7)', fontWeight: '700', letterSpacing: 1 },
  short: { color: '#FFFFFF', fontWeight: '800', letterSpacing: -0.5 },
  freq: { color: 'rgba(255,255,255,0.55)', fontSize: 12, fontWeight: '600', marginTop: 2 },
  tileCenter: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  tileName: { color: '#FFFFFF', fontSize: 13, fontWeight: '800', letterSpacing: -0.3 },
  tileFreq: { color: 'rgba(255,255,255,0.72)', fontSize: 11, fontWeight: '600', marginTop: 2 },
});
