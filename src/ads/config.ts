import { isExpoGo } from '../player/env';

/**
 * AdMob 설정. 앱 ID 는 app.json(react-native-google-mobile-ads 플러그인)에 있다.
 * 단위 ID 1·2 를 어느 형식으로 만들었는지 콘솔에서 확인 못 해서, 받은 순서대로
 * 1 = 네이티브 고급형(LIVE 그리드), 2 = 배너(편성 탭)로 연결했다. 다르면 여기 두 줄만 바꾸면 된다.
 */
export const AD_UNITS = {
  liveNative: 'ca-app-pub-9915958496688455/4315506643',
  scheduleBanner: 'ca-app-pub-9915958496688455/6563938021',
};

/**
 * 광고 SDK 는 네이티브 모듈이라 Expo Go 에는 없다. Expo Go 에서는 광고 자리(플레이스홀더)만 보인다.
 * 개발 중(__DEV__)에는 구글 테스트 광고만 띄운다 — 실제 광고를 직접 보거나 누르면 계정이 정지될 수 있다.
 */
export const adsAvailable = !isExpoGo;

/** 앱 시작 시 오디오 광고 (oaple DSP, VAST 3.0). src/ads/audioAd.ts 가 쓴다. expo-audio 라 Expo Go 에서도 동작 */
export const AUDIO_AD_URL =
  'https://dsp.oaple.co.kr/audio/ad?mediaScriptNo=49003821-554a-437a-b1eb-1512a40570d1&output=xml';
export const useTestAds = __DEV__;
