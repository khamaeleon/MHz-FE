import { Stack } from 'expo-router';
import * as ScreenOrientation from 'expo-screen-orientation';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { playLaunchAudioAd } from '../src/ads/audioAd';
import { AnimatedSplash } from '../src/components/AnimatedSplash';
import { loadAdSettingsForLaunch, loadAdSettingsWithin } from '../src/ads/adSettings';
import { usePodcastsSync } from '../src/api/podcasts';
import { activeChannels, isChannelActive } from '../src/data/activeChannels';
import { initAds } from '../src/ads/init';
import { isPreview, startPreviewListener } from '../src/preview';
import { usePlayerStore } from '../src/store/player';
import { startCellularGuard } from '../src/player/cellularGuard';
import { playChannelById } from '../src/player/controller';
import { useNowPlayingSync } from '../src/player/useNowPlayingSync';
import { setupPlayer } from '../src/player/engine';
import { isYoutubeFavorite } from '../src/data/youtubeFavorites';
import { YT_BACKGROUND_TEST } from '../src/player/youtubeBackground';
import { restoreYoutube, resumeYoutube } from '../src/player/youtubeSession';
import { usePrefs, waitForPrefs } from '../src/store/prefs';
import { useYoutubeStore } from '../src/store/youtube';
import { darkColors } from '../src/theme';
import { applyNativeTheme, useColors, useScheme } from '../src/useTheme';

SplashScreen.preventAutoHideAsync();
// 앱은 세로 고정. 플레이어 화면만 회전을 풀어 가로일 때 이미지·영상을 전체화면으로 보여 준다(app/player.tsx)
ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.PORTRAIT_UP).catch(() => undefined);

// 알림 플레이어 등 앱 밖에서 /player 로 바로 들어와도 아래에 탭 화면을 깔아 둔다(뒤로 가면 LIVE)
export const unstable_settings = { initialRouteName: '(tabs)' };

/** 시작 광고를 재생할 때 스플래시를 보여 주는 시간 (앱 시작부터) */
const SPLASH_SHOW_MS = 7000;
/**
 * Android 는 화면을 위에 열면 아래 화면을 떼어 내서 LIVE 의 유튜브 플레이어(WebView)가 멈춘다.
 * 투명 모달로 열면 아래 화면이 남는다(배경색이 있어 보이는 것은 같다).
 */
const KEEP_BELOW = YT_BACKGROUND_TEST && Platform.OS === 'android' ? ({ presentation: 'transparentModal', animation: 'default' } as const) : undefined;

/** 시작 광고가 꺼져 있거나 못 받았거나 일찍 끝나도 스플래시를 보여 주는 최소 시간 (앱 시작부터) */
const SPLASH_MIN_MS = 5000;
const appStartedAt = Date.now();

/**
 * 시작 오디오 광고(인트로, 1회)는 앱 JS 가 뜨자마자 시작한다 — 스플래시가 켜질 때 바로 들리게.
 * 예전에는 기기 설정 읽기·플레이어 준비가 끝난 뒤 서버 광고 설정을 최대 1.5초 기다리고 나서야 광고를 받아
 * 정지 스플래시 → 움직이는 스플래시가 한참 지난 뒤에 소리가 났다. 이제 그 준비와 나란히 진행하고,
 * 광고 설정은 지난 실행 값을 바로 쓴다(src/ads/adSettings.ts loadAdSettingsForLaunch).
 * 어드민 미리보기(src/preview.ts)에서는 광고 없음.
 */
