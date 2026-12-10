import { Ionicons } from '@expo/vector-icons';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '../src/components/BackHeader';
import { ChannelArt } from '../src/components/ChannelArt';
import { useActiveChannels } from '../src/data/activeChannels';
import { frequencyLabel, getChannel } from '../src/data/channels';
import { playChannelById } from '../src/player/controller';
import { usePlayerStore } from '../src/store/player';
import { usePrefs } from '../src/store/prefs';
import { colors } from '../src/theme';

export default function FavoritesScreen() {
  const favorites = usePrefs((s) => s.favorites);
  const toggleFavorite = usePrefs((s) => s.toggleFavorite);
  const currentId = usePlayerStore((s) => s.currentId);
  const all = useActiveChannels(); // 어드민에서 끈 채널은 빠진다
  const channels = favorites
    // 라디오는 켜진 채널만, 뮤직은 인스테이션 + 지금 방송 중인 라이브(뮤직 탭을 열면 목록을 받는다)
    .map((id) => all.find((c) => c.id === id) ?? (id.startsWith('inlive-') ? getChannel(id) : undefined))
    .filter((c): c is (typeof all)[number] => Boolean(c));

  return (
    <SafeAreaView style={styles.screen}>
      <BackHeader title="즐겨찾기" />

      <FlatList
        data={channels}
        keyExtractor={(c) => c.id}
        ListEmptyComponent={
          <Text style={styles.empty}>LIVE·뮤직 화면에서 별을 눌러 즐겨찾기를 추가해 보세요.</Text>
        }
        renderItem={({ item }) => {
          const current = item.id === currentId;
          return (
            <Pressable onPress={() => playChannelById(item.id, { fromUser: true })} style={styles.row}>
              <ChannelArt channel={item} compact style={[styles.logo, current && styles.logoCurrent]} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, current && { color: colors.primary }]}>{item.name}</Text>
                <View style={styles.subRow}>
                  <View style={styles.dot} />
                  <Text style={styles.sub}>{frequencyLabel(item)} 라이브</Text>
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

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 10, gap: 12 },
  logo: { width: 48, height: 48, borderRadius: 24, borderWidth: 2, borderColor: 'transparent' },
  logoCurrent: { borderColor: colors.primary },
  name: { color: colors.text, fontSize: 17, fontWeight: '600' },
  subRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: colors.live, marginRight: 5 },
  sub: { color: colors.textSecondary, fontSize: 12 },
  empty: { color: colors.textSecondary, textAlign: 'center', marginTop: 64, paddingHorizontal: 32 },
});
