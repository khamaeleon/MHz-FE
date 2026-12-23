import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import type { YoutubeItem } from '../api/youtube';
import { YT_BACKGROUND_TEST } from '../player/youtubeBackground';
import { openYoutube } from '../player/youtubeSession';
import { useYoutubeStore } from '../store/youtube';
import { radius } from '../theme';
import { themedStyles, useColors } from '../useTheme';

/** AI 음원 카드. 누르면 LIVE 상단 플레이어에서 재생된다. 별도 화면(app/youtube.tsx)은 백그라운드 재생 실험에서만 쓴다 */
export const YoutubeCard = memo(function YoutubeCard({ item }: { item: YoutubeItem }) {
  const colors = useColors();
  const styles = useStyles();
  const isCurrent = useYoutubeStore((s) => s.item?.id === item.id);
  return (
    <Pressable
      onPress={() =>
        YT_BACKGROUND_TEST && Platform.OS !== 'web'
          ? router.push({
              pathname: '/youtube',
              params: { kind: item.kind, id: item.yt_id, title: item.title, channel: item.channel_title ?? '' },
            })
          : void openYoutube(item)
      }
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.thumb, isCurrent && styles.thumbActive]}>
        {item.thumbnail_url ? (
          <Image source={item.thumbnail_url} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} cachePolicy="memory-disk" />
        ) : null}
        <View style={styles.badge}>
          <Ionicons name="logo-youtube" size={12} color="#FFFFFF" />
          <Text style={styles.badgeText}>{item.kind === 'playlist' ? '재생목록' : '영상'}</Text>
        </View>
        <View style={styles.play}>
          <Ionicons name="play" size={16} color="#FFFFFF" />
        </View>
      </View>
      <Text style={[styles.name, isCurrent && { color: colors.primary }]} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.sub} numberOfLines={1}>
        {item.channel_title || 'YouTube'}
      </Text>
    </Pressable>
  );
});

const useStyles = themedStyles((colors) => ({
  card: { flex: 1 },
  thumb: { aspectRatio: 3 / 2, borderRadius: radius.card, overflow: 'hidden', backgroundColor: colors.surface, borderWidth: 2, borderColor: 'transparent' },
  thumbActive: { borderColor: colors.primary },
  badge: {
    position: 'absolute',
    left: 6,
    bottom: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  play: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 8 },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
}));
