import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  getSchedule,
  isApiConfigured,
  isOnAir,
  kstDate,
  kstTime,
  useApi,
  type ScheduleSlot,
} from '../../src/api/client';
import { useAdAreas } from '../../src/ads/adSettings';
import { AD_BANNER_HEIGHT, AdBanner } from '../../src/components/AdSlot';
import { useBottomBarSpace } from '../../src/components/BottomBar';
import { ChannelArt } from '../../src/components/ChannelArt';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { useActiveChannels } from '../../src/data/activeChannels';
import { CHANNELS, getChannel, hasProgramData } from '../../src/data/channels';
import { playChannelById } from '../../src/player/controller';
import { usePlayerStore } from '../../src/store/player';
import { colors, radius } from '../../src/theme';

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
/** 어제 ~ 5일 뒤 (서버는 오늘부터 7일치를 수집한다) */
const DAY_OFFSETS = [-1, 0, 1, 2, 3, 4, 5];
const TODAY_INDEX = 1;
const ROW_HEIGHT = 72;

type Row = { kind: 'slot'; key: string; slot: ScheduleSlot } | { kind: 'ad'; key: string; index: number };

/** 편성 목록 중간중간에 광고 2개 (1/3·2/3 지점). 편성이 짧으면 가운데 1개, 3개 미만이면 넣지 않는다.
 *  showAds 가 false 면(어드민에서 편성 배너를 끔) 배너 자리 없이 편성만 */
function withAds(slots: ScheduleSlot[], showAds: boolean): Row[] {
  const n = slots.length;
  const at = !showAds ? [] : n >= 6 ? [Math.floor(n / 3), Math.floor((2 * n) / 3)] : n >= 3 ? [Math.floor(n / 2)] : [];
  const rows: Row[] = [];
  slots.forEach((slot, i) => {
    const ad = at.indexOf(i);
    if (ad >= 0) rows.push({ kind: 'ad', key: `ad-${ad}`, index: ad });
    rows.push({ kind: 'slot', key: String(slot.id), slot });
  });
  return rows;
}

const rowHeight = (row: Row) => (row.kind === 'ad' ? AD_BANNER_HEIGHT : ROW_HEIGHT);

function dayInfo(date: string) {
  const [y, m, d] = date.split('-').map(Number);
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return { year: y, month: m, day: d, weekday };
}