const launchAd: Promise<boolean> = isPreview
  ? Promise.resolve(false)
  : loadAdSettingsForLaunch().then(() => playLaunchAudioAd());

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const scheme = useScheme();
  const colors = useColors();
  // 움직이는 스플래시(AnimatedSplash): showSplash 가 false 가 되면 사라지고, 다 사라지면 splashMounted 도 false
  const [showSplash, setShowSplash] = useState(true);
  const [splashMounted, setSplashMounted] = useState(true);
  // 움직이는 스플래시가 같은 로고를 그리면 네이티브(정지) 스플래시를 내린다
  const hideNativeSplash = useCallback(() => {
    SplashScreen.hideAsync().catch(() => undefined);
  }, []);
  const unmountSplash = useCallback(() => setSplashMounted(false), []);
  // 잠금화면·알림 플레이어에 지금 방송 프로그램 제목·이미지
  useNowPlayingSync();
  usePodcastsSync();

  useEffect(() => {
    (async () => {
      await waitForPrefs();
      applyNativeTheme(usePrefs.getState().settings.theme);
      try {
        await setupPlayer();
      } catch (e) {
        console.warn('플레이어 초기화 실패', e);
      }
      // '셀룰러 데이터로 재생'이 꺼져 있으면 재생 중 셀룰러 전환·설정 변경 때 재생을 멈춘다
      startCellularGuard();
      setReady(true);

      // 시작 오디오 광고(인트로, 1회)는 스플래시가 떠 있는 동안 시작한다.
      // (스플래시 = 네이티브 정지 화면에 이어서 같은 로고가 움직이는 AnimatedSplash)
      // 광고 설정(지면 ID 등)을 서버 /config 에서 읽고(최대 1.5초) 광고를 받아 재생하고,
      // 스플래시는 앱 시작부터 SPLASH_SHOW_MS(7초) 동안 보여 준 뒤 내린다. 광고는 홈 화면에서도 끝까지 이어진다.
      // 광고가 꺼져 있거나 못 받았거나 7초 전에 끝나면 SPLASH_MIN_MS(5초)를 채우고 내린다(광고가 늦게 오면 홈에서 재생).
      let splashHidden = false;
      const hideSplash = () => {
        if (splashHidden) return;
        splashHidden = true;
        hideNativeSplash(); // 움직이는 스플래시가 아직 안 그려졌을 때를 대비
        setShowSplash(false);
        // 광고 SDK: 화면이 뜬 뒤에 추적 허용·동의 팝업을 띄우고 초기화 (기다리지 않는다)
        void initAds();
      };
      // 어드민 미리보기(src/preview.ts): 스플래시·시작 광고·자동 재생 없이 바로 화면(소리는 직접 누를 때만)
      if (isPreview) {
        startPreviewListener();
        hideSplash();
        void loadAdSettingsWithin(1500);
        return;
      }

      // 마지막에 들은 것이 유튜브면 광고가 나오는 동안 상단 플레이어에 올려 둔다(재생은 아래 자동 재생에서)
      const lastId = usePrefs.getState().lastChannelId;
      const youtubeRestored = lastId && isYoutubeFavorite(lastId) ? restoreYoutube(lastId) : undefined;

      const hideSplashAt = (ms: number) => setTimeout(hideSplash, Math.max(0, appStartedAt + ms - Date.now()));
      const splashTimer = hideSplashAt(SPLASH_SHOW_MS);

      const adDone = launchAd; // 앱 시작과 함께 이미 시작했다(위 launchAd)
      // 광고가 없거나(꺼짐·못 받음) 실패해 끝났으면 최소 시간만 채우고 스플래시를 내린다
      adDone.then(() => {
        clearTimeout(splashTimer);
        hideSplashAt(SPLASH_MIN_MS);
      });
      await adDone;
      await youtubeRestored;

      // 자동 재생(기본 켜짐): 광고가 끝난 뒤 마지막으로 들은 채널을 재생 (그사이 사용자가 직접 재생했으면 건너뜀).
      // 처음 설치해서 들은 채널이 없거나 그 채널이 어드민에서 꺼졌으면 목록의 첫 채널(LIVE 상단 카드에 보이는 채널)
      const { settings, recentChannels } = usePrefs.getState();
      if (!settings.autoplay || usePlayerStore.getState().currentId) return;
      if (useYoutubeStore.getState().item) {
        void resumeYoutube(false, false); // 사용자가 이미 튼 유튜브면 아무 일도 하지 않는다
        return;
      }
      // 마지막 유튜브를 되살리지 못했으면 그전에 들은 라디오
      const lastRadio = recentChannels.find((id) => !isYoutubeFavorite(id));
      const target = lastRadio && isChannelActive(lastRadio) ? lastRadio : activeChannels()[0]?.id;
      if (target) playChannelById(target);
    })();
  }, []);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        {/* 스플래시는 테마와 상관없이 어둡다 */}
        <StatusBar style={scheme === 'light' && !splashMounted ? 'dark' : 'light'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="player"
            // 모달로 띄우면 iOS 에서 안전 영역(상태바) 값이 0 이 되는 경우가 있어 일반 화면 + 아래에서 올라오는 전환으로 띄운다
            // 플레이어는 테마와 상관없이 늘 어둡다
            options={{ animation: 'slide_from_bottom', gestureDirection: 'vertical', contentStyle: { backgroundColor: darkColors.bg } }}
          />
          {/* 유튜브를 들으며 열 수 있는 화면들 */}
          <Stack.Screen
            name="youtube"
            options={{ ...KEEP_BELOW, animation: 'slide_from_bottom', contentStyle: { backgroundColor: darkColors.bg } }}
          />
          <Stack.Screen name="favorites" options={KEEP_BELOW} />
          <Stack.Screen name="search" options={KEEP_BELOW} />
          <Stack.Screen name="faq" options={KEEP_BELOW} />
          <Stack.Screen name="policies" options={KEEP_BELOW} />
        </Stack>
        {splashMounted && <AnimatedSplash visible={showSplash} onShown={hideNativeSplash} onHidden={unmountSplash} />}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
