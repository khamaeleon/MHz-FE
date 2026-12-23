import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackHeader } from '../src/components/BackHeader';
import { SUPPORT_EMAIL } from '../src/support';
import { radius } from '../src/theme';
import { themedStyles } from '../src/useTheme';

/**
 * 마이 > 약관 및 정책. 앱이 실제로 하는 일(로그인 없음, 기기 저장, AdMob·시작 오디오 광고)을 바탕으로 쓴 초안.
 * 개인정보처리방침은 웹에도 같은 내용으로 게시한다: public/privacy/index.html → https://mhz.adpilot.co.kr/privacy (한쪽을 고치면 같이 고친다).
 * 운영자는 M6Media (2026-12-23). TODO: 출시 전 법률 검토.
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
        title: '1. 운영자',
        body: '메가헤르츠(이하 "서비스")는 M6Media(사업자등록번호 160-81-03254)가 운영합니다. 회사 정보는 https://m6media.adpilot.co.kr 에서 볼 수 있습니다.',
      },
      {
        title: '2. 수집하는 정보',
        body: '서비스는 회원가입이 없으며 이름·연락처 같은 개인정보를 직접 수집하지 않습니다. 즐겨찾기, 최근 들은 채널, 설정은 이용자의 휴대폰에만 저장되고 서버로 보내지 않습니다. 이용자가 문의 메일을 보내면 메일 주소와 문의 내용, 앱 버전, 기기 운영체제 정보를 답변하는 데 사용합니다.',
      },
      {
        title: '3. 광고와 기기 정보',
        body: '서비스는 Google AdMob 광고와 오디오 광고(oaple)를 앱 시작 시와 채널 재생 전 등에 제공합니다. 광고를 보여 주고 효과를 측정하며 부정 이용을 막기 위해 광고 사업자가 광고 식별자(IDFA·광고 ID), IP 주소와 이를 바탕으로 추정한 대략적인 위치, 기기 정보, 광고를 보거나 누른 기록, 앱 오류·성능 정보를 수집할 수 있습니다. iOS에서는 "앱 추적 허용"에 동의한 경우에만 광고 식별자가 맞춤 광고에 사용되며, 설정에서 언제든 바꿀 수 있습니다. Android에서는 기기 설정의 광고 메뉴에서 광고 ID를 재설정하거나 삭제할 수 있습니다. Google의 정보 이용 방식은 https://policies.google.com/privacy 에서 볼 수 있습니다.',
      },
      {
        title: '4. 유튜브 콘텐츠',
        body: '서비스의 일부 음악 콘텐츠는 YouTube API 서비스와 유튜브 플레이어로 제공됩니다. 유튜브 콘텐츠를 열면 Google이 IP 주소, 기기 정보, 쿠키, 시청 기록 등을 수집할 수 있습니다. 서비스는 이용자의 유튜브 계정 정보에 접근하지 않습니다. 유튜브 콘텐츠를 이용할 때는 YouTube 서비스 약관(https://www.youtube.com/t/terms)과 Google 개인정보처리방침(https://policies.google.com/privacy)이 적용됩니다.',
      },
      {
        title: '5. 방송 재생과 외부 서버 연결',
        body: '라디오, 인라이브(inlive.co.kr) 음악·개인 방송, 팟캐스트를 재생하면 휴대폰이 해당 방송사나 콘텐츠 제공자의 서버에 직접 연결됩니다. 이때 IP 주소, 접속 시각, 기기·앱 종류 같은 접속 정보가 그 서버에 전달되며, 각 제공자의 정책에 따라 처리됩니다. 인라이브 방송 일부는 암호화되지 않은 연결(http)로 재생됩니다.',
      },
      {
        title: '6. 서버 접속 기록',
        body: '채널 목록, 편성표·선곡표, 검색 결과 등을 받아 오는 과정에서 서비스 서버에 접속 기록(IP 주소, 접속 시각, 요청한 주소와 검색어)이 남을 수 있습니다. 이 기록은 서비스 안정성 확인 목적으로만 사용하고 일정 기간 후 삭제합니다.',
      },
      {
        title: '7. 제3자 제공',
        body: '서비스는 위에서 설명한 광고 사업자, Google(유튜브), 방송·콘텐츠 제공자에게 전달되는 정보 외에 이용자의 정보를 다른 곳에 제공하거나 판매하지 않습니다. 법령에 따라 요구되는 경우는 예외로 합니다.',
      },
      {
        title: '8. 정보 삭제',
        body: '휴대폰에 저장된 즐겨찾기·설정은 앱을 삭제하거나 기기 설정에서 앱 데이터를 지우면 함께 삭제됩니다. 서비스는 이용자 계정을 두지 않습니다. 문의 메일 등 이용자가 보낸 정보의 삭제를 원하면 아래 연락처로 요청해 주세요.',
      },
      {
        title: '9. 문의',
        body: `개인정보 관련 문의와 요청은 M6Media(${SUPPORT_EMAIL})로 보내 주세요.`,
      },
      {
        title: '10. 시행일과 변경',
        body: '이 방침은 2026년 12월 23일부터 적용됩니다. 내용이 바뀌면 앱의 약관 및 정책 화면과 이 방침을 게시한 웹페이지에서 알립니다.',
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
  const styles = useStyles();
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

const useStyles = themedStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  tabs: { flexDirection: 'row', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  tab: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: radius.pill, backgroundColor: colors.surface },
  tabOn: { backgroundColor: colors.primary },
  tabText: { color: colors.textSecondary, fontSize: 13, fontWeight: '600' },
  tabTextOn: { color: colors.onPrimary },
  body: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 },
  section: { marginBottom: 20 },
  title: { color: colors.text, fontSize: 15, fontWeight: '700', marginBottom: 6 },
  text: { color: colors.textSecondary, fontSize: 14, lineHeight: 21 },
}));
