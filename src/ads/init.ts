import { adsAvailable } from './config';

/**
 * 앱 시작 시 한 번: iOS 추적 허용 팝업(ATT) → 광고 동의(UMP, 유럽 등 해당 지역만 팝업) → SDK 초기화.
 * 실패해도 앱은 그대로 동작한다(광고 자리만 비어 보임).
 * Expo Go 에서는 모듈이 없으니 아무것도 하지 않는다(require 를 조건 안에 둬서 불러오지도 않는다).
 */
let started: Promise<void> | null = null;

export function initAds(): Promise<void> {
  if (!adsAvailable) return Promise.resolve();
  started ??= (async () => {
    try {
      const { requestTrackingPermissionsAsync } =
        require('expo-tracking-transparency') as typeof import('expo-tracking-transparency');
      await requestTrackingPermissionsAsync();
    } catch (e) {
      console.warn('[MHz] 추적 허용 요청 실패', e);
    }
    try {
      const ads =
        require('react-native-google-mobile-ads') as typeof import('react-native-google-mobile-ads');
      try {
        await ads.AdsConsent.gatherConsent();
      } catch (e) {
        console.warn('[MHz] 광고 동의 확인 실패', e);
      }
      await ads.default().initialize();
    } catch (e) {
      console.warn('[MHz] 광고 SDK 초기화 실패', e);
    }
  })();
  return started;
}
