import { useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { getNotices, isApiConfigured, useApi, type Notice } from '../../src/api/client';
import { AccordionItem, ListState } from '../../src/components/Accordion';
import { useBottomBarSpace } from '../../src/components/BottomBar';
import { ScreenHeader } from '../../src/components/ScreenHeader';
import { colors } from '../../src/theme';

/** 공지 날짜는 기기 시간대와 관계없이 한국 시간으로 표시한다. */
function kstDay(iso: string) {
  const time = Date.parse(iso);
  return Number.isFinite(time)
    ? new Date(time + 9 * 3600_000).toISOString().slice(0, 10).replaceAll('-', '.')
    : '';
}

/** FAQ와 같은 아코디언 목록. 중요 공지를 먼저, 그 안에서는 최신순으로 표시한다. */
export default function NoticesScreen() {
  const bottomSpace = useBottomBarSpace();
  const { data, error, loading, reload } = useApi<Notice[]>(isApiConfigured ? 'notices' : null, getNotices, {
    ttlMs: 0,
  });
  useFocusEffect(useCallback(() => {
    if (isApiConfigured) void reload();
    // reload は毎レンダー作り直されるため、画面に戻ったときだけ実行する。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []));
  const notices = [...(data ?? [])].sort((a, b) =>
    Number(b.is_pinned) - Number(a.is_pinned) || Date.parse(b.published_at) - Date.parse(a.published_at),
  );

  return (
    <SafeAreaView edges={['top']} style={styles.screen}>
      <ScreenHeader title="공지사항" />
      <ScrollView contentContainerStyle={{ paddingBottom: bottomSpace + 16 }}>
        <ListState
          loading={loading && notices.length === 0}
          error={notices.length === 0 ? (isApiConfigured ? error : '공지사항 서버에 연결할 수 없어요.') : null}
          empty="아직 등록된 공지사항이 없어요."
          onRetry={reload}
        >
          {notices.length > 0 ? notices.map((notice) => (
            <AccordionItem
              key={notice.id}
              title={notice.title}
              meta={kstDay(notice.published_at)}
              badge={notice.is_pinned ? '중요' : undefined}
              body={notice.body}
            />
          )) : null}
        </ListState>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
});
