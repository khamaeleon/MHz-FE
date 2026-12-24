import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { isApiConfigured, searchPrograms, useApi, useChannelsLive, type ProgramHit } from '../src/api/client';
import { useYoutubeItems, type YoutubeItem } from '../src/api/youtube';
import { ChannelArt } from '../src/components/ChannelArt';
import { OnAirBadge } from '../src/components/OnAirBadge';
import { activeChannels, isChannelActive } from '../src/data/activeChannels';
import { BROADCASTER_LABEL, frequencyLabel, getChannel, type Channel } from '../src/data/channels';
import { findYoutubeFavorite, isYoutubeFavorite } from '../src/data/youtubeFavorites';
import { playChannelById } from '../src/player/controller';
import { openYoutube } from '../src/player/youtubeSession';
import { usePrefs } from '../src/store/prefs';
import { radius } from '../src/theme';
import { themedStyles, useColors } from '../src/useTheme';

/** 공백·대소문자 무시 비교용 */
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, '');

/** 채널은 기기에서 바로 찾는다: 이름·짧은 이름·방송사·주파수 */
function matchChannels(q: string): Channel[] {
  const k = norm(q);
  if (!k) return [];
  return activeChannels().filter((c) =>
    [c.name, c.shortName, BROADCASTER_LABEL[c.broadcaster], c.frequency?.value ?? '', frequencyLabel(c)].some((t) =>
      norm(t).includes(k),
    ),
  );
}

