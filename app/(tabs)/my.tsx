import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useBottomBarSpace } from '../../src/components/BottomBar';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { usePrefs, type Settings } from '../../src/store/prefs';
import { appVersion, SUPPORT_EMAIL, supportMailUrl } from '../../src/support';
import { radius, type ThemeSetting } from '../../src/theme';
import { applyNativeTheme, themedStyles, useColors } from '../../src/useTheme';

/** 메일 앱이 없거나 열 수 없을 때는 주소를 안내한다 */
async function openSupportMail() {
  try {
    await Linking.openURL(supportMailUrl());
  } catch {
    Alert.alert('1:1 문의', `메일 앱을 열 수 없어요. ${SUPPORT_EMAIL} 로 보내 주세요.`);
  }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

/** 켜고 끄는 설정만 (theme 제외) */
type ToggleKey = Exclude<keyof Settings, 'theme'>;

function ToggleRow({ setting, label, description }: { setting: ToggleKey; label: string; description?: string }) {
  const colors = useColors();
  const styles = useStyles();
  const value = usePrefs((s) => s.settings[setting]);
  const setSetting = usePrefs((s) => s.setSetting);
  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <Text style={styles.label}>{label}</Text>
        {description ? <Text style={styles.description}>{description}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={(v) => setSetting(setting, v)}
        trackColor={{ true: colors.toggleOn, false: colors.toggleOff }}
        ios_backgroundColor={colors.toggleOff}
        thumbColor={value ? colors.primary : '#FFFFFF'}
        // 웹은 켜졌을 때 원 색을 따로 받는다(react-native-web 전용 속성, 안 주면 초록색)
        {...(Platform.OS === 'web' ? { activeThumbColor: colors.primary } : null)}
      />
    </View>
  );
}

function LinkRow({ label, value, onPress }: { label: string; value?: string; onPress?: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={styles.row}>
      <Text style={[styles.label, { flex: 1 }]}>{label}</Text>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {onPress ? <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} /> : null}
    </Pressable>
  );
}

const THEMES: { id: ThemeSetting; label: string }[] = [
  { id: 'dark', label: '다크' },
  { id: 'light', label: '라이트' },
  { id: 'system', label: '기기 설정과 같게' },
];
const SELECT_WIDTH = 164;
const OPTION_HEIGHT = 44;
const MENU_PADDING = 4;
const MENU_HEIGHT = OPTION_HEIGHT * THEMES.length + MENU_PADDING * 2 + 2; // 2 = 위아래 테두리

/** 테마 셀렉트박스: 오른쪽 상자를 누르면 바로 아래에 목록이 뜨고(다른 메뉴는 밀리지 않는다), 고르면 닫히며 바로 바뀐다 */
function ThemeRow() {
  const colors = useColors();
  const styles = useStyles();
  const theme = usePrefs((s) => s.settings.theme) ?? 'dark';
  const setSetting = usePrefs((s) => s.setSetting);
  const boxRef = useRef<ComponentRef<typeof View>>(null);
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  /** 목록을 띄울 위치(상자 기준). null 이면 닫힘 */
  const [menu, setMenu] = useState<{ top: number; right: number } | null>(null);
  const label = THEMES.find((t) => t.id === theme)?.label;

  const open = () =>
    boxRef.current?.measureInWindow((x, y, width, height) => {
      const below = y + height + 6;
      // 아래에 자리가 없으면 상자 위로
      const top = below + MENU_HEIGHT > windowHeight - 16 ? y - MENU_HEIGHT - 6 : below;
      setMenu({ top, right: windowWidth - x - width });
    });
  const select = (id: ThemeSetting) => {
    setMenu(null);
    applyNativeTheme(id); // 먼저 바꿔야 '기기 설정과 같게'가 앱이 정한 값이 아니라 기기 값을 읽는다
    setSetting('theme', id);
  };

  return (
    <View style={styles.row}>
      <Text style={[styles.label, { flex: 1 }]}>테마</Text>
      <Pressable
        ref={boxRef}
        onPress={open}
        hitSlop={6}
        style={styles.select}
        accessibilityRole="combobox"
        accessibilityLabel={`테마: ${label}`}
        accessibilityState={{ expanded: menu !== null }}
      >
        <Text style={styles.selectText}>{label}</Text>
        <Ionicons name={menu ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSecondary} />
      </Pressable>
      <Modal
        visible={menu !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setMenu(null)}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={() => setMenu(null)} accessibilityLabel="테마 목록 닫기" />
        <View style={[styles.options, menu]} accessibilityRole="radiogroup">
          {THEMES.map((t) => (
            <Pressable
              key={t.id}
              onPress={() => select(t.id)}
              style={styles.option}
              accessibilityRole="radio"
              accessibilityState={{ checked: t.id === theme }}
            >
              <Text style={[styles.optionText, t.id === theme && styles.optionTextOn]}>{t.label}</Text>
              {t.id === theme && <Ionicons name="checkmark" size={18} color={colors.primary} />}
            </Pressable>
          ))}
        </View>
      </Modal>
    </View>
  );
}

