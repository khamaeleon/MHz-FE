import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { slotProgress, type ChannelLive } from '../api/client';
import { liveLabel, type Channel } from '../data/channels';
import { playChannelById } from '../player/controller';
import { usePlaybackStatus } from '../player/usePlaybackStatus';
import { usePlayerStore } from '../store/player';
import { usePrefs } from '../store/prefs';
import { useYoutubeStore } from '../store/youtube';
import { radius } from '../theme';
import { themedStyles, useColors } from '../useTheme';
import { ChannelArt } from './ChannelArt';
import { Equalizer } from './Equalizer';
import { OnAirBadge } from './OnAirBadge';

/**
 * LIVE 그리드 카드 (시안 A): 위는 방송 이미지, 아래는 채널명·프로그램명.
 * 방송 이미지에 이미 글자가 들어 있는 경우가 많아서 이미지 위에 글자를 얹지 않는다.
 */
export const ChannelCard = memo(function ChannelCard({
  channel,
  now = null,
  tick,
  subtitle,
}: {
  channel: Channel;
  /** 지금 방송 중인 프로그램 (MHz-BE /channels). 없으면 채널 아트만 보인다 */
  now?: ChannelLive['now'];
  /** 진행 바 갱신용 현재 시각 (부모가 30초마다 넘겨준다) */
  tick: number;
  /** 아래 줄 문구를 직접 정할 때 (뮤직 탭: 지금 나오는 곡) */
  subtitle?: string | null;
}) {
  const colors = useColors();
  const styles = useStyles();
  const youtubeOn = useYoutubeStore((s) => s.item !== null); // 상단에서 유튜브를 보는 동안은 라디오 카드에 재생 표시를 하지 않는다
  const isCurrent = usePlayerStore((s) => s.currentId === channel.id) && !youtubeOn;
  const isFavorite = usePrefs((s) => s.favorites.includes(channel.id));
  const toggleFavorite = usePrefs((s) => s.toggleFavorite);

  return (
    <Pressable
      // 이미 선택된(재생 중인) 채널을 한 번 더 누르면 플레이어 상세 화면으로, 아니면 그 채널 재생
      onPress={() => (isCurrent ? router.push('/player') : playChannelById(channel.id, { fromUser: true }))}
      style={({ pressed }) => [styles.card, pressed && { opacity: 0.85 }]}
    >
      <View style={[styles.thumb, isCurrent && styles.thumbActive]}>
        <ChannelArt channel={channel} style={StyleSheet.absoluteFill} compact={!!now?.thumbnail_url} />
        {now?.thumbnail_url && (
          // 방송 이미지가 로딩되는 동안·실패하면 아래 채널 아트가 보인다
          <Image
            source={now.thumbnail_url}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={200}
            cachePolicy="memory-disk"
            recyclingKey={channel.id}
          />
        )}

        <Pressable hitSlop={10} onPress={() => toggleFavorite(channel.id)} style={styles.star}>
          {/* Ionicons 의 빈 별은 선이 가늘어서 테두리가 두꺼운 Material 아이콘을 쓴다 */}
          <MaterialIcons
            name={isFavorite ? 'star' : 'star-border'}
            size={17}
            color={isFavorite ? colors.primary : '#FFFFFF'}
          />
        </Pressable>

        {isCurrent && <NowPlayingMarks />}

        {now && (
          <View style={styles.bar}>
            <View style={[styles.barFill, { width: `${Math.round(slotProgress(now, tick) * 100)}%` }]} />
          </View>
        )}
      </View>

      <Text style={[styles.name, isCurrent && { color: colors.primary }]} numberOfLines={1}>
        {channel.name}
      </Text>
      <Text style={styles.sub} numberOfLines={1}>
        {subtitle ?? now?.title ?? liveLabel(channel)}
      </Text>
    </Pressable>
  );
});

/**
 * 재생 중인 카드에만 붙는 ON AIR·이퀄라이저. 재생 상태 구독을 여기로 떼어 내서
 * 상태가 바뀌어도 카드 30개가 아니라 이 표시 하나만 다시 그려진다.
 */
function NowPlayingMarks() {
  const styles = useStyles();
  const { isPlaying } = usePlaybackStatus();
  return (
    <>
      <OnAirBadge active={isPlaying} style={styles.onAir} />
      <View style={styles.playing}>
        <Equalizer active={isPlaying} size={11} />
      </View>
    </>
  );
}

const useStyles = themedStyles((colors) => ({
  card: { flex: 1 },
  thumb: {
    // 3:2 — 광고 칸 미디어 뷰가 AdMob 권장 최소 120×120 을 넘게(2열 폭 약 184 → 높이 약 123). 채널 카드·광고 칸·광고 대체 칸이 같은 비율
    aspectRatio: 3 / 2,
    borderRadius: radius.card,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  thumbActive: { borderColor: colors.primary },
  onAir: { position: 'absolute', left: 6, bottom: 8 },
  star: {
    position: 'absolute',
    top: 6,
    left: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  playing: {
    position: 'absolute',
    right: 6,
    top: 6,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 3, backgroundColor: 'rgba(0,0,0,0.35)' },
  barFill: { height: 3, backgroundColor: colors.primary },
  name: { color: colors.text, fontSize: 14, fontWeight: '700', marginTop: 8 },
  sub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
}));
