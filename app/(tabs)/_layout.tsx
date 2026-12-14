import { Tabs } from 'expo-router';

import { BottomBar } from '../../src/components/BottomBar';
import { colors } from '../../src/theme';

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={() => <BottomBar />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.bg } }}
    >
      <Tabs.Screen name="index" options={{ title: 'LIVE' }} />
      <Tabs.Screen name="schedule" options={{ title: '편성' }} />
      <Tabs.Screen name="notices" options={{ title: '공지사항' }} />
      <Tabs.Screen name="my" options={{ title: '마이' }} />
    </Tabs>
  );
}