/** 편성 탭: 채널·날짜별 하루 편성표 (GET /schedule) */
export default function ScheduleScreen() {
  const bottomSpace = useBottomBarSpace();
  const currentId = usePlayerStore((s) => s.currentId);
  const channels = useActiveChannels(); // 어드민에서 끈 채널은 빠진다
  const [channelId, setChannelId] = useState(currentId ?? CHANNELS[0].id);
  const channel = getChannel(channelId) ?? CHANNELS[0];
  const dates = useMemo(() => DAY_OFFSETS.map((n) => kstDate(n)), []);
  const [dayIndex, setDayIndex] = useState(TODAY_INDEX);
  const date = dates[dayIndex];
  const isToday = dayIndex === TODAY_INDEX;
  const head = dayInfo(date);

  const supported = isApiConfigured && hasProgramData(channel);
  const { data, error, loading, reload } = useApi<ScheduleSlot[]>(
    supported ? `schedule:${channel.id}:${date}` : null,
    () => getSchedule(channel.id, date),
    { ttlMs: 10 * 60_000 },
  );
  const slots = data ?? [];
  const showAds = useAdAreas().scheduleBanner;
  const rows = useMemo(() => withAds(data ?? [], showAds), [data, showAds]);
  // 광고 줄은 높이가 달라서 각 줄의 위치를 미리 계산해 둔다 (getItemLayout·자동 스크롤용)
  const offsets = useMemo(() => {
    let y = 0;
    return rows.map((row) => {
      const at = y;
      y += rowHeight(row);
      return at;
    });
  }, [rows]);

  // 오늘이면 지금 방송 중인 프로그램이 보이게 스크롤
  const listRef = useRef<FlatList<Row>>(null);
  const onAirIndex = isToday ? rows.findIndex((r) => r.kind === 'slot' && isOnAir(r.slot)) : -1;
  // 스크롤은 다음 프레임에 하므로, 그사이 채널·날짜가 바뀌어 목록이 짧아졌을 수 있다 → 실행 직전에 최신 목록으로 다시 확인
  const rowsRef = useRef(rows);
  rowsRef.current = rows;
  useEffect(() => {
    if (onAirIndex <= 0) return;
    const target = rows;
    const frame = requestAnimationFrame(() => {
      if (rowsRef.current !== target || onAirIndex >= target.length) return;
      listRef.current?.scrollToIndex({ index: onAirIndex, viewPosition: 0.2, animated: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [onAirIndex, rows]);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader title={`${head.year}년 ${head.month}월`} />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.channelsScroll}
        contentContainerStyle={styles.channels}
      >
        {channels.map((c) => {
          const selected = c.id === channelId;
          return (
            <Pressable key={c.id} onPress={() => setChannelId(c.id)} style={[styles.logo, selected && styles.logoSelected]}>
              <ChannelArt channel={c} tile style={styles.logoArt} />
            </Pressable>
          );
        })}
      </ScrollView>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.daysScroll}
        contentContainerStyle={styles.days}
      >
        {dates.map((d, i) => {
          const selected = i === dayIndex;
          const info = dayInfo(d);
          const sunday = info.weekday === 0;
          return (
            <Pressable key={d} onPress={() => setDayIndex(i)} style={[styles.day, selected && styles.daySelected]}>
              <Text style={[styles.weekday, sunday && !selected && { color: colors.live }, selected && styles.white]}>
                {i === TODAY_INDEX ? '오늘' : WEEKDAYS[info.weekday]}
              </Text>
              <Text style={[styles.date, selected && styles.white]}>{info.day}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={styles.channelName}>{channel.name}</Text>

      {!isApiConfigured ? (
        <Empty icon="cloud-offline-outline" title="편성 서버 연결을 준비하고 있어요" body="서버가 연결되면 시간대별 프로그램이 여기에 표시돼요." />
      ) : !hasProgramData(channel) ? (
        <Empty icon="calendar-outline" title="이 채널은 편성표를 아직 제공하지 않아요" body="KBS·MBC·SBS 채널부터 제공하고 있어요." />
      ) : loading && slots.length === 0 ? (
        <View style={styles.empty}>
          <ActivityIndicator color={colors.textSecondary} />
        </View>
      ) : error && slots.length === 0 ? (
        <Empty icon="alert-circle-outline" title="편성표를 불러오지 못했어요" body={error} onRetry={reload} />
      ) : slots.length === 0 ? (
        <Empty icon="calendar-outline" title="이 날짜의 편성표가 없어요" body="편성표는 오늘부터 일주일치를 제공해요." />
      ) : (
        <FlatList<Row>
          ref={listRef}
          data={rows}
          keyExtractor={(r) => r.key}
          getItemLayout={(_, index) => ({ length: rowHeight(rows[index]), offset: offsets[index], index })}
          onScrollToIndexFailed={() => undefined}
          contentContainerStyle={{ paddingBottom: bottomSpace }}
          renderItem={({ item }) =>
            item.kind === 'ad' ? (
              <AdBanner slot={item.index} />
            ) : (
              <SlotRow
                slot={item.slot}
                onAir={isToday && isOnAir(item.slot)}
                onPlay={() => playChannelById(channel.id, { fromUser: true })}
              />
            )
          }
        />
      )}
    </SafeAreaView>
  );
}

function SlotRow({ slot, onAir, onPlay }: { slot: ScheduleSlot; onAir: boolean; onPlay: () => void }) {
  const past = Date.parse(slot.ends_at) <= Date.now();
  return (
    <Pressable onPress={onAir ? onPlay : undefined} style={[styles.row, onAir && styles.rowOnAir]}>
      <Text style={[styles.time, past && styles.dim, onAir && styles.timeOnAir]}>{kstTime(slot.starts_at)}</Text>
      {slot.thumbnail_url ? (
        <Image source={slot.thumbnail_url} style={styles.thumb} contentFit="cover" transition={150} />
      ) : (
        <View style={[styles.thumb, styles.thumbEmpty]}>
          <Ionicons name="radio-outline" size={18} color={colors.textSecondary} />
        </View>
      )}
      <View style={styles.rowBody}>
        <Text style={[styles.rowTitle, past && styles.dim]} numberOfLines={1}>
          {slot.title}
        </Text>
        <Text style={styles.rowSub} numberOfLines={1}>
          {kstTime(slot.starts_at)} ~ {kstTime(slot.ends_at)}
        </Text>
      </View>
      {onAir && (
        <View style={styles.onAir}>
          <Ionicons name="play" size={10} color="#FFFFFF" />
          <Text style={styles.onAirText}>ON AIR</Text>
        </View>
      )}
    </Pressable>
  );
}

function Empty({
  icon,
  title,
  body,
  onRetry,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body: string;
  onRetry?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <Ionicons name={icon} size={28} color={colors.textSecondary} />
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {onRetry && (
        <Pressable onPress={onRetry} style={styles.retry}>
          <Text style={styles.retryText}>다시 시도</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  // 가로 ScrollView 는 기본으로 세로 공간을 다 차지해서 아래 요소를 밀어내므로 늘어나지 않게 고정
  channelsScroll: { flexGrow: 0, flexShrink: 0 },
  channels: { paddingHorizontal: 16, gap: 10, paddingVertical: 8 },
  // 채널 아이콘: 둥근 사각형, 선택되면 바깥 테두리
  logo: { width: 72, height: 72, borderRadius: 18, padding: 3, borderWidth: 2, borderColor: 'transparent' },
  logoSelected: { borderColor: colors.primary },
  logoArt: { flex: 1, borderRadius: 14 },
  daysScroll: { flexGrow: 0, flexShrink: 0 },
  days: { paddingHorizontal: 12, paddingVertical: 12, gap: 4 },
  day: { width: 48, paddingVertical: 8, borderRadius: radius.box, alignItems: 'center' },
  daySelected: { backgroundColor: colors.primary },
  weekday: { color: colors.textSecondary, fontSize: 12 },
  date: { color: colors.text, fontSize: 16, fontWeight: '600', marginTop: 4 },
  white: { color: '#FFFFFF' },
  channelName: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', paddingHorizontal: 16, paddingBottom: 6 },
  row: {
    height: ROW_HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    gap: 12,
  },
  rowOnAir: { backgroundColor: 'rgba(79,91,255,0.14)' },
  time: { width: 44, color: colors.text, fontSize: 14, fontWeight: '600', fontVariant: ['tabular-nums'] },
  timeOnAir: { color: colors.primary },
  dim: { color: colors.textSecondary },
  thumb: { width: 64, height: 44, borderRadius: 6, backgroundColor: colors.surface },
  thumbEmpty: { alignItems: 'center', justifyContent: 'center' },
  rowBody: { flex: 1 },
  rowTitle: { color: colors.text, fontSize: 14, fontWeight: '600' },
  rowSub: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  onAir: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.live,
    borderRadius: radius.pill,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  onAirText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  empty: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 32 },
  emptyTitle: { color: colors.text, fontSize: 15, fontWeight: '600', marginTop: 12 },
  emptyBody: { color: colors.textSecondary, fontSize: 13, marginTop: 6, textAlign: 'center' },
  retry: { marginTop: 16, paddingHorizontal: 18, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surface },
  retryText: { color: colors.text, fontSize: 13, fontWeight: '600' },
});
