import { Appearance, Platform, StyleSheet, useColorScheme } from 'react-native';

import { usePrefs } from './store/prefs';
import { palettes, resolveScheme, type Colors, type Scheme, type ThemeSetting } from './theme';

/** 지금 테마. 설정(마이 > 테마)이나 기기 다크 모드가 바뀌면 쓰는 화면이 바로 다시 그려진다 */
export function useScheme(): Scheme {
  const setting = usePrefs((s) => s.settings.theme);
  return resolveScheme(setting, useColorScheme());
}

export function useColors(): Colors {
  return palettes[useScheme()];
}

type Sheet = Parameters<typeof StyleSheet.create>[0];

/**
 * 테마별 StyleSheet. `const useStyles = themedStyles((colors) => ({ … }))` 로 만들고 컴포넌트 안에서 `const styles = useStyles()`.
 * 테마마다 한 번만 만들어 두므로 테마가 같으면 늘 같은 객체다(memo·useMemo 가 깨지지 않게).
 */
export function themedStyles<S extends Sheet>(make: (colors: Colors) => S & Sheet): () => Readonly<S> {
  const cache: Partial<Record<Scheme, Readonly<S>>> = {};
  return function useStyles() {
    const scheme = useScheme();
    return (cache[scheme] ??= StyleSheet.create<S>(make(palettes[scheme])));
  };
}

/** 키보드·알림 창처럼 시스템이 그리는 부분도 앱 테마에 맞춘다 (웹에는 없는 기능) */
export function applyNativeTheme(setting: ThemeSetting | undefined) {
  if (Platform.OS === 'web') return;
  Appearance.setColorScheme(setting === 'system' ? 'unspecified' : resolveScheme(setting, null));
}
