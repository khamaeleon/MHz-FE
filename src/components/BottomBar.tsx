import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router, usePathname, type Href } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { themedStyles, useColors } from '../useTheme';

/**
 * 하단 메뉴 (2026-12-14): 오른쪽 아래 둥근 버튼 하나. 누르면 지금 화면을 뺀 나머지 메뉴가
 * 버튼 위(좌측 상단)에서 왼쪽까지 부채꼴로 펼쳐지고, 누르면 그 메뉴로 간다. 버튼에는 메뉴 아이콘과 Menu를 표시한다.
 * 메뉴 이동은 탭바 props(navigation 등)에 기대지 않고 expo-router 주소로 처리한다
 * (SDK 버전에 따라 tabBar 에 넘어오는 props 가 달라 navigation 이 비어 있는 경우가 있었음).
 */
type Menu = { href: Href; path: string; label: string; icon?: keyof typeof Ionicons.glyphMap };
const MENUS: Menu[] = [
  { href: '/', path: '/', label: '홈' }, // 아이콘 = 로고(assets/nav-live.png)
  { href: '/schedule', path: '/schedule', label: '편성표', icon: 'calendar-outline' },
  { href: '/(tabs)/notices', path: '/notices', label: '공지사항', icon: 'megaphone-outline' },
  { href: '/my', path: '/my', label: 'MY', icon: 'person-outline' },
];
const LIVE_LOGO = require('../../assets/nav-live.png');

/** 둥근 버튼 크기·오른쪽 여백 (LIVE 의 작은 재생 바가 이 옆에 붙는다) */
export const FAB_SIZE = 60;
export const FAB_MARGIN = 20;
const ITEM_SIZE = 52;
const RADIUS = 104; // 버튼 가운데 ~ 메뉴 가운데
// 펼치는 각도: 위(90°)를 조금 지난 좌측 상단부터 왼쪽(180°)까지
const ANGLE_FROM = 100;
const ANGLE_TO = 180;


/**
 * 하단 메뉴로 LIVE 로 옮겨 왔는지 표시. LIVE 화면이 이 값을 보고 광고를 새로 받는다.
 * (주소를 구독하면 메뉴를 옮길 때마다 탭 화면이 전부 다시 그려져서 이렇게 한다)
 */
let enteredLiveFromTab = false;
export function consumeLiveTabEntry(): boolean {
  const v = enteredLiveFromTab;
  enteredLiveFromTab = false;
  return v;
}

function MenuIcon({ menu, size, color }: { menu: Menu; size: number; color: string }) {
  if (!menu.icon) {
    return <Image source={LIVE_LOGO} style={{ width: size, height: size }} contentFit="cover" accessibilityLabel="라이브" />;
  }
  return <Ionicons name={menu.icon} size={Math.round(size * 0.42)} color={color} />;
}

