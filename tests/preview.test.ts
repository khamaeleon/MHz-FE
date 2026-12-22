// 실행: npm test — 어드민 미리보기 모드 주소·메시지 해석
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parsePreview, parsePreviewMessage } from '../src/previewParams.ts';

test('preview=1 과 group 을 읽는다', () => {
  assert.deepEqual(parsePreview('?preview=1&group=music'), { enabled: true, group: 'music' });
  assert.deepEqual(parsePreview('?preview=1&group=podcast'), { enabled: true, group: 'podcast' });
  assert.deepEqual(parsePreview('?preview=1&group=xx'), { enabled: true, group: null });
  assert.deepEqual(parsePreview('?preview=1'), { enabled: true, group: null });
  assert.deepEqual(parsePreview('?group=ai'), { enabled: false, group: null });
  assert.deepEqual(parsePreview(''), { enabled: false, group: null });
});

test('어드민 주소에서 온 올바른 메시지만 받는다', () => {
  const A = 'https://mhz.api.adpilot.co.kr';
  assert.equal(parsePreviewMessage({ type: 'mhz-preview', group: 'ai' }, A, A), 'ai');
  assert.equal(parsePreviewMessage({ type: 'mhz-preview', group: 'ai' }, 'https://evil.example', A), null);
  assert.equal(parsePreviewMessage({ type: 'mhz-preview', group: 1 }, A, A), null);
  assert.equal(parsePreviewMessage({ type: 'other', group: 'radio' }, A, A), null);
  assert.equal(parsePreviewMessage('x', A, A), null);
  assert.equal(parsePreviewMessage(null, A, A), null);
});
