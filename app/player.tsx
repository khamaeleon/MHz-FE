import { Ionicons, MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import { StatusBar } from 'expo-status-bar';
import { VideoView } from 'expo-video';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { initialWindowMetrics, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  getNow,
  getSchedule,
  getSongs,
  isApiConfigured,
  isOnAir,
  kstDate,
  kstTime,
  useApi,
  type NowInfo,
  type ScheduleSlot,
  type Song,
} from '../src/api/client';
import { useMusicStatus } from '../src/api/musicNow';
import { ChannelArt } from '../src/components/ChannelArt';
import { Equalizer } from '../src/components/Equalizer';
import { AD_NOTICE } from '../src/components/LiveHero';
import { frequencyLabel, getChannel, hasProgramData, isMusicOrPodcast, type Channel } from '../src/data/channels';
import { isLiveChannelId } from '../src/data/musicChannels';
import { playNext, playPrev, togglePlay } from '../src/player/controller';
import { usePlaybackStatus } from '../src/player/usePlaybackStatus';
import { useVisualRadio } from '../src/player/useVisualRadio';
import { usePlayerStore } from '../src/store/player';
import { usePrefs } from '../src/store/prefs';
import { darkColors as colors, radius } from '../src/theme';

type Tab = 'next' | 'songs';

export default function PlayerScreen() {
  // 알림 플레이어에서 바로 들어와 뒤 화면이 없으면 LIVE 탭으로
  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));
  const channel = usePlayerStore((s) => getChannel(s.currentId));
  const error = usePlayerStore((s) => s.error);
  const adPlaying = usePlayerStore((s) => s.adPlaying);
  const isFavorite = usePrefs((s) => (channel ? s.favorites.includes(channel.id) : false));
  const toggleFavorite = usePrefs((s) => s.toggleFavorite);
  const audio = usePlaybackStatus();
  const visual = useVisualRadio(channel);
  const isPlaying = visual.on ? visual.isPlaying : audio.isPlaying;
  // 오디오는 채널을 고르자마자 재생 중으로 보여 준다(usePlaybackStatus). 로딩 표시는 보이는 라디오 영상만
  const isBuffering = visual.on && visual.loading;
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  const videoWidth = windowWidth - 32;
  const landscape = windowWidth > windowHeight;

  // 이 화면에서만 회전을 푼다(앱은 세로 고정 — app/_layout.tsx). 나가면 다시 세로로
  useFocusEffect(
    useCallback(() => {
      ScreenOrientation.unlockAsync().catch(() => undefined);
      return () => {
        ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);
      };
    }, []),
  );

  // 편성·선곡 (MHz-BE). 수집하지 않는 채널이나 서버 미설정이면 호출하지 않는다
  const withData = !!channel && isApiConfigured && hasProgramData(channel);
  const now = useApi<NowInfo>(withData ? `now:${channel.id}` : null, () => getNow(channel!.id), {
    ttlMs: 30_000,
    refreshMs: 60_000,
  });
  const program = now.data?.current;
  // 인라이브·팟캐스트: 지금 곡을 서버 상태 페이지에서 받는다(편성·선곡표 없음)
  const isMusic = !!channel && isMusicOrPodcast(channel);
  const music = useMusicStatus(channel);
  const latestSong = now.data?.latest_song;
  const [tab, setTab] = useState<Tab>('next');
  const insets = useSafeAreaInsets();
  // 혹시 안전 영역 값이 0 으로 오더라도 앱 시작 시 측정한 값으로 보정
  const top = Math.max(insets.top, initialWindowMetrics?.insets.top ?? 0);
  const bottom = Math.max(insets.bottom, initialWindowMetrics?.insets.bottom ?? 0);

  if (!channel) {
    return (
      <View style={[styles.screen, styles.center, { paddingTop: top, paddingBottom: bottom }]}>
        <StatusBar style="light" />
        <Text style={styles.emptyTitle}>재생 중인 채널이 없어요</Text>
        <Pressable onPress={close} style={styles.closeButton}>
          <Text style={styles.closeText}>닫기</Text>
        </Pressable>
      </View>
    );
  }

  // 가로: 이미지(보이는 라디오면 영상)를 전체화면으로. 화면을 누르면 제목·조작 버튼이 잠깐 보인다
  if (landscape) {
    return (
      <FullscreenPlayer
        title={program?.title ?? channel.name}
        subtitle={adPlaying ? AD_NOTICE : `${channel.name} · ${frequencyLabel(channel)}`}
        isPlaying={isPlaying}
        isBuffering={isBuffering}
        onToggle={() => (visual.on ? visual.togglePlay() : togglePlay())}
        visual={visual.available ? { on: visual.on, toggle: visual.toggle } : null}
        songsChannel={withData ? channel : null}
      >
        {visual.on ? (
          <VideoView
            player={visual.player}
            style={StyleSheet.absoluteFill}
            contentFit="contain"
            nativeControls={false}
            allowsPictureInPicture={false}
            // Android: SurfaceView(기본)는 따로 합성돼 위에 얹은 조작 버튼이 늦게 보이거나 가려졌다 → TextureView
            surfaceType="textureView"
          />
        ) : program?.thumbnail_url ? (
          <Image source={program.thumbnail_url} style={StyleSheet.absoluteFill} contentFit="contain" cachePolicy="memory-disk" />
        ) : (
          <ChannelArt channel={channel} size={Math.min(windowWidth, windowHeight) * 0.6} style={styles.art} />
        )}
      </FullscreenPlayer>
    );
  }

  return (
    <LinearGradient colors={[`${channel.colors[0]}99`, colors.bg, colors.bg]} style={styles.screen}>
      {/* 이 화면은 라이트 테마에서도 어둡다 */}
      <StatusBar style="light" />
      <View style={{ flex: 1, paddingTop: top, paddingBottom: bottom }}>
        <View style={styles.header}>
          <Pressable hitSlop={10} onPress={close} style={styles.headerButton}>
            <Ionicons name="chevron-down" size={20} color="#FFFFFF" />
          </Pressable>
          <Text style={styles.headerTitle}>{channel.name}</Text>
          <Pressable hitSlop={10} onPress={() => toggleFavorite(channel.id)} style={styles.headerButton}>
            <MaterialIcons name={isFavorite ? 'star' : 'star-border'} size={22} color="#FFFFFF" />
          </Pressable>
        </View>

        <View style={styles.artWrap}>
          {visual.on ? (
            <View style={[styles.video, { width: videoWidth, height: (videoWidth * 9) / 16 }]}>
              <VideoView
                player={visual.player}
                style={StyleSheet.absoluteFill}
                contentFit="contain"
                nativeControls={false}
                allowsPictureInPicture={false}
                surfaceType="textureView"
              />
              {visual.loading && (
                <View style={styles.videoLoading}>
                  <ActivityIndicator color="#FFFFFF" />
                  <Text style={styles.videoLoadingText}>보이는 라디오 연결 중…</Text>
                </View>
              )}
            </View>
          ) : (
            // 지금 방송 중인 프로그램 이미지(16:9). 편성 정보가 없는 채널·서버 오류면 채널 아트
            program?.thumbnail_url ? (
              <View style={[styles.programArt, { width: videoWidth, height: (videoWidth * 9) / 16 }]}>
                <ChannelArt channel={channel} style={StyleSheet.absoluteFill} />
                <Image
                  source={program.thumbnail_url}
                  style={StyleSheet.absoluteFill}
                  contentFit="cover"
                  transition={200}
                  cachePolicy="memory-disk"
                />
              </View>
            ) : (
              <ChannelArt channel={channel} size={210} style={styles.art} />
            )
          )}
          <View style={styles.onAir}>
            <View style={styles.onAirDot} />
            <Text style={styles.onAirText}>ON AIR</Text>
          </View>
          <View style={styles.artEq}>
            <Equalizer active={isPlaying} size={14} />
          </View>
        </View>

        <View style={styles.body}>
          <View style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title} numberOfLines={1}>
                {program?.title ?? channel.name}
              </Text>
              <Text style={styles.freq} numberOfLines={1}>
                {adPlaying
                  ? AD_NOTICE
                  : program
                    ? `${channel.name} · ${kstTime(program.starts_at)} ~ ${kstTime(program.ends_at)}`
                    : frequencyLabel(channel)}
              </Text>
            </View>
            {visual.available && (
              <Pressable
                onPress={visual.toggle}
                style={[styles.visualButton, visual.on && styles.visualButtonOn]}
                accessibilityLabel={visual.on ? '라디오로 듣기' : '보이는 라디오로 보기'}
              >
                <Ionicons name={visual.on ? 'radio-outline' : 'videocam-outline'} size={16} color="#FFFFFF" />
                <Text style={styles.visualButtonText}>{visual.on ? '라디오로 듣기' : '보이는 라디오'}</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.songBox}>
            <Ionicons name="musical-notes-outline" size={18} color={colors.textSecondary} />
            <Text style={styles.songText} numberOfLines={1}>
              {error ??
                (isMusic
                  ? (music?.song ?? channel.subtitle ?? (channel.broadcaster === 'podcast' ? channel.name : '곡 정보를 불러오는 중이에요'))
                  : latestSong
                    ? `${latestSong.title}${latestSong.artist ? ` - ${latestSong.artist}` : ''}`
                    : '선곡 정보가 없어요')}
            </Text>
          </View>

          <View style={styles.controls}>
            <Pressable hitSlop={12} onPress={() => playPrev(true)}>
              <Ionicons name="play-skip-back" size={26} color="#FFFFFF" />
            </Pressable>
            <Pressable onPress={() => (visual.on ? visual.togglePlay() : togglePlay())} style={styles.playButton}>
              {isBuffering ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Ionicons name={isPlaying ? 'pause' : 'play'} size={30} color="#FFFFFF" />
              )}
            </Pressable>
            <Pressable hitSlop={12} onPress={() => playNext(true)}>
              <Ionicons name="play-skip-forward" size={26} color="#FFFFFF" />
            </Pressable>
          </View>

          {isMusic ? (
            <Text style={styles.musicCredit}>
              {isLiveChannelId(channel.id)
                ? '인라이브 회원이 진행하는 라이브 방송이에요.'
                : channel.onDemand
                ? '가장 최근 회차를 재생해요.'
                : channel.broadcaster === 'podcast'
                ? '팟캐스트 채널이에요.'
                : '인라이브 인스테이션에서 24시간 방송하는 채널이에요.'}
            </Text>
          ) : (
            <>
              <View style={styles.tabs}>
                {(
                  [
                    ['next', '이어지는 편성'],
                    ['songs', '선곡표'],
                  ] as const
                ).map(([key, label]) => (
                  <Pressable key={key} onPress={() => setTab(key)} style={[styles.tab, tab === key && styles.tabActive]}>
                    <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>{label}</Text>
                  </Pressable>
                ))}
              </View>

              <ScrollView style={styles.tabScroll} contentContainerStyle={styles.tabBody}>
                {!isApiConfigured ? (
                  <Text style={styles.placeholder}>편성 서버가 연결되면 표시돼요.</Text>
                ) : !hasProgramData(channel) ? (
                  <Text style={styles.placeholder}>이 채널은 편성·선곡 정보를 아직 제공하지 않아요.</Text>
                ) : tab === 'next' ? (
                  <UpNext channel={channel} />
                ) : (
                  <SongList channel={channel} />
                )}
              </ScrollView>
            </>
          )}
        </View>
      </View>
    </LinearGradient>
  );
}

