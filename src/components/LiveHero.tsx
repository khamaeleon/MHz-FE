import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { kstTime, slotProgress, type ChannelLive } from '../api/client';
import { frequencyLabel, hasVisual, liveLabel, type Channel } from '../data/channels';
import { playChannelById, playNext, playPrev, togglePlay } from '../player/controller';
import { usePlaybackStatus } from '../player/usePlaybackStatus';
import { usePlayerStore } from '../store/player';
import { radius } from '../theme';
import { themedStyles, useColors } from '../useTheme';
import { ChannelArt } from './ChannelArt';
import { Equalizer } from './Equalizer';

/**
 * LIVE 탭 상단 플레이어 (하단 미니 플레이어를 대신한다). 라디오·뮤직 어느 쪽이든 지금 듣는 채널을 보여 준다.
 * - LiveHero: 맨 위 기본 상태. 방송 이미지 + 아래에 붙은 재생 바(재생·이전·다음·플레이어 열기, 남은 시간)
 * - LiveHeroCompact: 스크롤하면 상단에 고정되는 작은 바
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
  media: { height: 176 },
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
  channel: { color: colors.text, fontSize: 14, fontWeight: '700' },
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