export function BottomBar() {
  const colors = useColors();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const progress = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: open ? 260 : 180,
      easing: open ? Easing.out(Easing.back(1.4)) : Easing.in(Easing.quad),
      useNativeDriver: true,
    }).start();
  }, [open, progress]);

  // 다른 화면으로 옮기면(뒤로 가기 등) 닫는다
  useEffect(() => setOpen(false), [pathname]);

  const current = MENUS.find((m) => m.path === pathname) ?? MENUS[0];
  const others = MENUS.filter((m) => m !== current);
  const bottom = fabBottom(insets.bottom);

  const go = (m: Menu) => {
    setOpen(false);
    if (m.path === '/') enteredLiveFromTab = true;
    if (m.path === '/notices') {
      router.navigate({ pathname: '/(tabs)/notices', params: { from: 'menu' } });
      return;
    }
    router.navigate(m.href);
  };

  return (
    // box-none: 버튼·메뉴 밖의 터치는 뒤 화면으로 넘긴다(펼쳤을 때만 어두운 막이 터치를 받아 닫는다)
    <View pointerEvents="box-none" style={StyleSheet.absoluteFill}>
      <Animated.View
        pointerEvents={open ? 'auto' : 'none'}
        style={[StyleSheet.absoluteFill, styles.backdrop, { opacity: progress }]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setOpen(false)} accessibilityLabel="메뉴 닫기" />
      </Animated.View>

      {others.map((m, i) => {
        const deg = others.length === 1 ? ANGLE_FROM : ANGLE_FROM + ((ANGLE_TO - ANGLE_FROM) * i) / (others.length - 1);
        const rad = (deg * Math.PI) / 180;
        const dx = Math.cos(rad) * RADIUS; // 왼쪽이 음수
        const dy = -Math.sin(rad) * RADIUS; // 위가 음수
        return (
          <Animated.View
            key={m.path}
            pointerEvents={open ? 'box-none' : 'none'}
            style={[
              styles.itemWrap,
              {
                right: FAB_MARGIN + (FAB_SIZE - ITEM_SIZE) / 2,
                bottom: bottom + (FAB_SIZE - ITEM_SIZE) / 2,
                opacity: progress,
                transform: [
                  { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
                  { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [0, dy] }) },
                  { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1] }) },
                ],
              },
            ]}
          >
            <Pressable onPress={() => go(m)} style={styles.item} accessibilityRole="button" accessibilityLabel={m.label}>
              <MenuIcon menu={m} size={ITEM_SIZE} color={colors.text} />
            </Pressable>
            <Text style={styles.itemLabel} numberOfLines={1}>
              {m.label}
            </Text>
          </Animated.View>
        );
      })}

      <Pressable
        onPress={() => setOpen((v) => !v)}
        style={[styles.fab, { right: FAB_MARGIN, bottom }, open && styles.fabOpen]}
        accessibilityRole="button"
        accessibilityLabel={open ? '메뉴 닫기' : `메뉴 열기 (지금: ${current.label})`}
        accessibilityState={{ expanded: open }}
      >
        <Ionicons name={open ? 'close' : 'grid-outline'} size={26} color={open ? colors.text : colors.onPrimary} />
        {!open && <Text style={styles.fabLabel}>Menu</Text>}
      </Pressable>
    </View>
  );
}

const useStyles = themedStyles((colors) => ({
  backdrop: { backgroundColor: 'rgba(0,0,0,0.55)' },
  fab: {
    position: 'absolute',
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    // 목록 위에 떠 있게
    shadowColor: '#000',
    shadowOpacity: 0.45,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 10,
  },
  fabOpen: { backgroundColor: colors.surface2 },
  fabLabel: { color: colors.onPrimary, fontSize: 10, lineHeight: 13, fontWeight: '700' },
  itemWrap: { position: 'absolute', width: ITEM_SIZE, alignItems: 'center' },
  item: {
    width: ITEM_SIZE,
    height: ITEM_SIZE,
    borderRadius: ITEM_SIZE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  // 어두운 막 위라 테마와 상관없이 흰 글자
  itemLabel: { position: 'absolute', top: ITEM_SIZE + 4, width: 72, textAlign: 'center', color: colors.onPrimary, fontSize: 11, fontWeight: '700' },
}));

/** 둥근 버튼의 아래 여백 (안전 영역 포함) */
function fabBottom(insetBottom: number): number {
  return Math.max(insetBottom, 12) + 18;
}

/** 둥근 버튼 아래 위치 — LIVE 의 작은 재생 바를 버튼 옆에 맞출 때 쓴다 (주소와 무관해 다시 그려지지 않는다) */
export function useFabBottom(): number {
  return fabBottom(useSafeAreaInsets().bottom);
}

/** 떠 있는 둥근 버튼에 마지막 항목이 가리지 않도록 스크롤 화면 맨 아래에 줄 여백 */
export function useBottomBarSpace(): number {
  return useFabBottom() + FAB_SIZE + 16;
}
