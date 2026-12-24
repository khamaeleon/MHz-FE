import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useYoutubeItems, type YoutubeItem } from '../src/api/youtube';
import { BackHeader } from '../src/components/BackHeader';
import { ChannelArt } from '../src/components/ChannelArt';
import { useActiveChannels } from '../src/data/activeChannels';
import { getChannel, liveLabel, type Channel } from '../src/data/channels';
import { isLiveChannelId, isPodcastChannelId, usePodcasts } from '../src/data/musicChannels';
import { findYoutubeFavorite, isYoutubeFavorite } from '../src/data/youtubeFavorites';
import { playChannelById } from '../src/player/controller';
import { openYoutube } from '../src/player/youtubeSession';
import { usePlayerStore } from '../src/store/player';
import { usePrefs } from '../src/store/prefs';
import { useYoutubeStore } from '../src/store/youtube';
import { themedStyles, useColors } from '../src/useTheme';

type Entry = { id: string; name: string; sub: string } & ({ channel: Channel } | { youtube: YoutubeItem });

export default function FavoritesScreen() {
  const colors = useColors();
  const styles = useStyles();
  const favorites = usePrefs((s) => s.favorites);
  const toggleFavorite = usePrefs((s) => s.toggleFavorite);
  const currentId = usePlayerStore((s) => s.currentId);
  const youtubePlaying = useYoutubeStore((s) => s.item);
  const youtube = useYoutubeItems(favorites.some(isYoutubeFavorite));
  const all = useActiveChannels(); // 어드민에서 끈 채널은 빠진다
  const podcasts = usePodcasts();
  const entries = favorites.flatMap<Entry>((id) => {
    if (isYoutubeFavorite(id)) {
      const item = findYoutubeFavorite(id, youtube.data ?? []);
      return item ? [{ id, name: item.title, sub: item.channel_title || 'YouTube', youtube: item }] : [];
    }
    // 라디오·팟캐스트(뮤직 포함)는 켜진 채널만, 라이브는 지금 방송 중인 라이브(뮤직 탭을 열면 목록을 받는다)
    const channel = isPodcastChannelId(id)
      ? podcasts.find((p) => p.channel.id === id)?.channel
      : isLiveChannelId(id)
        ? getChannel(id)
        : all.find((c) => c.id === id);
    return channel ? [{ id, name: channel.name, sub: liveLabel(channel), channel }] : [];
  });
  // 유튜브 플레이어는 LIVE 화면에 있어서 그리로 옮겨 재생한다
  const play = (entry: Entry) => {
    if ('channel' in entry) return void playChannelById(entry.id, { fromUser: true });
    void openYoutube(entry.youtube);
    router.dismissTo('/');
  };
  const emptyText = !favorites.length
    ? 'LIVE 화면에서 채널의 별을 눌러 즐겨찾기를 추가해 보세요.'
    : youtube.loading
      ? '불러오는 중이에요'
      : youtube.error
        ? '목록을 불러오지 못했어요'
        : '즐겨찾기한 채널이 지금은 방송하지 않아요';

  return (
    <SafeAreaView style={styles.screen}>
      <BackHeader title="즐겨찾기" />

      <FlatList
        data={entries}
        keyExtractor={(e) => e.id}
        ListEmptyComponent={
          <Text style={styles.empty}>{emptyText}</Text>
        }
        renderItem={({ item }) => {
          const current = 'youtube' in item ? item.youtube.id === youtubePlaying?.id : !youtubePlaying && item.id === currentId;
          return (
            <Pressable onPress={() => play(item)} style={styles.row}>
              {'youtube' in item ? (
                <Image source={item.youtube.thumbnail_url} contentFit="cover" cachePolicy="memory-disk" style={[styles.logo, current && styles.logoCurrent]} />
              ) : (
                <ChannelArt channel={item.channel} compact style={[styles.logo, current && styles.logoCurrent]} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, current && { color: colors.primary }]} numberOfLines={1}>{item.name}</Text>
                <View style={styles.subRow}>
                  {'youtube' in item ? <Ionicons name="logo-youtube" size={12} color={colors.live} style={{ marginRight: 5 }} /> : <View style={styles.dot} />}
                  <Text style={styles.sub} numberOfLines={1}>{item.sub}</Text>
                </View>
              </View>
              <Pressable hitSlop={10} onPress={() => toggleFavorite(item.id)}>
                <Ionicons name="star" size={18} color={colors.primary} />
              </Pressable>
            </Pressable>
          );
        }}
      />
    </SafeAreaView>
  );
}

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  logoCurrent: { borderColor: colors.primary },
  name: { color: colors.text, fontSize: 17, fontWeight: '600' },
  subRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.live, marginRight: 5 },
  sub: { color: colors.textSecondary, fontSize: 12 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 64, paddingHorizontal: 32 },
}));
