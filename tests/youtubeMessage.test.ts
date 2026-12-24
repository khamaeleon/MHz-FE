// 실행: npm test — 유튜브 퍼가기 페이지 메시지와 이전/다음
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { clockLabel, parseYoutubeMessage, seekTarget, stepItem, youtubeCommandMessage } from '../src/player/youtubeMessage.ts';

test('재생·버퍼링은 재생 중, 일시정지·끝은 멈춤', () => {
  assert.deepEqual(parseYoutubeMessage('{"type":"mhz-yt","state":1,"time":5,"duration":60}'), { playing: true, time: 5, duration: 60 });
  assert.equal(parseYoutubeMessage({ type: 'mhz-yt', state: 3 })?.playing, true);
  assert.equal(parseYoutubeMessage({ type: 'mhz-yt', state: 2 })?.playing, false);
  assert.equal(parseYoutubeMessage({ type: 'mhz-yt', state: 0 })?.playing, false);
});

test('다른 메시지는 무시하고 이상한 시간은 0', () => {
  for (const raw of ['', 'not json', '{}', null, 3, { type: 'mhz-preview', state: 1 }, { type: 'mhz-yt' }]) assert.equal(parseYoutubeMessage(raw), null);
  assert.deepEqual(parseYoutubeMessage({ type: 'mhz-yt', state: 1, time: -3, duration: NaN }), { playing: true, time: 0, duration: 0 });
});

test('이전/다음은 목록을 돌고, 목록에 없으면 처음부터', () => {
  const list = [{ id: 1 }, { id: 2 }, { id: 3 }];
  assert.equal(stepItem(list, 3, 1)?.id, 1);
  assert.equal(stepItem(list, 1, -1)?.id, 3);
  assert.equal(stepItem(list, 9, -1)?.id, 1);
  assert.equal(stepItem([], 1, 1), null);
});

test('재생 시간 표시', () => {
  assert.deepEqual([0, 65, 3600, 10234.9].map(clockLabel), ['0:00', '1:05', '1:00:00', '2:50:34']);
});

test('진행 바에서 누른 위치를 초로 바꾸고 바 밖은 양 끝으로', () => {
  assert.deepEqual([-20, 0, 50, 100, 130].map((x) => seekTarget(x, 100, 250)), [0, 0, 125, 250, 250]);
  assert.equal(seekTarget(50, 0, 250), 0);
  assert.equal(seekTarget(50, 100, 0), 0);
  assert.deepEqual(youtubeCommandMessage('seek', 125), { type: 'mhz-yt', command: 'seek', time: 125 });
});
