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
import { useInliveLiveRefresh } from '../../src/api/musicLive';
import { useInstationSongs, useMusicStatus } from '../../src/api/musicNow';
import { useYoutubeItems } from '../../src/api/youtube';
import { useAdAreas } from '../../src/ads/adSettings';
import { AdSlot, refreshLiveAds } from '../../src/components/AdSlot';
import { consumeLiveTabEntry, useBottomBarSpace } from '../../src/components/BottomBar';
import { ChannelCard } from '../../src/components/ChannelCard';
import {
  GROUPS,
  liveTags,
  MUSIC_SUBCATEGORIES,
  musicRows,
  radioRows,
  aiRows,
  type Group,
  type MusicCategoryId,
  type Row,
} from '../../src/components/channelRows';
import { LiveHero, LiveHeroCompact } from '../../src/components/LiveHero';
import { BrandLogo } from '../../src/components/Logo';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { YoutubeCard } from '../../src/components/YoutubeCard';
import { isChannelActive, useActiveChannels } from '../../src/data/activeChannels';
import { CATEGORIES, getChannel } from '../../src/data/channels';
import { useHiddenInstationVersion, useLiveRooms } from '../../src/data/musicChannels';
import { usePlayerStore } from '../../src/store/player';
import { usePrefs } from '../../src/store/prefs';
import { colors, radius } from '../../src/theme';

