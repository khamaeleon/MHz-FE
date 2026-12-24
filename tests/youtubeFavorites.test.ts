// 실행: npm test — 유튜브 즐겨찾기 id
import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { YoutubeItem } from '../src/api/youtube.ts';
import { findYoutubeFavorite, isYoutubeFavorite, youtubeFavoriteId } from '../src/data/youtubeFavorites.ts';

const item: YoutubeItem = { id: 9, kind: 'video', yt_id: 'zfa_KwYEUms', title: 'AI', channel_title: null, thumbnail_url: null };

test('어드민에서 다시 등록해 번호가 바뀌어도 즐겨찾기가 이어진다', () => {
  const saved = youtubeFavoriteId(item);
  assert.equal(findYoutubeFavorite(saved, [{ ...item, id: 77 }])?.id, 77);
});

test('목록에서 빠진 항목과 다른 채널은 찾지 않는다', () => {
  assert.equal(findYoutubeFavorite(youtubeFavoriteId(item), []), undefined);
  for (const id of ['kbs-1radio', 'inlive-10020', 'inlive-live-yt', 'podcast-1']) {
    assert.equal(isYoutubeFavorite(id), false);
    assert.equal(findYoutubeFavorite(id, [item]), undefined);
  }
});
