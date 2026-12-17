import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '../src/components/BackHeader';
import { SUPPORT_EMAIL } from '../src/support';
import { colors, radius } from '../src/theme';

/**
 * 마이 > 약관 및 정책. 앱이 실제로 하는 일(로그인 없음, 기기 저장, AdMob·시작 오디오 광고)을 바탕으로 쓴 초안.
 * 개인정보처리방침은 웹에도 같은 내용으로 게시한다: public/privacy/index.html → https://mhz.adpilot.co.kr/privacy (한쪽을 고치면 같이 고친다).
 * TODO: 출시 전 법률 검토, 운영자(사업자) 정보·시행일 확정.
 */

type Doc = { id: string; label: string; sections: { title: string; body: string }[] };

const EFFECTIVE = '2026년 12월 1일';

const DOCS: Doc[] = [
  {
    id: 'terms',
    label: '이용약관',
    sections: [
      {
        title: '제1조 (목적)',
        body: '이 약관은 메가헤르츠(이하 "서비스")를 이용하는 데 필요한 사항을 정합니다.',
      },
      {
        title: '제2조 (서비스 내용)',
        body: '서비스는 각 방송사가 인터넷으로 제공하는 라디오 방송을 한 앱에서 들을 수 있게 연결하고, 일부 채널의 편성표·선곡표를 보여 줍니다. 방송 내용과 방송 스트림은 각 방송사가 제공하며, 서비스는 이를 저장하거나 다시 배포하지 않습니다.',
      },
      {
        title: '제3조 (이용)',
        body: '서비스는 회원가입 없이 무료로 이용할 수 있으며, 서비스 운영을 위해 앱 안에 광고가 표시됩니다.',
      },
      {
        title: '제4조 (서비스 변경과 중단)',
        body: '방송사의 정책 변경, 방송사 서버 점검이나 장애, 서비스 개선 등의 사유로 일부 채널이나 기능이 예고 없이 바뀌거나 중단될 수 있습니다.',
      },
      {
        title: '제5조 (책임의 한계)',
        body: '방송 내용, 편성표·선곡표의 정확성, 방송사 사정으로 인한 재생 중단에 대해서는 각 방송사의 정보와 정책을 따릅니다. 데이터 요금은 이용자의 통신 요금제에 따라 부과됩니다.',
      },
      {
        title: '부칙',
        body: `이 약관은 ${EFFECTIVE}부터 시행합니다.`,
      },
    ],
  },
  {
    id: 'privacy',
    label: '개인정보처리방침',
    sections: [
      {
        title: '1. 수집하는 정보',
        body: '서비스는 회원가입이 없으며 이름·연락처 같은 개인정보를 직접 수집하지 않습니다. 즐겨찾기, 최근 들은 채널, 설정은 이용자의 휴대폰에만 저장되고 서버로 보내지 않습니다.',
      },
      {
        title: '2. 광고와 기기 정보',
        body: '서비스는 Google AdMob 광고와 앱 시작 시 오디오 광고를 표시합니다. 광고를 보여 주고 효과를 측정하기 위해 광고 사업자가 광고 식별자(IDFA·광고 ID), IP 주소, 기기 정보 등을 수집할 수 있습니다. iOS에서는 "앱 추적 허용"에 동의한 경우에만 광고 식별자가 맞춤 광고에 사용되며, 설정에서 언제든 바꿀 수 있습니다. Android에서는 기기 설정의 광고 메뉴에서 광고 ID를 재설정하거나 삭제할 수 있습니다.',
      },
      {
        title: '3. 서버 접속 기록',
        body: '편성표·선곡표를 받아 오는 과정에서 서버에 접속 기록(IP 주소, 접속 시각)이 남을 수 있으며, 서비스 안정성 확인 목적으로만 사용하고 일정 기간 후 삭제합니다.',
      },
      {
        title: '4. 제3자 제공',
        body: '서비스는 위 광고 사업자 외에 이용자의 정보를 다른 곳에 제공하지 않습니다.',
      },
      {
        title: '5. 정보 삭제',
        body: '휴대폰에 저장된 즐겨찾기·설정은 앱을 삭제하거나 기기 설정에서 앱 데이터를 지우면 함께 삭제됩니다. 서비스는 이용자 계정을 두지 않으므로 서버에 따로 삭제할 개인 데이터가 없습니다.',
      },
      {
        title: '6. 문의',
        body: `개인정보 관련 문의는 ${SUPPORT_EMAIL} 로 보내 주세요.`,
      },
      {
        title: '시행일',
        body: `이 방침은 ${EFFECTIVE}부터 적용됩니다.`,
      },
    ],
  },
  {
    id: 'copyright',
    label: '저작권·출처',
    sections: [
      {
        title: '방송과 프로그램 정보',
        body: '라디오 방송, 프로그램 이름·이미지, 편성표·선곡표의 저작권은 각 방송사에 있습니다(KBS, MBC, SBS, EBS, CBS, TBS, TBN, FEBC, BBS, CPBC, WBS, 국악방송, YTN, 경인방송, OBS, 국방홍보원, 아리랑국제방송). 서비스는 방송사가 공개한 정보를 그대로 보여 주며, 각 방송사의 앱이나 웹사이트에서도 같은 방송을 들을 수 있습니다.',
      },
      {
        title: '서비스와 방송사의 관계',
        body: '메가헤르츠는 각 방송사와 제휴하거나 방송사가 운영하는 서비스가 아닙니다. 방송사 이름은 채널을 구분하기 위해서만 사용합니다.',
      },
      {
        title: '권리 침해 신고',
        body: `저작권 등 권리 침해가 있다고 판단되면 ${SUPPORT_EMAIL} 로 알려 주세요. 확인 후 신속하게 조치하겠습니다.`,
      },
    ],
  },
];

export default function PoliciesScreen() {
  const [tab, setTab] = useState(DOCS[0].id);
  const doc = DOCS.find((d) => d.id === tab) ?? DOCS[0];

  return (
    <SafeAreaView style={styles.screen}>
      <BackHeader title="약관 및 정책" />
      <View style={styles.tabs}>
        {DOCS.map((d) => (
          <Pressable key={d.id} onPress={() => setTab(d.id)} style={[styles.tab, d.id === tab && styles.tabOn]}>
            <Text style={[styles.tabText, d.id === tab && styles.tabTextOn]}>{d.label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView contentContainerStyle={styles.body}>
        {doc.sections.map((s) => (
          <View key={s.title} style={styles.section}>
            <Text style={styles.title}>{s.title}</Text>
            <Text style={styles.text}>{s.body}</Text>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  tab: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface },
  tabOn: { backgroundColor: colors.primary },
  tabText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  tabTextOn: { color: colors.text },
  body: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 },
  section: { marginBottom: 20 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700', marginBottom: 6 },
  text: { color: colors.textSecondary, fontSize: 14, lineHeight: 21 },
});
