import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getNotices, isApiConfigured, useApi, type Notice } from '../../src/api/client';
import { AccordionItem, ListState } from '../../src/components/Accordion';
import { useBottomBarSpace } from '../../src/components/BottomBar';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { colors } from '../../src/theme';

/** 'YYYY.MM.DD' (KST) */
function kstDay(iso: string) {
  return new Date(Date.parse(iso) + 9 * 3600_000).toISOString().slice(0, 10).replaceAll('-', '.');
}

/** 공지사항 메뉴 (GET /notices: 고정 공지 먼저, 최신순). 맨 위 공지는 펼친 채로 보여 준다. 2026-12-14 마이 하위 화면 → 메뉴로 */
export default function NoticesScreen() {
  const bottomSpace = useBottomBarSpace();
  const { data, error, loading, reload } = useApi<Notice[]>(isApiConfigured ? 'notices' : null, getNotices, {
    ttlMs: 5 * 60_000,
  });
  const notices = data ?? [];

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader title="공지사항" />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomSpace }}>
        <ListState
          loading={loading && notices.length === 0}
          error={notices.length === 0 ? error : null}
          empty="아직 공지사항이 없어요."
          onRetry={reload}
        >
          {notices.length > 0
            ? notices.map((n, i) => (
                <AccordionItem
                  key={n.id}
                  title={n.title}
                  meta={kstDay(n.published_at)}
                  badge={n.is_pinned ? '공지' : undefined}
                  body={n.body}
                  initiallyOpen={i === 0}
                />
              ))
            : null}
        </ListState>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
});
