const dark = {
  bg: '#0E0E12',
  surface: '#1C1C22',
  surface2: '#26262E',
  border: '#2E2E36',
  primary: '#4F5BFF',
  /** 강조색(primary) 바탕 위의 글자·아이콘 — 테마와 상관없이 흰색 */
  onPrimary: '#FFFFFF',
  live: '#FF3B30',
  text: '#FFFFFF',
  textSecondary: '#8E8E98',
  /** 상단 카드·작은 재생 바의 이전/다음 아이콘 */
  control: 'rgba(255,255,255,0.85)',
  /** 마이페이지 토글 바탕: 켜짐은 회색, 원은 켜짐 메인색 primary·꺼짐 흰색 (2026-12-23 사용자 요청) */
  toggleOn: '#8E8E98',
  toggleOff: '#26262E',
  /** 종료 창 아이콘·취소 버튼 */
  accentSoft: '#282A49',
  accentSoftIcon: '#A5ACFF',
  cancelText: '#CCCCD5',
  /** 광고 자리의 'AD' 배지 */
  adBadge: 'rgba(255,255,255,0.12)',
};

export type Colors = typeof dark;

const light: Colors = {
  bg: '#F6F6F9',
  surface: '#FFFFFF',
  surface2: '#EAEAF0',
  border: '#DEDEE6',
  primary: '#4F5BFF',
  onPrimary: '#FFFFFF',
  live: '#FF3B30',
  text: '#15151A',
  textSecondary: '#62626D',
  control: '#15151A',
  toggleOn: '#62626D',
  toggleOff: '#D3D3DC',
  accentSoft: '#E7E9FF',
  accentSoftIcon: '#4F5BFF',
  cancelText: '#15151A',
  adBadge: '#EAEAF0',
};

export type Scheme = 'dark' | 'light';
/** 마이 > 디스플레이 > 테마에서 고르는 값. system = 기기 설정과 같게 */
export type ThemeSetting = Scheme | 'system';

export const palettes: Record<Scheme, Colors> = { dark, light };

/** 테마와 상관없이 늘 어두운 화면(플레이어, 이미지·영상 위)에서 쓰는 색. 나머지 화면은 src/useTheme.ts 로 읽는다 */
export const darkColors = dark;

/** 저장된 설정 → 실제 테마. 예전 버전에서 저장한 설정에는 값이 없다 → 다크 */
export function resolveScheme(setting: ThemeSetting | undefined, system: string | null | undefined): Scheme {
  if (setting === 'system') return system === 'light' ? 'light' : 'dark';
  return setting === 'light' ? 'light' : 'dark';
}

export const radius = {
  card: 12,
  box: 14,
  pill: 999,
};

export const font = {
  title: 20,
  heading: 17,
  body: 14,
  caption: 12,
};
