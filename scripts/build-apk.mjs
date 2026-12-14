#!/usr/bin/env node
/**
 * 버전을 넣어 Android 릴리스 APK 를 만들고 dist/ 에 저장한다 (어드민 'APK 배포' 탭에 올릴 파일).
 *
 *   npm run apk -- 1.0.9
 *
 * 1) scripts/set-version.mjs 로 버전 맞춤 — 마이 탭 '앱 버전'(app.json)·APK versionName 이 같아지고 versionCode 는 1 올림
 * 2) scripts/fix-track-player.mjs (node_modules 직접 수정 — npm install 뒤 사라지므로 매번 다시)
 * 3) ./gradlew :app:clean assembleRelease — :app:clean 은 JS 번들을 반드시 새로 만들게 하려고
 *    (서버 주소 EXPO_PUBLIC_API_URL 만 바뀌면 Gradle 이 예전 번들을 그대로 써서 다른 주소가 남을 수 있었다)
 * 4) 확인: APK 의 versionName 이 넣은 버전인지, JS 번들에 .env 의 서버 주소가 들어갔는지
 * 5) dist/mhz-<버전>-release.apk 로 복사
 *
 * 서버 주소는 .env 의 EXPO_PUBLIC_API_URL 을 쓴다(셸에 같은 이름이 있으면 그 값이 이기므로 지우고 빌드한다).
 * 서명은 디버그 키(android/app/debug.keystore) — 테스트 배포용, Play 스토어용 아님.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const version = process.argv[2]?.trim();
if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
  console.error('사용법: npm run apk -- 1.0.9  (숫자.숫자.숫자)');
  process.exit(1);
}

const fail = (msg) => {
  console.error(`\n✖ ${msg}`);
  process.exit(1);
};
const run = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: root, stdio: 'inherit', ...opts });

// .env 의 서버 주소 (빌드 결과 확인용)
const envFile = join(root, '.env');
const apiUrl = existsSync(envFile)
  ? readFileSync(envFile, 'utf8').match(/^EXPO_PUBLIC_API_URL=(.*)$/m)?.[1]?.trim().replace(/^["']|["']$/g, '')
  : undefined;
if (!apiUrl) fail('.env 에 EXPO_PUBLIC_API_URL 이 없어요');
const env = { ...process.env };
if (env.EXPO_PUBLIC_API_URL && env.EXPO_PUBLIC_API_URL !== apiUrl) {
  console.warn(`셸의 EXPO_PUBLIC_API_URL(${env.EXPO_PUBLIC_API_URL}) 은 무시하고 .env 값으로 빌드해요`);
}
delete env.EXPO_PUBLIC_API_URL;

console.log(`\n▶ 버전 ${version} · 서버 ${apiUrl}\n`);
run(process.execPath, ['scripts/set-version.mjs', version]);
run(process.execPath, ['scripts/fix-track-player.mjs']);
run(process.execPath, ['scripts/sync-app-icons.mjs', 'android']);
run('./gradlew', [':app:clean', 'assembleRelease'], { cwd: join(root, 'android'), env });

const apk = join(root, 'android/app/build/outputs/apk/release/app-release.apk');
if (!existsSync(apk)) fail(`APK 가 없어요: ${apk}`);

// 확인 1: APK 버전 (aapt2 가 있으면)
const buildTools = join(homedir(), 'Library/Android/sdk/build-tools');
const aapt2 = existsSync(buildTools)
  ? readdirSync(buildTools).sort().reverse().map((v) => join(buildTools, v, 'aapt2')).find(existsSync)
  : undefined;
if (aapt2) {
  const badging = execFileSync(aapt2, ['dump', 'badging', apk], { encoding: 'utf8' }).split('\n')[0];
  const versionName = badging.match(/versionName='([^']*)'/)?.[1];
  if (versionName !== version) fail(`APK 버전이 ${versionName} 이에요 (기대: ${version})`);
  console.log(`✔ APK ${badging.match(/versionCode='\d+'/)?.[0]} versionName='${versionName}'`);
} else {
  console.warn('aapt2 를 찾지 못해 APK 버전 확인은 건너뜀');
}

// 확인 2: JS 번들에 서버 주소가 들어갔는지
const bundle = execFileSync('unzip', ['-p', apk, 'assets/index.android.bundle'], { maxBuffer: 64 * 1024 * 1024 });
const host = new URL(apiUrl).host;
if (!bundle.includes(Buffer.from(host))) fail(`JS 번들에 서버 주소(${host})가 없어요`);
for (const local of ['10.0.2.2', 'localhost:4', '127.0.0.1:4']) {
  if (bundle.includes(Buffer.from(local))) fail(`JS 번들에 로컬 주소(${local})가 들어 있어요`);
}
console.log(`✔ 서버 주소 ${host}`);

// dist/ 에 저장
const distDir = join(root, 'dist');
mkdirSync(distDir, { recursive: true });
const out = join(distDir, `mhz-${version}-release.apk`);
copyFileSync(apk, out);
const sha = createHash('sha256').update(readFileSync(out)).digest('hex');
console.log(`\n✔ ${out}\n  ${(statSync(out).size / 1024 / 1024).toFixed(1)}MB · sha256 ${sha.slice(0, 16)}…`);
console.log(`  어드민 'APK 배포' 탭에 올릴 때 버전 칸에 ${version} 을 넣어 주세요.`);
