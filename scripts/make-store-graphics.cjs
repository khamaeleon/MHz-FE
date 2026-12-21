#!/usr/bin/env node
/**
 * Play 스토어 등록정보 그래픽을 만든다 → assets/store/
 *   - icon-512.png        앱 아이콘 512×512 (assets/icon.png 축소)
 *   - feature-1024x500.png 그래픽 이미지 1024×500 (스플래시 오로라 배경 + 로고 + 한 줄 소개)
 *
 *   node scripts/make-store-graphics.cjs
 *
 * sharp 는 이 프로젝트 의존성이 아니라 MHz-BE/node_modules 의 것을 빌려 쓴다(옆 폴더에 MHz-BE 가 있어야 함).
 */
const path = require('path');
const fs = require('fs');
const sharp = require(path.resolve(__dirname, '../../MHz-BE/node_modules/sharp'));

const root = path.resolve(__dirname, '..');
const out = path.join(root, 'assets/store');
fs.mkdirSync(out, { recursive: true });

(async () => {
  await sharp(path.join(root, 'assets/icon.png')).resize(512, 512).png().toFile(path.join(out, 'icon-512.png'));

  const W = 1024;
  const H = 500;
  // 오로라(853×1280 세로)를 가로로 채우고 가운데를 잘라 쓴다
  const bg = await sharp(path.join(root, 'assets/splash/aurora.jpg')).resize(W, H, { fit: 'cover', position: 'centre' }).toBuffer();
  const logoW = 460;
  const logo = await sharp(path.join(root, 'assets/logo.png')).resize(logoW).png().toBuffer();
  const logoH = Math.round((logoW * 132) / 384);
  const logoTop = 150;
  const text = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
    <defs><linearGradient id="v" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#040413" stop-opacity="0.15"/>
      <stop offset="1" stop-color="#040413" stop-opacity="0.55"/>
    </linearGradient></defs>
    <rect width="${W}" height="${H}" fill="url(#v)"/>
    <text x="${W / 2}" y="${logoTop + logoH + 70}" text-anchor="middle" fill="#ffffff" fill-opacity="0.92"
      font-family="Apple SD Gothic Neo, AppleSDGothicNeo, Noto Sans KR, sans-serif" font-weight="700" font-size="34"
      letter-spacing="1">라디오, 한 앱에서 다 듣다</text>
  </svg>`);
  await sharp(bg)
    .composite([
      { input: text, top: 0, left: 0 },
      { input: logo, top: logoTop, left: Math.round((W - logoW) / 2) },
    ])
    .png()
    .toFile(path.join(out, 'feature-1024x500.png'));
  console.log('assets/store/ 에 icon-512.png, feature-1024x500.png 생성');
})();
