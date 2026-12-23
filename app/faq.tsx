import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getFaqs, isApiConfigured, useApi, type Faq } from '../src/api/client';
import { AccordionItem, ListState } from '../src/components/Accordion';
import { BackHeader } from '../src/components/BackHeader';
import { supportMailUrl } from '../src/support';
import { radius } from '../src/theme';
import { themedStyles } from '../src/useTheme';

/** 마이 > FAQ, 상단 도움말 아이콘 (GET /faqs, sort_order 순) */
export default function FaqScreen() {
  const styles = useStyles();
  const { data, error, loading, reload } = useApi<Faq[]>(isApiConfigured ? 'faqs' : null, getFaqs, {
    ttlMs: 10 * 60_000,
  });
  const faqs = data ?? [];

  return (
    <SafeAreaView style={styles.screen}>
      <BackHeader title="자주 묻는 질문" />
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        <ListState
          loading={loading && faqs.length === 0}
          error={faqs.length === 0 ? error : null}
          empty="아직 등록된 질문이 없어요."
          onRetry={reload}
        >
          {faqs.length > 0
            ? faqs.map((f) => <AccordionItem key={f.id} title={f.question} body={f.answer} />)
            : null}
        </ListState>

        <View style={styles.more}>
          <Text style={styles.moreText}>찾는 답이 없나요?</Text>
          <Pressable onPress={() => Linking.openURL(supportMailUrl())} style={styles.moreButton}>
            <Text style={styles.moreButtonText}>1:1 문의하기</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  more: { alignItems: 'center', marginTop: 32, gap: 10 },
  moreText: { color: colors.textSecondary, fontSize: 13 },
  moreButton: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: radius.pill, backgroundColor: colors.surface },
  moreButtonText: { color: colors.text, fontSize: 14, fontWeight: '600' },
}));
