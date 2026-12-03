import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { router, usePathname, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius } from '../theme';

/**
 * 탭 이동은 탭바 props(navigation 등)에 기대지 않고 expo-router 주소로 처리한다.
 * (SDK 버전에 따라 tabBar 에 넘어오는 props 가 달라 navigation 이 비어 있는 경우가 있었음)
 */
const TABS: { href: Href; path: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { href: '/', path: '/', label: 'LIVE', icon: 'radio-outline' },
  { href: '/schedule', path: '/schedule', label: '편성', icon: 'calendar-outline' },
  { href: '/my', path: '/my', label: '마이', icon: 'person-outline' },
];

/**
 * 하단 탭바에서 LIVE 탭으로 옮겨 왔는지 표시. LIVE 화면이 이 값을 보고 광고를 새로 받는다.
 * (주소를 구독하면 탭을 옮길 때마다 탭 화면이 전부 다시 그려져서 이렇게 한다)
 */
let enteredLiveFromTab = false;
export function consumeLiveTabEntry(): boolean {
  const v = enteredLiveFromTab;
  enteredLiveFromTab = false;
  return v;
}

/**
 * 하단 영역: 불투명 배경의 캡슐형 탭바. 재생 조작은 LIVE 탭 상단 카드와 플레이어 화면에서 한다
 * (하단 미니 플레이어는 2026-12-01 제거).
 */
export function BottomBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  return (
    // box-none: 탭바 바깥 빈 곳의 터치는 뒤 화면으로 넘긴다
    <View pointerEvents="box-none" style={styles.wrap}>
      <View style={[styles.navArea, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <BlurView intensity={40} tint="dark" style={styles.bar}>
          {TABS.map((tab) => {
            const focused = pathname === tab.path;
            return (
              <Pressable
                key={tab.path}
                onPress={() => {
                  if (focused) return;
                  if (tab.path === '/') enteredLiveFromTab = true;
                  router.navigate(tab.href);
                }}
                style={[styles.item, focused && styles.itemActive]}
              >
                <Ionicons name={tab.icon} size={20} color={focused ? '#FFFFFF' : colors.textSecondary} />
                <Text style={[styles.label, focused && styles.labelActive]}>{tab.label}</Text>
              </Pressable>
            );
          })}
        </BlurView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // 화면 위에 띄워서 미니 플레이어 유리 너머로 목록이 비치게 한다. 빈 곳 터치는 pointerEvents 로 통과
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16 },
  // 탭바 줄은 처음 디자인처럼 앱 배경색으로 채운다 (좌우 여백까지 덮도록 넓힘)
  navArea: { backgroundColor: colors.bg, marginHorizontal: -16, paddingHorizontal: 16, paddingTop: 8 },
  bar: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    overflow: 'hidden',
    padding: 6,
    backgroundColor: 'rgba(28,28,34,0.85)',
  },
  item: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    borderRadius: radius.pill,
  },
  itemActive: { backgroundColor: colors.primary },
  label: { color: colors.textSecondary, fontSize: 10, marginTop: 2 },
  labelActive: { color: '#FFFFFF', fontWeight: '700' },
});

const BAR_HEIGHT = 58; // 탭바(안쪽 여백 + 아이콘 + 글자)

/** 떠 있는 하단 탭바에 마지막 항목이 가리지 않도록 스크롤 화면 맨 아래에 줄 여백 (주소와 무관해 탭 이동 때 다시 그려지지 않는다) */
export function useBottomBarSpace(): number {
  const insets = useSafeAreaInsets();
  return Math.max(insets.bottom, 12) + 8 + BAR_HEIGHT + 16;
}
