#!/usr/bin/env node
/**
 * 앱 버전을 한 번에 맞춘다. 마이 탭 '앱 버전'·1:1 문의 메일(app.json → Constants.expoConfig.version)과
 * APK 에 적히는 버전(android/app/build.gradle 의 versionName)이 같아지고, Android versionCode 는 1 올린다
 * (같은 versionCode 로는 기존 앱 위에 업데이트 설치가 안 된다).
 * 어드민 'APK 배포' 탭에 올릴 때 버전 칸에도 같은 번호를 넣는다.
 *
 *   node scripts/set-version.mjs 1.0.1
 *
 * android/ 는 prebuild 가 만드는 폴더라, 나중에 prebuild 를 다시 해도 app.json 의 version 으로 versionName 이 맞춰진다
 * (versionCode 는 app.json android.versionCode 에도 같이 적어 둔다).
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const version = process.argv[2]?.trim();
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('사용법: node scripts/set-version.mjs 1.0.1  (숫자.숫자.숫자)');
  process.exit(1);
}

const appJsonPath = fileURLToPath(new URL('../app.json', import.meta.url));
const gradlePath = fileURLToPath(new URL('../android/app/build.gradle', import.meta.url));

const appJson = JSON.parse(readFileSync(appJsonPath, 'utf8'));
let gradle = null;
try {
  gradle = readFileSync(gradlePath, 'utf8');
} catch {
  console.warn('android/app/build.gradle 이 없어요 (prebuild 전). app.json 만 바꿉니다.');
}

const gradleCode = gradle ? Number(gradle.match(/versionCode\s+(\d+)/)?.[1] ?? 0) : 0;
const versionCode = Math.max(gradleCode, Number(appJson.expo.android?.versionCode ?? 0)) + 1;

const before = appJson.expo.version;
appJson.expo.version = version;
appJson.expo.android = { ...appJson.expo.android, versionCode };
writeFileSync(appJsonPath, `${JSON.stringify(appJson, null, 2)}\n`);

if (gradle) {
  gradle = gradle
    .replace(/versionCode\s+\d+/, `versionCode ${versionCode}`)
    .replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
  writeFileSync(gradlePath, gradle);
}

console.log(`버전 ${before} → ${version} (Android versionCode ${versionCode})`);