function Chips<T extends string>({
  items,
  value,
  onChange,
  small = false,
}: {
  items: { id: T; label: string }[];
  value: T;
  onChange: (id: T) => void;
  small?: boolean;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll} contentContainerStyle={styles.chips}>
      {items.map((it) => {
        const selected = it.id === value;
        return (
          <Pressable
            key={it.id}
            onPress={() => onChange(it.id)}
            style={[styles.chip, small && styles.chipSmall, selected && (small ? styles.chipSmallSelected : styles.chipSelected)]}
          >
            <Text style={[styles.chipText, small && styles.chipTextSmall, selected && styles.chipTextSelected]}>{it.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

/** 대카테고리: 라디오 | 뮤직 (밑줄 탭 모양 — 아래 분류 칩과 구분되게) */
function GroupTabs({ value, onChange }: { value: Group; onChange: (g: Group) => void }) {
  return (
    <View style={styles.groups}>
      {GROUPS.map((g) => {
        const selected = g.id === value;
        return (
          <Pressable key={g.id} onPress={() => onChange(g.id)} style={[styles.group, selected && styles.groupSelected]}>
            <Text style={[styles.groupText, selected && styles.groupTextSelected]}>{g.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const EMPTY_YOUTUBE: never[] = [];

/** 탭바 위 작은 재생 바(LiveHeroCompact 높이 약 52 + 간격)만큼 목록 아래를 더 띄운다 */
const MINI_SPACE = 64;

/** 뒤로 버튼을 두 번 눌러 종료할 때 두 번째 누름까지 허용하는 시간 */
const EXIT_BACK_MS = 2000;

/**
 * LIVE 탭: 상단 플레이어 카드(지금 듣는 채널 — 라디오·뮤직 모두) + 대카테고리(라디오 | 뮤직) + 분류 칩 + 카드 목록.
 * - 라디오: 방송사 분류 칩, 방송 이미지 카드(편성 정보는 GET /channels)
 * - 뮤직: 인라이브 인스테이션(24시간, src/data/musicChannels.ts) + 인라이브 회원 라이브 방송(MHz-BE /music/inlive/live)
 * 카드가 화면 위로 스크롤되어 사라지면 대카테고리·분류 칩은 상단에 고정되고, 작은 재생 바는 탭바 바로 위에 뜬다.
 * 목록은 줄(Row) 단위(src/components/channelRows.ts) — 뮤직의 구역 제목이 한 줄을 다 쓰게.
 */
export default function LiveScreen() {
  const lastId = usePrefs((s) => s.recentChannels[0]);
  const currentId = usePlayerStore((s) => s.currentId);
  // 처음엔 지금 듣는 채널 쪽(뮤직 채널을 듣다가 앱을 열면 뮤직)
  const [group, setGroup] = useState<Group>(() => (currentId?.startsWith('inlive-') ? 'music' : 'radio'));
  const [categoryId, setCategoryId] = useState('all');
  const [musicCategoryId, setMusicCategoryId] = useState<MusicCategoryId>('all');
  const [liveTag, setLiveTag] = useState<string | null>(null);
  const live = useChannelsLive();
  const tick = useNowTick();
  const bottomSpace = useBottomBarSpace();

  // 뮤직·AI음원모음 데이터는 그 대카테고리를 보고 있을 때만 받는다
  const isMusic = group === 'music';
  const isAi = group === 'ai';
  const liveRooms = useLiveRooms();
  const { state: liveState, reload: reloadLive } = useInliveLiveRefresh(isMusic);
  const songs = useInstationSongs(isMusic);
  const hiddenInstation = useHiddenInstationVersion(); // 어드민에서 끈 인스테이션이 바뀌면 다시 그린다
  const youtube = useYoutubeItems(isAi);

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
  // 큰 카드: 재생 중 채널(라디오·뮤직) → 마지막에 들은 채널 → 첫 라디오 채널
  const hero = getChannel(currentId) ?? (lastId && isChannelActive(lastId) ? getChannel(lastId) : undefined) ?? all[0];
  const heroLive = live.get(hero.id);
  // 뮤직 채널이면 지금 곡(인스테이션) 또는 방 제목(라이브)을 큰 카드에
  const heroMusic = useMusicStatus(hero);
  const heroLine = hero.broadcaster === 'inlive' ? (heroMusic?.song ?? hero.subtitle ?? null) : null;

  const showAllLive = useCallback(() => {
    setMusicCategoryId('live');
    setLiveTag(null);
  }, []);
  const adAreas = useAdAreas(); // 어드민에서 LIVE 네이티브 광고를 끄면 광고 칸이 빠진다
  const youtubeItems = youtube.data ?? EMPTY_YOUTUBE;
  const reloadYoutube = youtube.reload;
  const rows = useMemo(
    () =>
      isAi
        ? aiRows({ youtube: youtubeItems, loading: youtube.loading, error: youtube.error, reload: reloadYoutube })
        : isMusic
        ? musicRows({
            categoryId: musicCategoryId,
            liveTag,
            live: liveRooms,
            liveState,
            reloadLive,
            showAllLive,
            songs,
            showAds: adAreas.liveNative,
          })
        : radioRows({ channels: all, categoryId, live, showAds: adAreas.liveNative }),
    // reloadYoutube 는 매번 새 함수라 넣지 않는다(목록이 계속 다시 만들어지지 않게)
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [isAi, isMusic, musicCategoryId, liveTag, liveRooms, liveState, reloadLive, showAllLive, songs, hiddenInstation, all, categoryId, live, youtubeItems, youtube.loading, youtube.error, adAreas.liveNative],
  );
  const tags = useMemo(() => liveTags(liveRooms), [liveRooms]);

  // 상단 카드의 아래 끝 위치. 스크롤이 여기를 넘으면 작은 고정 바를 보여 준다
  const heroBottom = useRef(0);
  const [collapsed, setCollapsed] = useState(false);
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const next = heroBottom.current > 0 && e.nativeEvent.contentOffset.y > heroBottom.current;
    if (next !== collapsed) setCollapsed(next);
  };

  // 대카테고리 + 분류 칩 (목록 위·스크롤 후 상단 고정 바가 같이 쓴다)
  const filters = useMemo(
    () => (
      <View style={styles.filters}>
        <GroupTabs value={group} onChange={setGroup} />
        {isMusic ? (
          <>
            <Chips
              items={MUSIC_SUBCATEGORIES}
              value={musicCategoryId}
              onChange={(id) => {
                setMusicCategoryId(id);
                setLiveTag(null);
              }}
            />
            {musicCategoryId === 'live' && tags.length > 1 && (
              <Chips
                small
                items={[{ id: '', label: '전체' }, ...tags.map((t) => ({ id: t, label: t }))]}
                value={liveTag ?? ''}
                onChange={(id) => setLiveTag(id || null)}
              />
            )}
          </>
        ) : isAi ? null : (
          <Chips items={CATEGORIES} value={categoryId} onChange={setCategoryId} />
        )}
      </View>
    ),
    [group, isMusic, isAi, musicCategoryId, tags, liveTag, categoryId],
  );

  // 아래 값들은 바뀔 때만 새로 만든다. 매번 새로 만들면 목록이 카드 전체를 다시 그려서 터치가 늦어진다
  const header = useMemo(
    () => (
      <View>
        <View onLayout={(e) => (heroBottom.current = e.nativeEvent.layout.y + e.nativeEvent.layout.height)}>
          <LiveHero channel={hero} live={heroLive} tick={tick} musicLine={heroLine} />
        </View>
        {filters}
      </View>
    ),
    [hero, heroLive, tick, heroLine, filters],
  );
  const renderItem = useCallback(
    ({ item }: { item: Row }) => {
      switch (item.kind) {
        case 'cells':
          return (
            <View style={styles.row}>
              {item.cells.map((cell) =>
                cell.kind === 'channel' ? (
                  <ChannelCard key={cell.key} channel={cell.channel} now={cell.now ?? null} tick={tick} subtitle={cell.subtitle} />
                ) : cell.kind === 'youtube' ? (
                  <YoutubeCard key={cell.key} item={cell.item} />
                ) : (
                  <AdSlot key={cell.key} slot={cell.slot} />
                ),
              )}
              {item.cells.length === 1 && <View style={{ flex: 1 }} />}
            </View>
          );
        case 'section':
          return (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>{item.title}</Text>
              {item.note ? <Text style={styles.sectionNote}>{item.note}</Text> : null}
              <View style={{ flex: 1 }} />
              {item.action && (
                <Pressable hitSlop={10} onPress={item.action.onPress}>
                  <Text style={styles.sectionAction}>{item.action.label} ›</Text>
                </Pressable>
              )}
            </View>
          );
        case 'empty':
          return (
            <View style={styles.empty}>
              <Text style={styles.emptyText}>{item.text}</Text>
              {item.onRetry && (
                <Pressable onPress={item.onRetry} style={styles.retry}>
                  <Text style={styles.retryText}>다시 시도</Text>
                </Pressable>
              )}
            </View>
          );
      }
    },
    [tick],
  );

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader
        title=""
        left={<BrandLogo height={22} />}
        actions={[{ icon: 'search', onPress: () => router.push('/search') }]}
      />
      <View style={styles.body}>
        <FlatList<Row>
          data={rows}
          onScroll={onScroll}
          scrollEventThrottle={32}
          keyExtractor={(item) => item.key}
          ListHeaderComponent={header}
          ListFooterComponent={
            isMusic ? <Text style={styles.credit}>음악 제공: 인라이브</Text> : isAi ? <Text style={styles.credit}>YouTube 공식 플레이어로 재생</Text> : undefined
          }
          // 스크롤하면 탭바 위에 작은 재생 바가 뜨므로 그만큼 더 띄운다
          contentContainerStyle={[styles.list, { paddingBottom: bottomSpace + MINI_SPACE }]}
          renderItem={renderItem}
          initialNumToRender={8}
          // Android FlatList 기본값(true)은 화면 밖 칸을 뷰 트리에서 떼어 둔다. 그 사이에 AdMob 네이티브 광고가 연결을
          // 시도하면 라이브러리가 '부모 없음'으로 건너뛰고 다시 안 해서, 화면 아래 광고 칸이 이미지·클릭 없이 제목만 보였다
          removeClippedSubviews={false}
        />
        {collapsed && (
          <>
            {/* 위: 대카테고리·분류 칩 고정 */}
            <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(120)} style={styles.sticky}>
              {filters}
            </Animated.View>
            {/* 아래: 탭바 바로 위에 작은 재생 바 (엄지가 닿는 자리, 음악 앱처럼) */}
            <Animated.View
              entering={FadeIn.duration(150)}
              exiting={FadeOut.duration(120)}
              style={[styles.mini, { bottom: bottomSpace - 8 }]}
            >
              <LiveHeroCompact channel={hero} live={heroLive} tick={tick} subtitle={heroLine} />
            </Animated.View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
  list: { paddingHorizontal: 16, paddingTop: 4, gap: 16 },
  row: { flexDirection: 'row', gap: 12 },
  // 스크롤 후 상단 고정: 대카테고리·분류 칩 (목록이 비치지 않게 앱 배경색)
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
  mini: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: radius.box,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    // 아래 카드와 구분되게 그림자
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  filters: { gap: 10 },
  groups: { flexDirection: 'row', gap: 20, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, marginTop: 8 },
  group: { paddingVertical: 8, borderBottomWidth: 2, borderBottomColor: 'transparent', marginBottom: -StyleSheet.hairlineWidth },
  groupSelected: { borderBottomColor: colors.text },
  groupText: { color: colors.textSecondary, fontSize: 17, fontWeight: '700' },
  groupTextSelected: { color: colors.text },
  // 리스트 여백(16) 안에서 칩이 화면 끝까지 스크롤되도록 좌우로 넓힌다
  chipsScroll: { flexGrow: 0, marginHorizontal: -16 },
  chips: { paddingHorizontal: 16, paddingBottom: 2, gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface },
  chipSelected: { backgroundColor: colors.primary },
  chipSmall: { paddingHorizontal: 11, paddingVertical: 5, backgroundColor: 'transparent', borderWidth: 1, borderColor: colors.border },
  chipSmallSelected: { borderColor: colors.primary },
  chipText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  chipTextSmall: { fontSize: 12 },
  chipTextSelected: { color: colors.text },
  section: { flexDirection: 'row', alignItems: 'baseline', gap: 8, marginTop: 4 },
  sectionTitle: { color: colors.text, fontSize: 16, fontWeight: '700' },
  sectionNote: { color: colors.textSecondary, fontSize: 12 },
  sectionAction: { color: colors.primary, fontSize: 13, fontWeight: '600' },
  empty: { alignItems: 'center', paddingVertical: 24, gap: 10 },
  emptyText: { color: colors.textSecondary, fontSize: 13 },
  retry: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface },
  retryText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  credit: { color: colors.textSecondary, fontSize: 11, textAlign: 'center', marginTop: 8 },
});
