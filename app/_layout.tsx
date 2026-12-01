import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { playLaunchAudioAd } from '../src/ads/audioAd';
import { initAds } from '../src/ads/init';
import { usePlayerStore } from '../src/store/player';
import { startCellularGuard } from '../src/player/cellularGuard';
import { playChannelById } from '../src/player/controller';
import { setupPlayer } from '../src/player/engine';
import { usePrefs, waitForPrefs } from '../src/store/prefs';
import { colors } from '../src/theme';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      await waitForPrefs();
      try {
        await setupPlayer();
      } catch (e) {
        console.warn('플레이어 초기화 실패', e);
      }
      // '셀룰러 데이터로 재생'이 꺼져 있으면 재생 중 셀룰러 전환·설정 변경 때 재생을 멈춘다
      startCellularGuard();
      setReady(true);
      await SplashScreen.hideAsync();

      // 광고: 화면이 뜬 뒤에 추적 허용·동의 팝업을 띄우고 SDK 초기화 (기다리지 않는다)
      void initAds();

      // 시작 오디오 광고(1회): 노출 보고 후 mp3 재생. 끝나거나 실패하면 다음으로 넘어간다
      await playLaunchAudioAd();

      // 자동 재생: 광고가 끝난 뒤 마지막으로 들은 채널을 재생 (그사이 사용자가 직접 재생했으면 건너뜀)
      const { settings, lastChannelId } = usePrefs.getState();
      if (settings.autoplay && lastChannelId && !usePlayerStore.getState().currentId) {
        playChannelById(lastChannelId);
      }
    })();
  }, []);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="player"
            // 모달로 띄우면 iOS 에서 안전 영역(상태바) 값이 0 이 되는 경우가 있어 일반 화면 + 아래에서 올라오는 전환으로 띄운다
            options={{ animation: 'slide_from_bottom', gestureDirection: 'vertical' }}
          />
          <Stack.Screen name="favorites" />
        </Stack>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
