import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { youtubeEmbedUrl, type YoutubeItem } from '../api/youtube';
import { kstTime, slotProgress, type ChannelLive } from '../api/client';
import { frequencyLabel, hasVisual, liveLabel, type Channel } from '../data/channels';
import { playChannelById, playNext, playPrev, togglePlay } from '../player/controller';
import { usePlaybackStatus } from '../player/usePlaybackStatus';
import { YT_BACKGROUND_TEST, youtubeDirectEmbedUrl } from '../player/youtubeBackground';
import type { YoutubeStatus } from '../player/youtubeMessage';
import { closeYoutube, skipYoutubeAd, stepYoutube, toggleYoutube } from '../player/youtubeSession';
import { usePlayerStore } from '../store/player';
import { useYoutubeStore } from '../store/youtube';
import { radius } from '../theme';
import { themedStyles, useColors } from '../useTheme';
import { ChannelArt } from './ChannelArt';
import { Equalizer } from './Equalizer';
import { YoutubePlayer } from './YoutubePlayer';

/**
 * LIVE 탭 상단 플레이어 (하단 미니 플레이어를 대신한다). 라디오·뮤직 어느 쪽이든 지금 듣는 채널을 보여 준다.
 * - LiveHero: 맨 위 기본 상태. 방송 이미지 + 아래에 붙은 재생 바(재생·이전·다음·플레이어 열기, 남은 시간)
 * - LiveHeroCompact: 스크롤하면 상단에 고정되는 작은 바
 * - YoutubeHero: 유튜브를 고르면 같은 카드의 이미지 자리에 유튜브 플레이어가 나온다(버튼·크기 동일)
 * - YoutubeCompact: 유튜브를 듣는 동안 스크롤하면 하단에 뜨는 작은 바
 * 보여 주는 채널은 재생 중 → 마지막에 들은 → 첫 채널 (재생 전이면 일시정지 상태로 보인다).
 */

type Props = { channel: Channel; live: ChannelLive | undefined; tick: number };
/** 뮤직 채널의 지금 곡(인스테이션)·방 제목(라이브). 있으면 선곡 자리에 보여 준다 */
type MusicLine = { musicLine?: string | null };

function useHeroControls(channel: Channel) {
  const isCurrent = usePlayerStore((s) => s.currentId === channel.id);
  const { isPlaying } = usePlaybackStatus();
  const adPlaying = usePlayerStore((s) => isCurrent && s.adPlaying);
  return {
    /** 채널 재생 전 광고가 나오는 중 */
    adPlaying,
    playing: isCurrent && isPlaying,
    /** 재생 중인 채널이면 재생/일시정지, 아니면 이 채널을 재생 */
    toggle: () => (isCurrent ? void togglePlay() : void playChannelById(channel.id, { fromUser: true })),
    /** 플레이어 화면 열기 (재생 전이면 재생부터) */
    open: () => {
      if (!isCurrent) void playChannelById(channel.id, { fromUser: true });
      router.push('/player');
    },
  };
}

/** 채널 재생 전 광고가 나오는 동안 시간 줄 대신 보여 주는 안내 */
export const AD_NOTICE = '광고가 끝나면 바로 재생돼요';

function remainingLabel(endsAt: string, now: number): string {
  const min = Math.max(0, Math.round((Date.parse(endsAt) - now) / 60_000));
  return min >= 60 ? `${Math.floor(min / 60)}시간 ${min % 60}분 남음` : `${min}분 남음`;
}

function PlayButton({
  size,
  playing,
  onPress,
}: {
  size: number;
  playing: boolean;
  onPress: () => void;
}) {
  const styles = useStyles();
  return (
    <Pressable
      hitSlop={8}
      onPress={onPress}
      style={[styles.play, { width: size, height: size, borderRadius: size / 2 }]}
      accessibilityLabel={playing ? '일시정지' : '재생'}
    >
      <Ionicons
        name={playing ? 'pause' : 'play'}
        size={size * 0.45}
        color="#FFFFFF"
        style={!playing && { marginLeft: 2 }}
      />
    </Pressable>
  );
}

function IconButton({
  name,
  onPress,
  label,
}: {
  name: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  label: string;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable hitSlop={6} onPress={onPress} style={styles.icon} accessibilityLabel={label}>
      <Ionicons name={name} size={20} color={colors.control} />
    </Pressable>
  );
}

