import { Ionicons } from '@expo/vector-icons';
import { useState, type ReactNode } from 'react';
import { ActivityIndicator, LayoutAnimation, Pressable, StyleSheet, Text, View } from 'react-native';

import { radius } from '../theme';
import { themedStyles, useColors } from '../useTheme';

/** 누르면 본문이 펼쳐지는 한 줄 (공지사항·FAQ) */
export function AccordionItem({
  title,
  meta,
  badge,
  body,
  initiallyOpen = false,
}: {
  title: string;
  meta?: string;
  badge?: string;
  body: string;
  initiallyOpen?: boolean;
}) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(initiallyOpen);
  return (
    <View style={styles.item}>
      <Pressable
        onPress={() => {
          LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
          setOpen((v) => !v);
        }}
        style={styles.head}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
      >
        <View style={{ flex: 1 }}>
          <View style={styles.titleRow}>
            {badge ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{badge}</Text>
              </View>
            ) : null}
            <Text style={styles.title}>{title}</Text>
          </View>
          {meta ? <Text style={styles.meta}>{meta}</Text> : null}
        </View>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textSecondary} />
      </Pressable>
      {open && <Text style={styles.body}>{body}</Text>}
    </View>
  );
}

/** 목록 화면의 불러오는 중·오류·비어 있음 표시 */
export function ListState({
  loading,
  error,
  empty,
  onRetry,
  children,
}: {
  loading: boolean;
  error: string | null;
  empty: string;
  onRetry: () => void;
  children: ReactNode | null;
}) {
  const colors = useColors();
  const styles = useStyles();
  if (loading) {
    return (
      <View style={styles.state}>
        <ActivityIndicator color={colors.textSecondary} />
      </View>
    );
  }
  if (error) {
    return (
      <View style={styles.state}>
        <Text style={styles.stateText}>{error}</Text>
        <Pressable onPress={onRetry} style={styles.retry}>
          <Text style={styles.retryText}>다시 시도</Text>
        </Pressable>
      </View>
    );
  }
  if (!children) {
    return (
      <View style={styles.state}>
        <Text style={styles.stateText}>{empty}</Text>
      </View>
    );
  }
  return <>{children}</>;
}

const useStyles = themedStyles((colors) => ({
  item: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border, paddingHorizontal: 16 },
  head: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  title: { color: colors.text, fontSize: 15, fontWeight: '600', flexShrink: 1 },
  meta: { color: colors.textSecondary, fontSize: 12, marginTop: 4 },
  badge: { backgroundColor: colors.primary, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 1 },
  badgeText: { color: '#FFFFFF', fontSize: 10, fontWeight: '700' },
  body: { color: colors.textSecondary, fontSize: 14, lineHeight: 21, paddingBottom: 18 },
  state: { alignItems: 'center', paddingTop: 64, paddingHorizontal: 32, gap: 14 },
  stateText: { color: colors.textSecondary, fontSize: 14, textAlign: 'center' },
  retry: { paddingHorizontal: 18, paddingVertical: 9, borderRadius: radius.pill, backgroundColor: colors.surface },
  retryText: { color: colors.text, fontSize: 13, fontWeight: '600' },
}));
