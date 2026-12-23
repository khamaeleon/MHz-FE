#!/usr/bin/env node
/**
 * 스토어용(production) 빌드 전에 출시하면 안 되는 설정이 남아 있는지 확인한다.
 *
 *   npm run release:check
 *
 * EAS 빌드에서는 package.json 의 eas-build-pre-install 로 자동 실행되고,
 * production·production-yt 프로필일 때만 검사한다.
 * - 유튜브 백그라운드 재생 실험이 켜져 있으면 실패. production-yt 는 일부러 켠 프로필이라 통과(2026-12-23 사용자 결정, 유튜브·Play 정책 위험 있음)
 * - AdMob 앱 ID 가 구글 테스트 ID(ca-app-pub-3940256099942544~…)면 실패
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const profile = process.env.EAS_BUILD_PROFILE;
if (profile && profile !== 'production' && profile !== 'production-yt') process.exit(0);

const appJson = JSON.parse(readFileSync(fileURLToPath(new URL('../app.json', import.meta.url)), 'utf8'));
const ads = appJson.expo.plugins.find((p) => Array.isArray(p) && p[0] === 'react-native-google-mobile-ads')?.[1] ?? {};

const TEST_PUBLISHER = 'ca-app-pub-3940256099942544';
const problems = [];
for (const key of ['androidAppId', 'iosAppId']) {
  if (!ads[key]) problems.push(`AdMob ${key} 가 비어 있어요`);
  else if (ads[key].startsWith(TEST_PUBLISHER)) problems.push(`AdMob ${key} 가 구글 테스트 ID 예요 (${ads[key]})`);
}

if (process.env.EXPO_PUBLIC_YT_BACKGROUND_TEST === '1' && profile !== 'production-yt') problems.push('유튜브 백그라운드 재생 실험(EXPO_PUBLIC_YT_BACKGROUND_TEST)이 켜져 있어요');

if (problems.length) {
  console.error('\n✖ 스토어 출시 전에 고쳐야 해요 (app.json):');
  for (const p of problems) console.error(`  - ${p}`);
  console.error('  AdMob 콘솔에서 앱(com.m6media.megahertz)을 등록하고 받은 App ID 를 넣으세요.\n');
  process.exit(1);
}
console.log('✔ 출시 설정 확인 완료');