export function LiveHero({ channel, live, tick, musicLine }: Props & MusicLine) {
  const styles = useStyles();
  const now = live?.now ?? null;
  const song = live?.latest_song ?? null;
  const { adPlaying, playing, toggle, open } = useHeroControls(channel);

  return (
    <View style={styles.card}>
      <Pressable onPress={open} style={styles.media}>
        <ChannelArt channel={channel} style={StyleSheet.absoluteFill} />
        {now?.thumbnail_url && (
          <Image
            source={now.thumbnail_url}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
            cachePolicy="memory-disk"
          />
        )}
        <LinearGradient colors={['transparent', 'rgba(0,0,0,0.85)']} style={styles.shade} />

        <View style={styles.onAir}>
          <View style={styles.onAirDot} />
          <Text style={styles.onAirText}>ON AIR</Text>
        </View>
        {hasVisual(channel) && (
          <View style={styles.visual}>
            <Ionicons name="videocam-outline" size={11} color="#FFFFFF" />
            <Text style={styles.visualText}>보이는 라디오</Text>
          </View>
        )}
        {playing && (
          <View style={styles.eq}>
            <Equalizer active size={12} />
          </View>
        )}

        <View style={styles.mediaText}>
          <Text style={styles.title} numberOfLines={1}>
            {now?.title ?? channel.name}
          </Text>
          {musicLine ? (
            <Text style={styles.song} numberOfLines={1}>
              ♪ {musicLine}
            </Text>
          ) : song ? (
            <Text style={styles.song} numberOfLines={1}>
              ♪ {song.title}
              {song.artist ? ` - ${song.artist}` : ''}
            </Text>
          ) : null}
        </View>
      </Pressable>

      {now && (
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${Math.round(slotProgress(now, tick) * 100)}%` }]} />
        </View>
      )}

      <View style={styles.controls}>
        <PlayButton size={38} playing={playing} onPress={toggle} />
        <Pressable onPress={open} style={styles.controlText}>
          <Text style={styles.channel} numberOfLines={1}>
            {channel.name} <Text style={styles.freq}>{frequencyLabel(channel)}</Text>
          </Text>
          <Text style={styles.time} numberOfLines={1}>
            {adPlaying
              ? AD_NOTICE
              : now
                ? `${kstTime(now.starts_at)} ~ ${kstTime(now.ends_at)} · ${remainingLabel(now.ends_at, tick)}`
                : channel.onDemand ? '최근 회차' : '실시간 라이브'}
          </Text>
        </Pressable>
        <IconButton name="play-skip-back" label="이전 채널" onPress={() => void playPrev(true)} />
        <IconButton name="play-skip-forward" label="다음 채널" onPress={() => void playNext(true)} />
        <IconButton name="chevron-up" label="플레이어 열기" onPress={open} />
      </View>
    </View>
  );
}

/**
 * 유튜브를 재생하는 동안의 상단 플레이어. LiveHero 와 같은 카드이고 목록과 함께 스크롤된다.
 * 영상이 화면 밖으로 올라가도 재생은 이어지고 하단 YoutubeCompact 로 조작한다
 * (영상이 안 보이는 재생은 YouTube 정책에 어긋남 — 2026-12-23 사용자가 위험을 알고 결정).
 * 앱을 내린 뒤의 재생은 src/player/youtubeBackground.ts.
 */
export function YoutubeHero({ item }: { item: YoutubeItem }) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <YoutubeVideo item={item} />
      <YoutubeControls item={item} />
    </View>
  );
}

/** 앱의 백그라운드 재생은 유튜브 플레이어를 최상위 페이지로 연다(youtubeBackground.ts). 웹은 서버의 퍼가기 페이지 */
const youtubeUrl = (item: YoutubeItem) =>
  YT_BACKGROUND_TEST && Platform.OS !== 'web' ? youtubeDirectEmbedUrl(item.kind, item.yt_id) : youtubeEmbedUrl(item.kind, item.yt_id);

const openYoutubeDetail = () => router.push('/youtube');

function YoutubeVideo({ item }: { item: YoutubeItem }) {
  const styles = useStyles();
  const phase = useYoutubeStore((s) => s.phase);
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    if (YT_BACKGROUND_TEST) return; // 앱을 내려도 플레이어를 없애지 않는다
    const sub = AppState.addEventListener('change', (s) => {
      setActive(s === 'active');
      if (s !== 'active') useYoutubeStore.setState({ status: null });
    });
    return () => sub.remove();
  }, []);
  const onStatus = useCallback((status: YoutubeStatus) => useYoutubeStore.setState({ status }), []);

  return (
    <View style={styles.media}>
      {phase === 'player' && (active || YT_BACKGROUND_TEST) ? (
        <>
          <YoutubePlayer key={item.id} url={youtubeUrl(item)} onStatus={onStatus} />
          <YoutubeCover key={`cover-${item.id}`} item={item} />
        </>
      ) : (
        <>
          {item.thumbnail_url && (
            <Image source={item.thumbnail_url} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
          )}
          <LinearGradient colors={['transparent', 'rgba(0,0,0,0.85)']} style={styles.shade} />
          {phase === 'loading' && <ActivityIndicator color="#FFFFFF" style={StyleSheet.absoluteFill} />}
          <View style={styles.mediaText}>
            <Text style={styles.title} numberOfLines={1}>
              {item.title}
            </Text>
          </View>
        </>
      )}
      {/* 유튜브 플레이어를 직접 조작하지 못하게 덮는 투명한 막. 누르면 상세 화면(라디오와 같음) */}
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={openYoutubeDetail}
        accessibilityRole="button"
        accessibilityLabel="유튜브 상세 화면 열기"
      />
      {phase === 'ad' && (
        <Pressable hitSlop={8} onPress={skipYoutubeAd} style={styles.skip} accessibilityRole="button">
          <Text style={styles.skipText}>광고 건너뛰기</Text>
        </Pressable>
      )}
    </View>
  );
}

/** 유튜브가 재생을 시작하며 띄우는 제목·버튼이 사라지기까지(웹). 앱에서는 youtubeBackground.ts 가 아예 숨긴다 */
const WEB_UI_MS = 4000;
/** 이만큼 지나도 재생되지 않으면 유튜브의 안내(오류 등)를 볼 수 있게 걷는다 */
const COVER_MAX_MS = 10_000;

/** 재생이 시작될 때까지 플레이어를 가리는 대표 이미지. 웹에서는 멈춘 동안에도 가린다(유튜브 버튼이 다시 뜬다) */
function YoutubeCover({ item }: { item: YoutubeItem }) {
  const running = useYoutubeStore((s) => !!s.status?.playing && s.status.time >= 1);
  const [started, setStarted] = useState(false);
  const [clear, setClear] = useState(false);
  const [gaveUp, setGaveUp] = useState(false);
  useEffect(() => {
    if (!running) return;
    setStarted(true);
    const timer = setTimeout(() => setClear(true), Platform.OS === 'web' ? WEB_UI_MS : 0);
    return () => {
      clearTimeout(timer);
      if (Platform.OS === 'web') setClear(false);
    };
  }, [running]);
  useEffect(() => {
    if (started) return;
    const timer = setTimeout(() => setGaveUp(true), COVER_MAX_MS);
    return () => clearTimeout(timer);
  }, [started]);
  if (clear || (gaveUp && !started) || !item.thumbnail_url) return null;
  return <Image source={item.thumbnail_url} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />;
}

export function useYoutubeControls(item: YoutubeItem) {
  const phase = useYoutubeStore((s) => s.phase);
  const playing = useYoutubeStore((s) => s.phase === 'loading' || s.phase === 'ad' || (s.phase === 'player' && (s.status?.playing ?? true)));
  return { playing, line: phase === 'ad' ? AD_NOTICE : item.channel_title || 'YouTube' };
}

function YoutubeControls({ item }: { item: YoutubeItem }) {
  const styles = useStyles();
  const { playing, line } = useYoutubeControls(item);
  return (
    // 버튼이 아닌 곳(제목·빈 곳)을 누르면 상세 화면. 화면 읽기 기능이 안쪽 버튼을 따로 읽도록 accessible 은 끈다
    <Pressable onPress={openYoutubeDetail} accessible={false}>
      <YoutubeProgress style={styles.bar} />
      <View style={styles.controls}>
        <PlayButton size={38} playing={playing} onPress={toggleYoutube} />
        <View style={styles.controlText}>
          <Text style={styles.channel} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.time} numberOfLines={1}>
            {line}
          </Text>
        </View>
        <IconButton name="play-skip-back" label="이전 영상" onPress={() => stepYoutube(-1)} />
        <IconButton name="play-skip-forward" label="다음 영상" onPress={() => stepYoutube(1)} />
        <IconButton name="close" label="유튜브 닫기" onPress={closeYoutube} />
      </View>
    </Pressable>
  );
}

/** 스크롤했을 때 하단의 작은 재생 바(라디오의 LiveHeroCompact 와 같은 모양). 누르면 맨 위로 올라가 영상을 보여 준다 */
export function YoutubeCompact({ item, onPress }: { item: YoutubeItem; onPress: () => void }) {
  const styles = useStyles();
  const { playing, line } = useYoutubeControls(item);
  return (
    <Pressable onPress={onPress} style={styles.compact} accessibilityLabel="맨 위로">
      <View style={styles.compactThumb}>
        {item.thumbnail_url && (
          <Image source={item.thumbnail_url} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" />
        )}
      </View>
      <View style={styles.controlText}>
        <Text style={styles.compactTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.time} numberOfLines={1}>
          {line}
        </Text>
      </View>
      <PlayButton size={32} playing={playing} onPress={toggleYoutube} />
      <IconButton name="play-skip-forward" label="다음 영상" onPress={() => stepYoutube(1)} />
      <IconButton name="close" label="유튜브 닫기" onPress={closeYoutube} />
      <YoutubeProgress style={styles.compactBar} />
    </Pressable>
  );
}

/** 진행 바. 1초마다 바뀌므로 플레이어가 같이 다시 그려지지 않게 떼어 둔다 */
function YoutubeProgress({ style }: { style: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  const percent = useYoutubeStore((s) => (s.status?.duration ? Math.min(100, (s.status.time / s.status.duration) * 100) : 0));
  return (
    <View style={style}>
      <View style={[styles.barFill, { width: `${percent}%` }]} />
    </View>
  );
}

/**
 * 작은 재생 바. LIVE 탭에서 스크롤하면 상단에 고정된다.
 * subtitle 을 주면 아래 줄을 그것으로 바꾼다(오류 표시 등).
 */
export function LiveHeroCompact({
  channel,
  live,
  tick,
  subtitle,
}: Props & { subtitle?: string | null }) {
  const styles = useStyles();
  const now = live?.now ?? null;
  const { adPlaying, playing, toggle, open } = useHeroControls(channel);

  return (
    <Pressable onPress={open} style={styles.compact}>
      <View style={styles.compactThumb}>
        <ChannelArt channel={channel} compact style={StyleSheet.absoluteFill} />
        {now?.thumbnail_url && (
          <Image
            source={now.thumbnail_url}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            cachePolicy="memory-disk"
          />
        )}
      </View>
      <View style={styles.controlText}>
        <Text style={styles.compactTitle} numberOfLines={1}>
          {now?.title ?? channel.name}
        </Text>
        <Text style={styles.time} numberOfLines={1}>
          {subtitle ??
            (adPlaying
              ? AD_NOTICE
              : now
                ? `${channel.name} · ${remainingLabel(now.ends_at, tick)}`
                : liveLabel(channel))}
        </Text>
      </View>
      <PlayButton size={32} playing={playing} onPress={toggle} />
      <IconButton name="play-skip-forward" label="다음 채널" onPress={() => void playNext(true)} />
      {now && (
        <View style={styles.compactBar}>
          <View style={[styles.barFill, { width: `${Math.round(slotProgress(now, tick) * 100)}%` }]} />
        </View>
      )}
    </Pressable>
  );
}

const useStyles = themedStyles((colors) => ({
  card: {
    borderRadius: radius.box,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    marginBottom: 14,
  },
  // 유튜브 플레이어 최소 크기가 200×200 이라 라디오도 같은 높이로 맞춘다(바뀔 때 카드가 움직이지 않게)
  media: { height: 200, backgroundColor: '#000' },
  skip: {
    position: 'absolute',
    right: 10,
    top: 10,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  skipText: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  shade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%' },
  onAir: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.live,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  onAirDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: '#FFFFFF',
    marginRight: 4,
  },
  onAirText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  visual: {
    position: 'absolute',
    top: 10,
    right: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(0,0,0,0.5)',
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  visualText: { color: '#FFFFFF', fontSize: 10, fontWeight: '600' },
  eq: { position: 'absolute', right: 12, bottom: 14 },
  mediaText: { position: 'absolute', left: 12, right: 40, bottom: 12 },
  title: { color: '#FFFFFF', fontSize: 17, fontWeight: '700' },
  song: { color: 'rgba(255,255,255,0.8)', fontSize: 12, marginTop: 3 },
  bar: { height: 3, backgroundColor: colors.border },
  barFill: { height: 3, backgroundColor: colors.primary },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 10,
  },
  controlText: { flex: 1, marginLeft: 8 },
  // 줄 높이를 정해 두지 않으면 제목에 이모지가 있을 때 카드가 커진다
  channel: { color: colors.text, fontSize: 14, lineHeight: 18, fontWeight: '700' },
  freq: { color: colors.textSecondary, fontWeight: '400', fontSize: 12 },
  time: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  play: {
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  icon: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compact: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.surface,
    borderRadius: radius.box,
    padding: 6,
    paddingRight: 8,
    overflow: 'hidden',
  },
  compactThumb: { width: 60, height: 40, borderRadius: 8, overflow: 'hidden' },
  compactTitle: { color: colors.text, fontSize: 14, fontWeight: '700' },
  compactBar: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    height: 2,
    backgroundColor: colors.border,
  },
}));
