import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { router, usePathname, type Href } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { usePlayerStore } from '../store/player';
import { colors, radius } from '../theme';
import { MiniPlayer } from './MiniPlayer';

/**
 * 탭 이동은 탭바 props(navigation 등)에 기대지 않고 expo-router 주소로 처리한다.
 * (SDK 버전에 따라 tabBar 에 넘어오는 props 가 달라 navigation 이 비어 있는 경우가 있었음)
 */
const TABS: { href: Href; path: string; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { href: '/', path: '/', label: 'LIVE', icon: 'radio-outline' },
  { href: '/schedule', path: '/schedule', label: '편성', icon: 'calendar-outline' },
  { href: '/my', path: '/my', label: '마이', icon: 'person-outline' },
];

/** LIVE 탭은 상단 카드에 재생 바가 붙어 있어서 하단 미니 플레이어를 숨긴다 */
const showsMiniPlayer = (pathname: string) => pathname !== '/';

/**
 * 하단 영역: (LIVE 외 탭) 물방울 유리 미니 플레이어 + 불투명 배경의 캡슐형 탭바.
 * 미니 플레이어는 화면 위에 떠서 뒤로 목록이 비치고, 탭바 줄은 처음처럼 앱 배경색으로 채운다.
 */
export function BottomBar() {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();

  return (
    // box-none: 미니 플레이어 옆 빈 곳의 터치는 뒤 화면으로 넘긴다(떠 있어도 화면 버튼이 눌린다)
    <View pointerEvents="box-none" style={styles.wrap}>
      {showsMiniPlayer(pathname) && <MiniPlayer />}
      <View style={[styles.navArea, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <BlurView intensity={40} tint="dark" style={styles.bar}>
          {TABS.map((tab) => {
            const focused = pathname === tab.path;
            return (
              <Pressable
                key={tab.path}
                onPress={() => {
                  if (!focused) router.navigate(tab.href);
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
const MINI_HEIGHT = 60; // 미니 플레이어(작은 재생 바 52) + 아래 간격

/** 떠 있는 하단 영역에 마지막 항목이 가리지 않도록 스크롤 화면 맨 아래에 줄 여백 */
export function useBottomBarSpace(): number {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const hasMini = usePlayerStore((s) => s.currentId !== null) && showsMiniPlayer(pathname);
  return Math.max(insets.bottom, 12) + 8 + BAR_HEIGHT + (hasMini ? MINI_HEIGHT : 0) + 16;
}
