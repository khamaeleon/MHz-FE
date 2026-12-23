import { Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { BottomBar } from '../../src/components/BottomBar';
import { YT_BACKGROUND_TEST } from '../../src/player/youtubeBackground';
import { useColors } from '../../src/useTheme';

export default function TabsLayout() {
  const colors = useColors();
  return (
    <Tabs
      tabBar={() => <BottomBar />}
      // 다른 탭으로 가면 LIVE 화면을 떼어 내는데, 그러면 안에 있는 유튜브 플레이어(WebView)도 멈춘다
      detachInactiveScreens={!(YT_BACKGROUND_TEST && Platform.OS !== 'web')}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: 'LIVE' }} />
      <Tabs.Screen name="schedule" options={{ title: '편성' }} />
      <Tabs.Screen name="notices" options={{ title: '공지사항' }} />
      <Tabs.Screen name="my" options={{ title: '마이' }} />
    </Tabs>
  );
}
