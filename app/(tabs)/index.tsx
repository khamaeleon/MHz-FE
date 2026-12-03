import { useCallback, useMemo, useRef, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import {
  BackHandler,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  ToastAndroid,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useChannelsLive, useNowTick } from '../../src/api/client';
import { AdSlot, refreshLiveAds } from '../../src/components/AdSlot';
import { consumeLiveTabEntry, useBottomBarSpace } from '../../src/components/BottomBar';
import { ChannelCard } from '../../src/components/ChannelCard';
import { LiveHero, LiveHeroCompact } from '../../src/components/LiveHero';
import { BrandLogo } from '../../src/components/Logo';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { isChannelActive, useActiveChannels } from '../../src/data/activeChannels';
import { CATEGORIES, getChannel, type Channel } from '../../src/data/channels';
import { usePlayerStore } from '../../src/store/player';
import { usePrefs } from '../../src/store/prefs';
import { colors, radius } from '../../src/theme';

/**
 * 분류에 맞는 채널을 즐겨찾기 먼저, 나머지는 원래 순서로.
 * 재생·선택에 따라 순서가 바뀌지 않게 재생 중인 채널도 목록에 그대로 둔다(카드에 테두리·ON AIR 로 표시).
 */
function orderChannels(all: Channel[], favorites: string[], categoryId: string): Channel[] {
  const allowed = CATEGORIES.find((c) => c.id === categoryId)?.broadcasters ?? null;
  const rank = (c: Channel) => (favorites.includes(c.id) ? 0 : 1);
  return all.filter((c) => !allowed || allowed.includes(c.broadcaster)).sort((a, b) => rank(a) - rank(b));
}

/**
 * 광고 위치. '전체'는 채널 8개마다 1개씩 최대 3개(30채널 기준 8·16·24번째 뒤),
 * 다른 분류는 목록 가운데쯤(최대 8번째 뒤)에 1개만.
 */
const AD_EVERY = 8;
const AD_MAX = 3;

function adPositions(count: number, categoryId: string): number[] {
  if (count === 0) return [];
  if (categoryId !== 'all') return [Math.min(AD_EVERY, Math.ceil(count / 2))];
  const at: number[] = [];
  for (let i = AD_EVERY; i < count && at.length < AD_MAX; i += AD_EVERY) at.push(i);
  return at;
}

type GridItem =
  | { kind: 'channel'; key: string; channel: Channel }
  | { kind: 'ad'; key: string; slot: number }
  | { kind: 'spacer'; key: string };

/** 정해진 위치(채널 n개 뒤)에 광고 칸을 끼우고, 홀수면 마지막 칸이 한 줄을 다 차지하지 않게 빈 칸을 붙인다 */
function buildGrid(channels: Channel[], categoryId: string): GridItem[] {
  const items: GridItem[] = [];
  const ads = adPositions(channels.length, categoryId);
  channels.forEach((channel, i) => {
    items.push({ kind: 'channel', key: channel.id, channel });
    const n = ads.indexOf(i + 1);
    // 칸 번호(slot)는 1부터. 받아 둔 광고를 칸 번호로 다시 쓰므로 분류를 바꿔도 1번 칸 광고는 그대로다
    if (n >= 0) items.push({ kind: 'ad', key: `ad-${n + 1}`, slot: n + 1 });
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
/** 뒤로 버튼을 두 번 눌러 종료할 때 두 번째 누름까지 허용하는 시간 */
const EXIT_BACK_MS = 2000;

export default function LiveScreen() {
  const favorites = usePrefs((s) => s.favorites);
  const lastId = usePrefs((s) => s.recentChannels[0]);
  const currentId = usePlayerStore((s) => s.currentId);
  const [categoryId, setCategoryId] = useState('all');
  const live = useChannelsLive();
  const tick = useNowTick();
  const bottomSpace = useBottomBarSpace();

  // 하단 탭바로 다른 탭에서 LIVE 로 옮겨 왔을 때만 광고를 새로 받는다(플레이어·검색에서 돌아올 때는 그대로).
  // 처음 들어올 때는 칸이 알아서 받는다. 실제 요청은 화면 전환이 끝난 뒤 칸마다 나눠서 한다(refreshNativeAds)
  useFocusEffect(
    useCallback(() => {
      if (consumeLiveTabEntry()) refreshLiveAds();
    }, []),
  );

  // Android: LIVE(첫 화면)에서 뒤로 버튼 → 아래에 안내, 2초 안에 한 번 더 누르면 앱 종료.
  // 종료는 BackHandler.exitApp() → MainActivity.invokeDefaultOnBackPressed 가 finish → onDestroy 가 재생·알림·프로세스 정리
  // (plugins/withCloseAppOnTaskRemoved.js)
  const lastBack = useRef(0);
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS !== 'android') return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        const now = Date.now();
        if (now - lastBack.current < EXIT_BACK_MS) {
          BackHandler.exitApp();
        } else {
          lastBack.current = now;
          ToastAndroid.show("'뒤로' 버튼을 한 번 더 누르면 종료됩니다.", ToastAndroid.SHORT);
        }
        return true;
      });
      return () => sub.remove();
    }, []),
  );

  const all = useActiveChannels(); // 어드민에서 끈 채널은 빠진다
  // 큰 카드: 재생 중 채널 → 마지막에 들은 채널 → 첫 채널
  const hero = getChannel(currentId) ?? (lastId && isChannelActive(lastId) ? getChannel(lastId) : undefined) ?? all[0];
  const channels = useMemo(() => orderChannels(all, favorites, categoryId), [all, favorites, categoryId]);
  const grid = useMemo(() => buildGrid(channels, categoryId), [channels, categoryId]);

  const heroLive = live.get(hero.id);

  // 상단 카드의 아래 끝 위치. 스크롤이 여기를 넘으면 작은 고정 바를 보여 준다
  const heroBottom = useRef(0);
  const [collapsed, setCollapsed] = useState(false);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = heroBottom.current > 0 && e.nativeEvent.contentOffset.y > heroBottom.current;
    if (next !== collapsed) setCollapsed(next);
  };

  // 아래 값들은 바뀔 때만 새로 만든다. 매번 새로 만들면 목록이 카드 전체를 다시 그려서 터치가 늦어진다
  const header = useMemo(
    () => (
      <View>
        <View onLayout={(e) => (heroBottom.current = e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
          <LiveHero channel={hero} live={heroLive} tick={tick} />
        </View>
        <CategoryChips value={categoryId} onChange={setCategoryId} />
      </View>
    ),
    [hero, heroLive, tick, categoryId],
  );
  const extraData = useMemo(() => ({ live, tick }), [live, tick]);
  const renderItem = useCallback(
    ({ item }: { item: GridItem }) =>
      item.kind === 'channel' ? (
        <ChannelCard channel={item.channel} now={live.get(item.channel.id)?.now ?? null} tick={tick} />
      ) : item.kind === 'ad' ? (
        <AdSlot slot={item.slot} />
      ) : (
        <View style={{ flex: 1 }} />
      ),
    [live, tick],
  );

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader
        title=""
        left={<BrandLogo height={22} />}
        actions={[{ icon: 'search', onPress: () => router.push('/search') }]}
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
          extraData={extraData}
          renderItem={renderItem}
          // Android FlatList 기본값(true)은 화면 밖 칸을 뷰 트리에서 떼어 둔다. 그 사이에 AdMob 네이티브 광고가 연결을
          // 시도하면 라이브러리가 '부모 없음'으로 건너뛰고 다시 안 해서, 화면 아래 광고 칸이 이미지·클릭 없이 제목만 보였다
          removeClippedSubviews={false}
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
