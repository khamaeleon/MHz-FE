import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

/** 마이 탭에서 들어가는 하위 화면(즐겨찾기·공지사항·FAQ·약관)의 뒤로 가기 헤더 */
export function BackHeader({ title, onBack = () => router.back() }: { title: string; onBack?: () => void }) {
  return (
    <View style={styles.header}>
      <Pressable hitSlop={10} onPress={onBack} accessibilityRole="button" accessibilityLabel="뒤로">
        <Ionicons name="chevron-back" size={22} color={colors.text} />
      </Pressable>
      <Text style={styles.title}>{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 52, gap: 8 },
  title: { color: colors.text, fontSize: 17, fontWeight: '700' },
});