const OVERLAY_MS = 3000;

/** 가로 전체화면: 검은 배경 위에 이미지·영상. 누르면 제목·이전/재생/다음이 3초 동안 보인다 */
function FullscreenPlayer({
  title,
  subtitle,
  isPlaying,
  isBuffering,
  onToggle,
  visual,
  songsChannel,
  children,
}: {
  title: string;
  subtitle: string;
  isPlaying: boolean;
  isBuffering: boolean;
  onToggle: () => void;
  /** 보이는 라디오가 있는 채널이면 우측 상단에 켜기/끄기 버튼 */
  visual: { on: boolean; toggle: () => void } | null;
  /** 선곡 정보가 있는 채널이면 우측 하단에 최근 선곡을 작게 */
  songsChannel: Channel | null;
  children: React.ReactNode;
}) {
  const [overlay, setOverlay] = useState(true);
  // 가로일 때 내비게이션 바·카메라 구멍 쪽 여백 (갤럭시는 오른쪽에 내비게이션 버튼이 온다)
  const insets = useSafeAreaInsets();
  const left = 32 + insets.left;
  // 오른쪽(보이는 라디오 버튼·선곡표)은 내비게이션 바와 너무 붙지 않게 조금 더 띄운다
  const right = 48 + insets.right;
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showOverlay = useCallback(() => {
    setOverlay(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setOverlay(false), OVERLAY_MS);
  }, []);
  useEffect(() => {
    showOverlay();
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [showOverlay]);

  return (
    <View style={styles.full}>
      <StatusBar hidden style="light" />
      <View style={[StyleSheet.absoluteFill, styles.center]} pointerEvents="none">
        {children}
      </View>
      {/* 영상(네이티브 뷰) 위에 투명한 터치 층을 따로 둬서 누르는 순간 바로 조작 버튼을 보이거나 숨긴다.
          영상을 Pressable 로 감싸면 터치가 영상 뷰를 거쳐 늦게 반응했다 */}
      <Pressable style={StyleSheet.absoluteFill} onPressIn={() => (overlay ? setOverlay(false) : showOverlay())} />
      {songsChannel && <MiniSongs channel={songsChannel} style={{ right, bottom: 24 }} />}
      {overlay && (
        <>
          <LinearGradient
            colors={['rgba(0,0,0,0.7)', 'transparent']}
            style={[styles.fullTop, { paddingLeft: left, paddingRight: right + 170 }]}
            pointerEvents="none"
          >
            <Text style={styles.fullTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.fullSub} numberOfLines={1}>
              {subtitle}
            </Text>
          </LinearGradient>
          {visual && (
            <Pressable
              onPress={() => (visual.toggle(), showOverlay())}
              style={[styles.visualButton, styles.fullVisual, { right }, visual.on && styles.visualButtonOn]}
              accessibilityLabel={visual.on ? '라디오로 듣기' : '보이는 라디오로 보기'}
            >
              <Ionicons name={visual.on ? 'radio-outline' : 'videocam-outline'} size={16} color="#FFFFFF" />
              <Text style={styles.visualButtonText}>{visual.on ? '라디오로 듣기' : '보이는 라디오'}</Text>
            </Pressable>
          )}
          <View style={styles.fullControls}>
            <Pressable hitSlop={12} onPress={() => (playPrev(true), showOverlay())}>
              <Ionicons name="play-skip-back" size={26} color="#FFFFFF" />
            </Pressable>
            <Pressable onPress={() => (onToggle(), showOverlay())} style={styles.playButton}>
              {isBuffering ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Ionicons name={isPlaying ? 'pause' : 'play'} size={30} color="#FFFFFF" />
              )}
            </Pressable>
            <Pressable hitSlop={12} onPress={() => (playNext(true), showOverlay())}>
              <Ionicons name="play-skip-forward" size={26} color="#FFFFFF" />
            </Pressable>
          </View>
        </>
      )}
    </View>
  );
}

