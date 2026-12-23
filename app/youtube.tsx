import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Platform, Pressable, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { youtubeEmbedUrl, type YoutubeItem } from '../src/api/youtube';
import { BackHeader } from '../src/components/BackHeader';
import { YoutubePlayer } from '../src/components/YoutubePlayer';
import { cellularAllowed, pause, stop } from '../src/player/controller';
import { YT_BACKGROUND_TEST, youtubeDirectEmbedUrl } from '../src/player/youtubeBackground';
import { loadAdSettingsWithin } from '../src/ads/adSettings';
import { getAudioAdSession, playPrerollAudioAd, prerollAllowed, stopAudioAd } from '../src/ads/audioAd';
import { youtubeAdChannelId } from '../src/ads/prerollSettings';
import { darkColors, radius } from '../src/theme';
import { themedStyles, useColors } from '../src/useTheme';

/** 실험 전용(기본 꺼짐) — src/player/youtubeBackground.ts */
const backgroundTest = YT_BACKGROUND_TEST && Platform.OS !== 'web';

/**
 * 유튜브 재생 화면 (AI 음원 카드에서 들어온다).
 * - 유튜브 공식 퍼가기 플레이어(MHz-BE /music/youtube/embed 페이지)를 앱에서는 WebView, 웹에서는 iframe으로 띄운다.
 * - YouTube API 정책: 백그라운드 재생 금지 → 앱이 화면에서 내려가면(AppState) WebView 를 없애 소리를 끊는다.
 *   돌아오면 다시 띄운다(처음부터). 라디오 엔진·잠금화면 조작과는 상관없다.
 * - 라디오·뮤직 채널과 소리가 겹치지 않게 들어올 때 지금 재생을 멈춘다.
 * - 플레이어 안의 유튜브 로고·제목을 누르면 유튜브 앱/웹으로 연다(WebView 안에서 youtube.com 으로 넘어가지 않게).
 */
export default function YoutubeScreen() {
  const colors = useColors();
  const styles = useStyles();
  const params = useLocalSearchParams<{ kind?: string; id?: string; title?: string; channel?: string }>();
  const kind: YoutubeItem['kind'] = params.kind === 'video' ? 'video' : 'playlist';
  const id = String(params.id ?? '');
  const { width } = useWindowDimensions();
  const [active, setActive] = useState(AppState.currentState === 'active');

  const adChannelId = youtubeAdChannelId(kind, id);
  const [readyId, setReadyId] = useState<string | null>(null);
  const [adVisible, setAdVisible] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const ownedSession = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (backgroundTest) return; // 실험: 앱을 내려도 플레이어를 없애지 않는다
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  useFocusEffect(useCallback(() => {
    let alive = true;
    setReadyId(null);
    setAdVisible(false);
    setBlocked(false);
    const prepare = async () => {
      // 실험: 일시정지만 하면 알림·잠금화면 플레이어에 라디오가 남아 유튜브 곡이 안 보인다
      await (backgroundTest ? stop() : pause());
      if (!alive) return;
      if (!(await cellularAllowed())) { if (alive) setBlocked(true); return; }
      await loadAdSettingsWithin(1500);
      if (!alive || !id) return;
      if (prerollAllowed(adChannelId) && AppState.currentState === 'active') {
        setAdVisible(true);
        const playing = playPrerollAudioAd(adChannelId);
        ownedSession.current = getAudioAdSession();
        await playing;
        if (alive) ownedSession.current = undefined;
      }
      if (alive) { setAdVisible(false); setReadyId(adChannelId); }
    };
    void prepare().catch(() => {
      if (alive) { setAdVisible(false); setReadyId(adChannelId); }
    });
    return () => {
      alive = false;
      setReadyId(null);
      setAdVisible(false);
      if (ownedSession.current !== undefined) stopAudioAd(ownedSession.current);
      ownedSession.current = undefined;
    };
  }, [adChannelId, id]));

  const embedUrl = backgroundTest ? youtubeDirectEmbedUrl(kind, id) : youtubeEmbedUrl(kind, id);
  const playerHeight = Math.round((width * 9) / 16);


  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <BackHeader title={params.title ? String(params.title) : 'YouTube'} />
      {adVisible ? (
        <View style={[styles.ad, { minHeight: playerHeight }]}>
          <Text style={styles.adLabel}>광고</Text>
          <Ionicons name="volume-high-outline" size={32} color={colors.text} />
          <Text style={styles.title}>오디오 광고 재생 중</Text>
          <Text style={styles.pausedText}>광고가 끝나면 선택한 콘텐츠로 이동해요.</Text>
          <Pressable accessibilityRole="button" onPress={() => {
            if (ownedSession.current !== undefined) stopAudioAd(ownedSession.current);
          }} style={styles.skip}><Text style={styles.title}>건너뛰기</Text></Pressable>
        </View>
      ) : (
        <View style={{ width, height: playerHeight, backgroundColor: '#000' }}>
          {active && id && readyId === adChannelId ? (
            <YoutubePlayer url={embedUrl} />
          ) : (
            <View style={styles.paused}>
              {!blocked && active && <ActivityIndicator color={colors.primary} />}
              <Text style={[styles.pausedText, styles.onBlack]}>{blocked ? '셀룰러 데이터 재생 설정을 확인해 주세요.' : active ? '재생을 준비하고 있어요.' : '앱으로 돌아오면 다시 재생돼요'}</Text>
            </View>
          )}
        </View>
      )}

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {params.title}
        </Text>
        {params.channel ? <Text style={styles.channel}>{params.channel}</Text> : null}
        <View style={styles.note}>
          <Ionicons name="logo-youtube" size={16} color={colors.textSecondary} />
          <Text style={styles.noteText}>
            {backgroundTest
              ? '백그라운드 재생 실험 중이에요. 앱을 내려도 이어서 재생되는지 확인하세요.'
              : '유튜브 공식 플레이어로 재생해요. 화면이 켜져 있고 이 화면에 있을 때만 재생되고, 앱을 내리면 멈춰요.'}
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const useStyles = themedStyles((colors) => ({
  ad: { alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, backgroundColor: colors.surface },
  adLabel: { color: colors.textSecondary, fontSize: 12 },
  skip: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  screen: { flex: 1, backgroundColor: colors.bg },
  paused: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  onBlack: { color: darkColors.textSecondary },
  pausedText: { color: colors.textSecondary, fontSize: 13 },
  body: { padding: 16, gap: 6 },
  title: { color: colors.text, fontSize: 18, fontWeight: '700' },
  channel: { color: colors.textSecondary, fontSize: 13 },
  note: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'flex-start',
    marginTop: 12,
    padding: 12,
    borderRadius: radius.box,
    backgroundColor: colors.surface,
  },
  noteText: { flex: 1, color: colors.textSecondary, fontSize: 12, lineHeight: 18 },
}));
