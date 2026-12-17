import Constants from 'expo-constants';
import { Platform } from 'react-native';

/**
 * 고객 문의 메일 주소.
 * 2026-12-17 개발자 개인 메일로 임시 지정. 고객센터 주소가 생기면 여기와 public/privacy/index.html 을 같이 바꾼다.
 */
export const SUPPORT_EMAIL = 'ytkim.develop@gmail.com';

export const appVersion = Constants.expoConfig?.version ?? '-';

/** 1:1 문의 메일 작성 화면 주소. 답변에 필요한 앱 버전·기기 정보를 본문에 미리 넣는다 */
export function supportMailUrl(): string {
  const subject = '[메가헤르츠] 1:1 문의';
  const body = [
    '문의 내용을 적어 주세요.',
    '',
    '',
    '---',
    `앱 버전: ${appVersion}`,
    `기기: ${Platform.OS} ${String(Platform.Version)}`,
  ].join('\n');
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