const MINI_SONGS = 3;

/** 가로 전체화면 우측 하단의 작은 반투명 선곡표 (최근 곡 몇 개, 터치는 통과) */
function MiniSongs({ channel, style }: { channel: Channel; style: { right: number; bottom: number } }) {
  const today = kstDate();
  const { data } = useApi<Song[]>(`songs:${channel.id}:${today}`, () => getSongs(channel.id, today), {
    ttlMs: 30_000,
    refreshMs: 60_000,
  });
  const songs = (data ?? []).slice(0, MINI_SONGS);
  if (songs.length === 0) return null;
  return (
    <View style={[styles.miniSongs, style]} pointerEvents="none">
      <Text style={styles.miniSongsTitle}>선곡표</Text>
      {songs.map((song, i) => (
        <View key={`${song.played_at}-${song.title}`} style={styles.miniSongRow}>
          <Text style={styles.miniSongTime}>{kstTime(song.played_at)}</Text>
          <Text style={[styles.miniSongText, i === 0 && { color: '#FFFFFF' }]} numberOfLines={1}>
            {song.title}
            {song.artist ? ` - ${song.artist}` : ''}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** 지금 방송 중인 프로그램부터 이어지는 편성 (새벽 방송은 전날 편성에 들어 있어 어제·오늘을 합친다) */
function UpNext({ channel }: { channel: Channel }) {
  const today = kstDate();
  const { data, error, loading } = useApi<ScheduleSlot[]>(
    `upnext:${channel.id}:${today}`,
    async () => {
      const [y, t] = await Promise.all([getSchedule(channel.id, kstDate(-1)), getSchedule(channel.id, today)]);
      return [...y, ...t];
    },
    { ttlMs: 5 * 60_000 },
  );
  const upcoming = (data ?? []).filter((s) => Date.parse(s.ends_at) > Date.now()).slice(0, 8);

  if (loading) return <ActivityIndicator color={colors.textSecondary} />;
  if (error) return <Text style={styles.placeholder}>{error}</Text>;
  if (upcoming.length === 0) return <Text style={styles.placeholder}>이어지는 편성 정보가 없어요.</Text>;
  return (
    <View style={styles.list}>
      {upcoming.map((s) => {
        const live = isOnAir(s);
        return (
          <View key={s.id} style={styles.listRow}>
            <Text style={[styles.listTime, live && { color: colors.primary }]}>{kstTime(s.starts_at)}</Text>
            <Text style={[styles.listTitle, live && { fontWeight: '700' }]} numberOfLines={1}>
              {s.title}
            </Text>
            {live && <Text style={styles.liveTag}>방송 중</Text>}
          </View>
        );
      })}
    </View>
  );
}

/** 오늘 선곡표 (최신 곡이 위) */
function SongList({ channel }: { channel: Channel }) {
  const today = kstDate();
  const { data, error, loading } = useApi<Song[]>(`songs:${channel.id}:${today}`, () => getSongs(channel.id, today), {
    ttlMs: 30_000,
    refreshMs: 60_000,
  });
  const songs = data ?? [];

  if (loading) return <ActivityIndicator color={colors.textSecondary} />;
  if (error) return <Text style={styles.placeholder}>{error}</Text>;
  if (songs.length === 0) {
    return (
      <>
        <Text style={styles.emptyTitle}>선곡 정보가 없어요</Text>
        <Text style={styles.placeholder}>곡이 재생되면 선곡 정보를 확인할 수 있어요</Text>
      </>
    );
  }
  return (
    <View style={styles.list}>
      {songs.map((song) => (
        <View key={`${song.played_at}-${song.title}`} style={styles.listRow}>
          <Text style={styles.listTime}>{kstTime(song.played_at)}</Text>
          <View style={{ flex: 1 }}>
            <Text style={styles.listTitle} numberOfLines={1}>
              {song.title}
            </Text>
            {song.artist && (
              <Text style={styles.listSub} numberOfLines={1}>
                {song.artist}
              </Text>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  musicCredit: { color: colors.textSecondary, fontSize: 12, textAlign: 'center', marginTop: 24 },
  screen: { flex: 1, backgroundColor: colors.bg },
  full: { flex: 1, backgroundColor: '#000000' },
  fullTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 20,
    paddingBottom: 40,
  },
  miniSongs: {
    position: 'absolute',
    width: 180,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  miniSongsTitle: { color: 'rgba(255,255,255,0.6)', fontSize: 10, fontWeight: '700', marginBottom: 2 },
  miniSongRow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 1 },
  miniSongTime: { width: 30, color: 'rgba(255,255,255,0.5)', fontSize: 10, fontVariant: ['tabular-nums'] },
  miniSongText: { flex: 1, color: 'rgba(255,255,255,0.75)', fontSize: 11 },
  fullVisual: { position: 'absolute', top: 20, right: 32, backgroundColor: 'rgba(0,0,0,0.5)' },
  fullTitle: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
  fullSub: { color: 'rgba(255,255,255,0.75)', fontSize: 13, marginTop: 4 },
  fullControls: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 44,
    backgroundColor: 'rgba(0,0,0,0.45)',
    borderRadius: 48,
    paddingHorizontal: 28,
    paddingVertical: 10,
  },
  center: { alignItems: 'center', justifyContent: 'center' },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 56 },
  headerButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { flex: 1, textAlign: 'center', color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  artWrap: { alignSelf: 'center', marginTop: 16 },
  programArt: { borderRadius: radius.box, overflow: 'hidden', backgroundColor: colors.surface },
  video: { borderRadius: radius.box, overflow: 'hidden', backgroundColor: '#000000' },
  videoLoading: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', gap: 8 },
  videoLoadingText: { color: 'rgba(255,255,255,0.8)', fontSize: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  visualButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  visualButtonOn: { backgroundColor: colors.primary },
  visualButtonText: { color: '#FFFFFF', fontSize: 13, fontWeight: '600' },
  art: { borderRadius: radius.box },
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
  onAirDot: { width: 5, height: 5, borderRadius: 3, backgroundColor: '#FFFFFF', marginRight: 4 },
  onAirText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  artEq: { position: 'absolute', right: 12, bottom: 12 },
  body: { flex: 1, paddingHorizontal: 20, marginTop: 28 },
  title: { color: '#FFFFFF', fontSize: 20, fontWeight: '700' },
  freq: { color: colors.textSecondary, fontSize: 13, marginTop: 4 },
  songBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: radius.box,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginTop: 16,
  },
  songText: { color: colors.textSecondary, fontSize: 13, flex: 1 },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 44,
    marginTop: 24,
  },
  playButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabs: { flexDirection: 'row', marginTop: 28, borderBottomWidth: 1, borderBottomColor: colors.border },
  tab: { flex: 1, alignItems: 'center', paddingVertical: 12, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: '#FFFFFF' },
  tabText: { color: colors.textSecondary, fontSize: 14 },
  tabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  tabScroll: { flex: 1 },
  tabBody: { alignItems: 'center', paddingTop: 20, paddingBottom: 24 },
  list: { alignSelf: 'stretch' },
  listRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 },
  listTime: { width: 44, color: colors.textSecondary, fontSize: 13, fontVariant: ['tabular-nums'] },
  listTitle: { flex: 1, color: '#FFFFFF', fontSize: 14 },
  listSub: { color: colors.textSecondary, fontSize: 12, marginTop: 2 },
  liveTag: { color: colors.live, fontSize: 11, fontWeight: '700' },
  emptyTitle: { color: '#FFFFFF', fontSize: 14, fontWeight: '600', marginBottom: 6 },
  placeholder: { color: colors.textSecondary, fontSize: 13, textAlign: 'center' },
  closeButton: { marginTop: 16, paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surface },
  closeText: { color: '#FFFFFF' },
});
