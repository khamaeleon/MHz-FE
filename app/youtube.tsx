import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useYoutubeItems, type YoutubeItem } from '../src/api/youtube';
import { Equalizer } from '../src/components/Equalizer';
import { useYoutubeControls } from '../src/components/LiveHero';
import { SeekBar } from '../src/components/SeekBar';
import { youtubeFavoriteId } from '../src/data/youtubeFavorites';
import { openYoutube, skipYoutubeAd, stepYoutube, toggleYoutube } from '../src/player/youtubeSession';
import { usePrefs } from '../src/store/prefs';
import { useYoutubeStore } from '../src/store/youtube';
import { darkColors as colors, radius } from '../src/theme';

const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

/**
 * 유튜브 채널 상세. 라디오 상세(app/player.tsx)와 같은 모양이고 테마와 상관없이 어둡다.
 * 유튜브 플레이어(WebView)는 옮기면 처음부터 다시 로딩되므로 아래 LIVE 화면에 그대로 두고, 여기서는 이미지와 조작 버튼만 보여 준다.
 */
export default function YoutubeScreen() {
  const item = useYoutubeStore((s) => s.item);
  const insets = useSafeAreaInsets();
  const top = Math.max(insets.top, initialWindowMetrics?.insets.top ?? 0);
  const bottom = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);

  if (!item) {
    return (
      <View style={[styles.screen, styles.center, { paddingTop: top, paddingBottom: bottom }]}>
        <StatusBar style="light" />
        <Text style={styles.emptyTitle}>재생 중인 채널이 없어요</Text>
        <Pressable onPress={close} style={styles.closeButton} accessibilityRole="button">
          <Text style={styles.closeText}>닫기</Text>
        </Pressable>
      </View>
    );
  }
  return (
    <LinearGradient colors={[`${colors.primary}66`, colors.bg, colors.bg]} style={styles.screen}>
      <StatusBar style="light" />
      <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom }}>
        <Detail item={item} />
      </View>
    </LinearGradient>
  );
}

function Detail({ item }: { item: YoutubeItem }) {
  const { width } = useWindowDimensions();
  const artWidth = width - 32;
  const { playing, line } = useYoutubeControls(item);
  const inAd = useYoutubeStore((s) => s.phase === 'ad');
  const favoriteId = youtubeFavoriteId(item);
  const isFavorite = usePrefs((s) => s.favorites.includes(favoriteId));
  const toggleFavorite = usePrefs((s) => s.toggleFavorite);
  const { data: list } = useYoutubeItems(true);
  useEffect(() => {
    if (list) useYoutubeStore.setState({ queue: list });
  }, [list]);

  return (
    <>
      <View style={styles.header}>
        <Pressable hitSlop={10} onPress={close} style={styles.headerButton} accessibilityRole="button" accessibilityLabel="상세 화면 닫기">
          <Ionicons name="chevron-down" size={20} color="#FFFFFF" />
        </Pressable>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {item.channel_title || 'YouTube'}
        </Text>
        <Pressable
          hitSlop={10}
          onPress={() => toggleFavorite(favoriteId)}
          style={styles.headerButton}
          accessibilityRole="button"
          accessibilityLabel={isFavorite ? '즐겨찾기 해제' : '즐겨찾기 추가'}
        >
          <MaterialIcons name={isFavorite ? 'star' : 'star-border'} size={22} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={[styles.art, { width: artWidth, height: (artWidth * 9) / 16 }]}>
        {item.thumbnail_url && (
          <Image source={item.thumbnail_url} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} cachePolicy="memory-disk" />
        )}
        <View style={styles.badge}>
          <Ionicons name="logo-youtube" size={12} color="#FFFFFF" />
          <Text style={styles.badgeText}>{item.kind === 'playlist' ? '재생목록' : '영상'}</Text>
        </View>
        <View style={styles.artEq}>
          <Equalizer active={playing} size={14} />
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.titleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title} numberOfLines={2}>
              {item.title}
            </Text>
            <Text style={styles.sub} numberOfLines={1}>
              {line}
            </Text>
          </View>
          {inAd && (
            <Pressable onPress={skipYoutubeAd} style={styles.skip} accessibilityRole="button">
              <Text style={styles.skipText}>광고 건너뛰기</Text>
            </Pressable>
          )}
        </View>

        <SeekBar />

        <View style={styles.controls}>
          <Pressable hitSlop={12} onPress={() => stepYoutube(-1)} accessibilityRole="button" accessibilityLabel="이전 영상">
            <Ionicons name="play-skip-back" size={26} color="#FFFFFF" />
          </Pressable>
          <Pressable onPress={toggleYoutube} style={styles.playButton} accessibilityRole="button" accessibilityLabel={playing ? '일시정지' : '재생'}>
            <Ionicons name={playing ? 'pause' : 'play'} size={30} color="#FFFFFF" />
          </Pressable>
          <Pressable hitSlop={12} onPress={() => stepYoutube(1)} accessibilityRole="button" accessibilityLabel="다음 영상">
            <Ionicons name="play-skip-forward" size={26} color="#FFFFFF" />
          </Pressable>
        </View>

        <Text style={styles.listTitle}>AI 음원 List</Text>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.list}>
          {(list ?? []).map((other) => {
            const current = other.id === item.id;
            return (
              <Pressable key={other.id} onPress={() => void openYoutube(other)} style={styles.row} accessibilityRole="button">
                <Image source={other.thumbnail_url} style={styles.rowThumb} contentFit="cover" cachePolicy="memory-disk" />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.rowTitle, current && styles.rowTitleOn]} numberOfLines={1}>
                    {other.title}
                  </Text>
                  <Text style={styles.rowSub} numberOfLines={1}>
                    {other.channel_title || 'YouTube'}
                  </Text>
                </View>
                {current && <Equalizer active={playing} size={12} />}
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, height: 56 },
  headerButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.12)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, textAlign: 'center', color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  art: { alignSelf: 'center', marginTop: 16, borderRadius: radius.box, overflow: 'hidden', backgroundColor: colors.surface },
  badge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
  artEq: { position: 'absolute', right: 12, bottom: 12 },
  body: { flex: 1, paddingHorizontal: 20, marginTop: 24 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { color: '#FFFFFF', fontSize: 20, lineHeight: 26, fontWeight: '700' },
  sub: { color: colors.textSecondary, fontSize: 13, marginTop: 4 },
  skip: { backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 8 },
  skipText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 44, marginTop: 10 },
  playButton: { width: 64, height: 64, borderRadius: 32, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  listTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '700', marginTop: 24, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  list: { paddingTop: 8, paddingBottom: 24 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rowThumb: { width: 64, height: 40, borderRadius: 8, backgroundColor: colors.surface },
  rowTitle: { color: '#FFFFFF', fontSize: 14, lineHeight: 18 },
  rowTitleOn: { color: colors.primary, fontWeight: '700' },
  rowSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  emptyTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  closeButton: { marginTop: 16, paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surface },
  closeText: { color: '#FFFFFF' },
});
