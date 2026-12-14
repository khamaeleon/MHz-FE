import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { youtubeEmbedUrl, type YoutubeItem } from '../src/api/youtube';
import { BackHeader } from '../src/components/BackHeader';
import { YoutubePlayer } from '../src/components/YoutubePlayer';
import { pause } from '../src/player/controller';
import { colors, radius } from '../src/theme';

/**
 * 유튜브 재생 화면 (AI 음원 카드에서 들어온다).
 * - 유튜브 공식 퍼가기 플레이어(MHz-BE /music/youtube/embed 페이지)를 앱에서는 WebView, 웹에서는 iframe으로 띄운다.
 * - YouTube API 정책: 백그라운드 재생 금지 → 앱이 화면에서 내려가면(AppState) WebView 를 없애 소리를 끊는다.
 *   돌아오면 다시 띄운다(처음부터). 라디오 엔진·잠금화면 조작과는 상관없다.
 * - 라디오·뮤직 채널과 소리가 겹치지 않게 들어올 때 지금 재생을 멈춘다.
 * - 플레이어 안의 유튜브 로고·제목을 누르면 유튜브 앱/웹으로 연다(WebView 안에서 youtube.com 으로 넘어가지 않게).
 */
export default function YoutubeScreen() {
  const params = useLocalSearchParams<{ kind?: string; id?: string; title?: string; channel?: string }>();
  const kind: YoutubeItem['kind'] = params.kind === 'video' ? 'video' : 'playlist';
  const id = String(params.id ?? '');
  const { width } = useWindowDimensions();
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    void pause();
    const sub = AppState.addEventListener('change', (s) => setActive(s === 'active'));
    return () => sub.remove();
  }, []);

  const embedUrl = youtubeEmbedUrl(kind, id);
  const playerHeight = Math.round((width * 9) / 16);


  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <BackHeader title={params.title ? String(params.title) : 'YouTube'} />
      <View style={{ width, height: playerHeight, backgroundColor: '#000' }}>
        {active && id ? (
          <YoutubePlayer url={embedUrl} />
        ) : (
          <View style={styles.paused}>
            <Text style={styles.pausedText}>앱으로 돌아오면 다시 재생돼요</Text>
          </View>
        )}
      </View>

      <View style={styles.body}>
        <Text style={styles.title} numberOfLines={2}>
          {params.title}
        </Text>
        {params.channel ? <Text style={styles.channel}>{params.channel}</Text> : null}
        <View style={styles.note}>
          <Ionicons name="logo-youtube" size={16} color={colors.textSecondary} />
          <Text style={styles.noteText}>
            유튜브 공식 플레이어로 재생해요. 화면이 켜져 있고 이 화면에 있을 때만 재생되고, 앱을 내리면 멈춰요.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  paused: { flex: 1, alignItems: 'center', justifyContent: 'center' },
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
});
