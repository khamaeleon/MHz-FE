import test from 'node:test';
import assert from 'node:assert/strict';
import { applyChannelOrder } from '../src/data/channelOrder.ts';

test('서버 정렬은 표시 중인 채널에만 적용하고 새 채널은 원래 순서로 뒤에 둔다', () => {
  const channels = [{ id: 'a' }, { id: 'new1' }, { id: 'b' }, { id: 'new2' }];
  assert.deepEqual(applyChannelOrder(channels, ['hidden', 'b', 'a'], (c) => c.id).map((c) => c.id), ['b', 'a', 'new1', 'new2']);
  assert.deepEqual(channels.map((c) => c.id), ['a', 'new1', 'b', 'new2']);
  assert.deepEqual(applyChannelOrder(channels, [], (c) => c.id), channels);
});
