import { Image } from 'expo-image';

import { useScheme } from '../useTheme';

/**
 * 앱 로고 (M6Hz: 막대 M + 6 + Hz, 2026-12-14 막대 M 만 M6 로). 앱 아이콘과 같은 원본에서 떼어 낸 이미지(assets/logo.png)를 쓴다.
 * 로고를 바꿀 때는 scripts/make-m6-logo.py 로 아이콘과 함께 다시 만든다.
 */
const LOGO = require('../../assets/logo.png');
// 라이트 테마용: 같은 로고에서 흰 'Hz' 만 어두운 색으로 (로고를 바꾸면 같이 다시 만든다)
const LOGO_LIGHT = require('../../assets/logo-light.png');
const RATIO = 384 / 132; // assets/logo.png 가로/세로 (scripts/make-app-icons.py 가 만든 크기)

export function BrandLogo({ height = 22 }: { height?: number }) {
  const scheme = useScheme();
  return (
    <Image
      source={scheme === 'light' ? LOGO_LIGHT : LOGO}
      style={{ height, width: height * RATIO }}
      contentFit="contain"
      accessibilityLabel="M6Hz"
    />
  );
}