/** 입력이 멈춘 뒤에만 서버에 묻는다 */
function useDebounced(value: string, ms = 300) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** LIVE 탭 검색: 채널(기기) + 프로그램(GET /search). 결과를 누르면 그 채널을 재생하고 LIVE 로 돌아간다 */
export default function SearchScreen() {
  const colors = useColors();
  const styles = useStyles();
  const [text, setText] = useState('');
  const q = text.trim();
  const debounced = useDebounced(q).trim();
  const channels = useMemo(() => matchChannels(q), [q]);
  const live = useChannelsLive();
  const recent = usePrefs((s) => s.recentChannels);
  const youtube = useYoutubeItems(recent.some(isYoutubeFavorite));

  const programs = useApi<ProgramHit[]>(
    isApiConfigured && debounced ? `search:${debounced}` : null,
    () => searchPrograms(debounced),
    { ttlMs: 5 * 60_000 },
  );
  const programHits = programs.data ?? [];
  const searchingPrograms = q !== '' && (debounced !== q || programs.loading);

  const play = (channelId: string) => {
    void playChannelById(channelId, { fromUser: true });
    router.back();
  };

  const playYoutube = (item: YoutubeItem) => {
    void openYoutube(item);
    router.back();
  };

  const recentRows = recent
    .flatMap((id) => {
      if (isYoutubeFavorite(id)) {
        const item = findYoutubeFavorite(id, youtube.data ?? []);
        return item ? [<YoutubeRow key={id} item={item} onPress={() => playYoutube(item)} />] : [];
      }
      const channel = isChannelActive(id) ? getChannel(id) : undefined;
      return channel ? [<ChannelRow key={id} channel={channel} onPress={() => play(id)} />] : [];
    })
    .slice(0, 5);

  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.bar}>
        <Pressable hitSlop={10} onPress={() => router.back()} accessibilityLabel="뒤로">
          <Ionicons name="chevron-back" size={22} color={colors.text} />
        </Pressable>
        <View style={styles.inputWrap}>
          <Ionicons name="search" size={16} color={colors.textSecondary} />
          <TextInput
            value={text}
            onChangeText={setText}
            autoFocus
            placeholder="채널, 주파수, 프로그램 이름"
            placeholderTextColor={colors.textSecondary}
            style={styles.input}
            returnKeyType="search"
            autoCorrect={false}
            autoCapitalize="none"
            clearButtonMode="while-editing"
          />
        </View>
      </View>

      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingBottom: 40 }}>
        {q === '' ? (
          recentRows.length > 0 ? (
            <Section title="최근 들은 채널">
              {recentRows}
            </Section>
          ) : (
            <Text style={styles.hint}>채널 이름(예: 쿨FM), 주파수(예: 89.1), 프로그램 이름으로 찾아보세요.</Text>
          )
        ) : (
          <>
            <Section title={`채널 ${channels.length}`}>
              {channels.length > 0 ? (
                channels.map((c) => <ChannelRow key={c.id} channel={c} onPress={() => play(c.id)} />)
              ) : (
                <Text style={styles.none}>일치하는 채널이 없어요</Text>
              )}
            </Section>

            {isApiConfigured && (
              <Section title={searchingPrograms ? '프로그램' : `프로그램 ${programHits.length}`}>
                {searchingPrograms && programHits.length === 0 ? (
                  <ActivityIndicator color={colors.textSecondary} style={{ marginVertical: 16 }} />
                ) : programs.error && programHits.length === 0 ? (
                  <Text style={styles.none}>{programs.error}</Text>
                ) : programHits.length > 0 ? (
                  programHits.map((p) => (
                    <ProgramRow
                      key={p.id}
                      program={p}
                      onAir={live.get(p.channel.id)?.now?.program_title === p.title}
                      onPress={() => play(p.channel.id)}
                    />
                  ))
                ) : (
                  <Text style={styles.none}>일치하는 프로그램이 없어요 (KBS·MBC·SBS 편성 기준)</Text>
                )}
              </Section>
            )}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function ChannelRow({ channel, onPress }: { channel: Channel; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <ChannelArt channel={channel} tile style={styles.channelArt} />
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>
          {channel.name}
        </Text>
        <Text style={styles.sub}>{frequencyLabel(channel)}</Text>
      </View>
      <Ionicons name="play-circle" size={26} color={colors.primary} />
    </Pressable>
  );
}

function YoutubeRow({ item, onPress }: { item: YoutubeItem; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <Image source={item.thumbnail_url} style={[styles.channelArt, { backgroundColor: colors.surface }]} contentFit="cover" />
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {item.channel_title || 'YouTube'}
        </Text>
      </View>
      <Ionicons name="play-circle" size={26} color={colors.primary} />
    </Pressable>
  );
}

function ProgramRow({ program, onAir, onPress }: { program: ProgramHit; onAir: boolean; onPress: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const channel = getChannel(program.channel.id);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}>
      <View style={styles.thumb}>
        {channel && <ChannelArt channel={channel} compact style={StyleSheet.absoluteFill} />}
        {program.thumbnail_url && (
          <Image source={program.thumbnail_url} style={StyleSheet.absoluteFill} contentFit="cover" />
        )}
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title} numberOfLines={1}>
          {program.title}
        </Text>
        <View style={styles.subRow}>
          {onAir && <OnAirBadge active={false} />}
          <Text style={styles.sub} numberOfLines={1}>
            {program.channel.name}
          </Text>
        </View>
      </View>
      <Ionicons name="play-circle" size={26} color={colors.primary} />
    </Pressable>
  );
}

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, height: 56 },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.pill,
    paddingHorizontal: 14,
    height: 40,
  },
  input: { flex: 1, color: colors.text, fontSize: 15, paddingVertical: 0 },
  hint: { color: colors.textSecondary, fontSize: 14, textAlign: 'center', marginTop: 48, paddingHorizontal: 32 },
  section: { paddingHorizontal: 16, marginTop: 16 },
  sectionTitle: { color: colors.textSecondary, fontSize: 12, fontWeight: '600', marginBottom: 6 },
  none: { color: colors.textSecondary, fontSize: 13, paddingVertical: 10 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  channelArt: { width: 48, height: 48, borderRadius: 12 },
  thumb: { width: 64, height: 40, borderRadius: 8, overflow: 'hidden', backgroundColor: colors.surface },
  title: { color: colors.text, fontSize: 15, fontWeight: '600' },
  sub: { color: colors.textSecondary, fontSize: 12, flexShrink: 1 },
  subRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 3 },
}));
