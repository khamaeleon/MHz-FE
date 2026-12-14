#!/usr/bin/env node
/** app.json의 원본 아이콘을 기존 네이티브 프로젝트에 동기화한다. prebuild 전체를 다시 실행하지 않는다. */
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL('..', import.meta.url));
process.chdir(root);
const config = JSON.parse(readFileSync(join(root, 'app.json'), 'utf8')).expo;
const platform = process.argv[2];
if (platform && !['android', 'ios'].includes(platform)) throw new Error('사용법: node scripts/sync-app-icons.mjs [android|ios]');
if ((!platform || platform === 'android') && existsSync(join(root, 'android/app/src/main/res'))) {
  const { setIconAsync, getIcon, getAdaptiveIcon } = require('@expo/prebuild-config/build/plugins/icons/withAndroidIcons');
  await setIconAsync(root, { icon: getIcon(config), ...getAdaptiveIcon(config), isAdaptive: !!config.android?.adaptiveIcon });
  console.log('Android 설치 아이콘 동기화 완료');
}
if ((!platform || platform === 'ios') && existsSync(join(root, 'ios'))) {
  const { setIconsAsync } = require('@expo/prebuild-config/build/plugins/icons/withIosIcons');
  await setIconsAsync(config, root);
  console.log('iOS 설치 아이콘 동기화 완료');
}
