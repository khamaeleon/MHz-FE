import { Ionicons } from '@expo/vector-icons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { themedStyles, useColors } from '../useTheme';
import { BrandLogo } from './Logo';

/** 홈 종료 확인. Android 뒤로가기와 배경 터치는 취소로 처리한다. */
export function ExitDialog({ visible, onCancel, onExit }: {
  visible: boolean;
  onCancel: () => void;
  onExit: () => void;
}) {
  const colors = useColors();
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onCancel}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onCancel} accessibilityRole="button" accessibilityLabel="종료 취소" />
        <View style={styles.dialog} accessibilityViewIsModal>
          <View style={styles.header}>
            <BrandLogo height={23} />
            <Pressable onPress={onCancel} style={styles.close} accessibilityRole="button" accessibilityLabel="닫기">
              <Ionicons name="close" size={21} color={colors.textSecondary} />
            </Pressable>
          </View>
          <View style={styles.icon}><Ionicons name="power-outline" size={29} color={colors.accentSoftIcon} /></View>
          <Text accessibilityRole="header" style={styles.title}>앱을 종료할까요?</Text>
          <Text style={styles.description}>재생 중인 방송도 함께 종료돼요.</Text>
          <View style={styles.actions}>
            <Pressable onPress={onCancel} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.cancel, pressed && styles.pressed]}>
              <Text style={styles.cancelText}>취소</Text>
            </Pressable>
            <Pressable onPress={onExit} accessibilityRole="button" style={({ pressed }) => [styles.button, styles.confirm, pressed && styles.pressed]}>
              <Text style={styles.confirmText}>종료하기</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedStyles((colors) => ({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.72)' },
  dialog: { width: '100%', maxWidth: 360, padding: 24, borderRadius: 24, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOffset: { width: 0, height: 12 }, shadowOpacity: 0.4, shadowRadius: 24, elevation: 24 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  close: { width: 44, height: 44, marginRight: -10, marginVertical: -10, alignItems: 'center', justifyContent: 'center' },
  icon: { width: 58, height: 58, borderRadius: 19, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 18 },
  title: { color: colors.text, fontSize: 21, fontWeight: '700', textAlign: 'center', lineHeight: 30 },
  description: { color: colors.textSecondary, fontSize: 14, lineHeight: 22, marginTop: 8, textAlign: 'center' },
  actions: { flexDirection: 'row', gap: 10, marginTop: 28 },
  button: { flex: 1, minHeight: 50, paddingHorizontal: 12, paddingVertical: 14, borderRadius: 13, justifyContent: 'center', alignItems: 'center' },
  cancel: { backgroundColor: colors.surface2, borderWidth: 1, borderColor: colors.border },
  confirm: { backgroundColor: colors.primary },
  cancelText: { color: colors.cancelText, fontSize: 15, fontWeight: '600' },
  confirmText: { color: colors.onPrimary, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.75 },
}));