export default function MyScreen() {
  const colors = useColors();
  const styles = useStyles();
  const bottomSpace = useBottomBarSpace();
  const favoriteCount = usePrefs((s) => s.favorites.length);

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader
        title="마이페이지"
        actions={[{ icon: 'help-circle-outline', onPress: () => router.push('/faq') }]}
      />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomSpace }}>
        <Pressable onPress={() => router.push('/favorites')} style={styles.favorites}>
          <Text style={styles.label}>
            즐겨찾기 <Text style={{ color: colors.primary }}>{favoriteCount}</Text>
          </Text>
        </Pressable>

        <Section title="재생">
          <ToggleRow setting="cellular" label="셀룰러 데이터로 재생" description="Wi-Fi가 아닐 때 모바일 데이터를 사용해요" />
          <ToggleRow setting="autoplay" label="자동 재생" description="앱을 열면 마지막으로 들은 채널을 바로 재생해요" />
        </Section>

        <Section title="디스플레이">
          <ThemeRow />
          {/*<ToggleRow setting="largeText" label="큰 글씨 모드" description="준비 중이에요" />*/}
        </Section>

        {/*<Section title="연결">*/}
        {/*  <LinkRow label="차량 연결" value="연결 안 됨" onPress={soon('차량 연결')} />*/}
        {/*</Section>*/}

        <Section title="지원">
          <LinkRow label="공지사항" onPress={() => router.navigate({ pathname: '/(tabs)/notices', params: { from: 'my' } })} />
          <LinkRow label="FAQ" onPress={() => router.push('/faq')} />
          <LinkRow label="1:1 문의" onPress={openSupportMail} />
          <LinkRow label="약관 및 정책" onPress={() => router.push('/policies')} />
          <LinkRow label="앱 버전" value={appVersion} />
        </Section>

        <Text style={styles.footer}>고객센터 {SUPPORT_EMAIL}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  favorites: {
    marginHorizontal: 16,
    marginTop: 4,
    marginBottom: 8,
    backgroundColor: colors.surface,
    borderRadius: radius.box,
    paddingHorizontal: 16,
    paddingVertical: 16,
  },
  section: { marginTop: 16, paddingHorizontal: 16 },
  sectionTitle: { color: colors.textSecondary, fontSize: 12, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, minHeight: 48 },
  select: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    width: SELECT_WIDTH,
    height: 40,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  selectText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  options: {
    position: 'absolute',
    width: SELECT_WIDTH,
    height: MENU_HEIGHT,
    paddingVertical: MENU_PADDING,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  option: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: OPTION_HEIGHT, paddingHorizontal: 12 },
  optionText: { color: colors.text, fontSize: 14 },
  optionTextOn: { color: colors.primary, fontWeight: '700' },
  label: { color: colors.text, fontSize: 15 },
  description: { color: colors.textSecondary, fontSize: 12, marginTop: 3 },
  value: { color: colors.textSecondary, fontSize: 13, marginRight: 6 },
  footer: { color: colors.textSecondary, fontSize: 11, textAlign: 'center', marginTop: 24 },
}));
