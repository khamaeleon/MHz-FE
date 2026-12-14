import { Platform, TurboModuleRegistry } from 'react-native';

import { isExpoGo } from '../player/env';

/**
 * AdMob 설정. 앱 ID 는 app.json(react-native-google-mobile-ads 플러그인)에 있다.
 * AD_UNITS 는 기본값이고, 서버 /config 의 admob_units(어드민 페이지)가 있으면 그 값을 쓴다(adSettings.ts).
 * 단위 ID 1·2 를 어느 형식으로 만들었는지 콘솔에서 확인 못 해서, 받은 순서대로
 * 1 = 네이티브 고급형(LIVE 그리드), 2 = 배너(편성 탭)로 연결했다. 다르면 여기 두 줄만 바꾸면 된다.
 */
export const AD_UNITS = {
  liveNative: 'ca-app-pub-9915958496688455/4704201060',
  scheduleBanner: 'ca-app-pub-9915958496688455/1456125156',
};

/**
 * 광고 SDK 는 네이티브 모듈이라 Expo Go 에는 없다. Expo Go 에서는 광고 자리(플레이스홀더)만 보인다.
 * 개발 중(__DEV__)에는 구글 테스트 광고만 띄운다 — 실제 광고를 직접 보거나 누르면 계정이 정지될 수 있다.
 */
// Expo Go 판별만으로는 부족하다 — 광고 SDK 를 넣기 전에 만든 개발 빌드나 Expo Go 판별이 빗나간 경우에도
// 모듈이 없으면 AdMobViews 를 불러오는 순간 'RNGoogleMobileAdsModule could not be found' 오류가 났다(2026-12-10).
// 그래서 네이티브 모듈이 실제로 들어 있는지도 확인한다.
// 웹에는 TurboModuleRegistry 가 없고 AdMob 도 없다.
export const adsAvailable =
  Platform.OS !== 'web' && !isExpoGo && TurboModuleRegistry.get('RNGoogleMobileAdsModule') != null;

/** 오디오 광고(oaple, 시작 광고·채널 재생 전 광고)의 지면 ID·횟수 제한은 adSettings.ts */
export const useTestAds = __DEV__;
