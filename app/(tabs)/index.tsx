import { useMemo, useRef, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useChannelsLive, useNowTick } from '../../src/api/client';
import { AdSlot } from '../../src/components/AdSlot';
import { useBottomBarSpace } from '../../src/components/BottomBar';
import { ChannelCard } from '../../src/components/ChannelCard';
import { LiveHero, LiveHeroCompact } from '../../src/components/LiveHero';
import { WaveMark } from '../../src/components/Logo';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { CATEGORIES, CHANNELS, getChannel, type Channel } from '../../src/data/channels';
import { usePlayerStore } from '../../src/store/player';
import { usePrefs } from '../../src/store/prefs';
import { colors, radius } from '../../src/theme';

/**
 * 분류에 맞는 채널을 즐겨찾기 먼저, 나머지는 원래 순서로.
 * 재생·선택에 따라 순서가 바뀌지 않게 재생 중인 채널도 목록에 그대로 둔다(카드에 테두리·ON AIR 로 표시).
 */
function orderChannels(favorites: string[], categoryId: string): Channel[] {
  const allowed = CATEGORIES.find((c) => c.id === categoryId)?.broadcasters ?? null;
  const rank = (c: Channel) => (favorites.includes(c.id) ? 0 : 1);
  return CHANNELS.filter((c) => !allowed || allowed.includes(c.broadcaster)).sort((a, b) => rank(a) - rank(b));
}

/** 광고를 넣는 간격: 채널 카드 이만큼마다 광고 1개 */
const AD_EVERY = 5;

type GridItem =
  | { kind: 'channel'; key: string; channel: Channel }
  | { kind: 'ad'; key: string; slot: number }
  | { kind: 'spacer'; key: string };

/** 채널 5개마다 광고 칸을 끼우고, 홀수면 마지막 칸이 한 줄을 다 차지하지 않게 빈 칸을 붙인다 */
function buildGrid(channels: Channel[]): GridItem[] {
  const items: GridItem[] = [];
  channels.forEach((channel, i) => {
    if (i > 0 && i % AD_EVERY === 0)
      items.push({ kind: 'ad', key: `ad-${i / AD_EVERY}`, slot: i / AD_EVERY });
    items.push({ kind: 'channel', key: channel.id, channel });
  });
  if (items.length % 2) items.push({ kind: 'spacer', key: 'spacer' });
  return items;
}

function CategoryChips({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.chipsScroll}
      contentContainerStyle={styles.chips}
    >
      {CATEGORIES.map((cat) => {
        const selected = cat.id === value;
        return (
          <Pressable
            key={cat.id}
            onPress={() => onChange(cat.id)}
            style={[styles.chip, selected && styles.chipSelected]}
          >
            <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{cat.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/**
 * LIVE 탭: 상단 플레이어 카드(방송 이미지 + 재생 바) + 분류 칩 + 방송 이미지 카드 그리드.
 * 카드가 화면 위로 스크롤되어 사라지면 작은 재생 바와 분류 칩이 상단에 고정된다.
 * 이 탭에서는 하단 미니 플레이어를 숨긴다(BottomBar).
 */
export default function LiveScreen() {
  const favorites = usePrefs((s) => s.favorites);
  const lastId = usePrefs((s) => s.recentChannels[0]);
  const currentId = usePlayerStore((s) => s.currentId);
  const [categoryId, setCategoryId] = useState('all');
  const live = useChannelsLive();
  const tick = useNowTick();
  const bottomSpace = useBottomBarSpace();

  // 큰 카드: 재생 중 채널 → 마지막에 들은 채널 → 첫 채널
  const hero = getChannel(currentId) ?? getChannel(lastId) ?? CHANNELS[0];
  const channels = useMemo(() => orderChannels(favorites, categoryId), [favorites, categoryId]);
  const grid = useMemo(() => buildGrid(channels), [channels]);

  const heroLive = live.get(hero.id);

  // 상단 카드의 아래 끝 위치. 스크롤이 여기를 넘으면 작은 고정 바를 보여 준다
  const heroBottom = useRef(0);
  const [collapsed, setCollapsed] = useState(false);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = heroBottom.current > 0 && e.nativeEvent.contentOffset.y > heroBottom.current;
    if (next !== collapsed) setCollapsed(next);
  };

  const header = (
    <View>
      <View onLayout={(e) => (heroBottom.current = e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
        <LiveHero channel={hero} live={heroLive} tick={tick} />
      </View>
      <CategoryChips value={categoryId} onChange={setCategoryId} />
    </View>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader
        title="지금 방송"
        left={<WaveMark size={20} />}
        actions={[
          {
            icon: 'help-circle-outline',
            onPress: () =>
              Alert.alert('메가헤르츠', '카드를 누르면 바로 재생돼요. 별을 누르면 즐겨찾기에 추가돼요.'),
          },
          {
            icon: 'search',
            onPress: () => Alert.alert('검색', '검색은 준비 중이에요.'),
          },
        ]}
      />
      <View style={styles.body}>
        <FlatList<GridItem>
          data={grid}
          onScroll={onScroll}
          scrollEventThrottle={32}
          keyExtractor={(item) => item.key}
          numColumns={2}
          ListHeaderComponent={header}
          columnWrapperStyle={styles.column}
          contentContainerStyle={[styles.list, { paddingBottom: bottomSpace }]}
          extraData={[live, tick]}
          renderItem={({ item }) =>
            item.kind === 'channel' ? (
              <ChannelCard channel={item.channel} now={live.get(item.channel.id)?.now ?? null} tick={tick} />
            ) : item.kind === 'ad' ? (
              <AdSlot slot={item.slot} />
            ) : (
              <View style={{ flex: 1 }} />
            )
          }
        />
        {collapsed && (
          <Animated.View
            entering={FadeIn.duration(150)}
            exiting={FadeOut.duration(120)}
            style={styles.sticky}
          >
            <LiveHeroCompact channel={hero} live={heroLive} tick={tick} />
            <View style={styles.stickyChips}>
              <CategoryChips value={categoryId} onChange={setCategoryId} />
            </View>
          </Animated.View>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
  list: { paddingHorizontal: 16, paddingTop: 4, gap: 16 },
  // 스크롤 후 상단 고정: 작은 재생 바 + 분류 칩 (목록이 비치지 않게 앱 배경색)
  sticky: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
    backgroundColor: colors.bg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  stickyChips: { marginTop: 10 },
  column: { gap: 12 },
  // 리스트 여백(16) 안에서 칩이 화면 끝까지 스크롤되도록 좌우로 넓힌다
  chipsScroll: { flexGrow: 0, marginHorizontal: -16 },
  chips: { paddingHorizontal: 16, paddingBottom: 2, gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
  },
  chipSelected: { backgroundColor: colors.primary },
  chipText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  chipTextSelected: { color: colors.text },
});
