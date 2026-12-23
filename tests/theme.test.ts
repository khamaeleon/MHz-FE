// 실행: npm test — 테마 설정 해석과 색 대비
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { palettes, resolveScheme } from '../src/theme.ts';

test('저장된 값이 없거나 모르는 값이면 다크', () => {
  assert.equal(resolveScheme(undefined, 'light'), 'dark');
  assert.equal(resolveScheme('dark', 'light'), 'dark');
  assert.equal(resolveScheme('light', 'dark'), 'light');
});

test('기기 설정과 같게: 기기가 라이트일 때만 라이트', () => {
  assert.equal(resolveScheme('system', 'light'), 'light');
  assert.equal(resolveScheme('system', 'dark'), 'dark');
  assert.equal(resolveScheme('system', null), 'dark');
  assert.equal(resolveScheme('system', 'unspecified'), 'dark');
});

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};

test('두 테마 모두 글자가 배경·카드 위에서 읽힌다(4.5:1 이상)', () => {
  for (const [name, c] of Object.entries(palettes))
    for (const fg of [c.text, c.textSecondary])
      for (const bg of [c.bg, c.surface, c.surface2])
        assert.ok(contrast(fg, bg) >= 4.5, `${name} ${fg} / ${bg} = ${contrast(fg, bg).toFixed(2)}`);
});
