const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

/**
 * 웹 빌드에서만 앱 전용 네이티브 패키지를 빈 모듈로 바꾼다.
 * Metro 는 조건문 안의 require 도 번들에 넣기 때문에, 이렇게 하지 않으면 웹 번들이 깨진다
 * (track-player 의 웹 코드가 설치되지 않은 shaka-player 를 찾음).
 * iOS·Android 는 platform 이 'web' 이 아니므로 기본 해석 그대로다.
 */
const NATIVE_ONLY = ['react-native-track-player', 'react-native-google-mobile-ads'];

/** 반대로 웹에서만 쓰는 패키지는 iOS·Android 번들에서 뺀다(engine.browser.ts 의 hls.js) */
const WEB_ONLY = ['hls.js'];

const matches = (list, name) => list.some((m) => name === m || name.startsWith(`${m}/`));

config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (platform === 'web' ? matches(NATIVE_ONLY, moduleName) : matches(WEB_ONLY, moduleName)) {
    return { type: 'empty' };
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;
