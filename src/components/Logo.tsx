import { Image } from 'expo-image';

/**
 * 앱 로고 (M6Hz: 막대 M + 6 + Hz, 2026-12-14 막대 M 만 M6 로). 앱 아이콘과 같은 원본에서 떼어 낸 이미지(assets/logo.png)를 쓴다.
 * 로고를 바꿀 때는 scripts/make-m6-logo.py 로 아이콘과 함께 다시 만든다.
 */
const LOGO = require('../../assets/logo.png');
const RATIO = 384 / 132; // assets/logo.png 가로/세로 (scripts/make-app-icons.py 가 만든 크기)

export function BrandLogo({ height = 22 }: { height?: number }) {
  return (
    <Image
      source={LOGO}
      style={{ height, width: height * RATIO }}
      contentFit="contain"
      accessibilityLabel="M6Hz"
    />
  );
}
