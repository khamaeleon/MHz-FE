// 실행: npm test — 서버 팟캐스트 채널 → 앱 채널 변환
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isPodcastRow, podcastToChannel, type PodcastRow } from '../src/data/podcasts.ts';

const row: PodcastRow = {
  id: 'podcast-1', category: 'economy', name: '경제 이야기', short_name: '경제', description: '설명', cover_url: null,
  source_type: 'stream', url: 'https://a.example/live.mp3', episode_title: null,
};

test('형식별 재생 방법', () => {
  assert.deepEqual(podcastToChannel(row).resolver, { type: 'url', url: row.url, format: 'progressive' });
  assert.deepEqual(podcastToChannel({ ...row, source_type: 'hls' }).resolver, { type: 'url', url: row.url });
  assert.deepEqual(podcastToChannel({ ...row, source_type: 'pls' }).resolver, { type: 'pls', url: row.url });
  const rss = podcastToChannel({ ...row, source_type: 'rss', episode_title: '3화' });
  assert.equal(rss.onDemand, true);
  assert.equal(rss.subtitle, '3화');
  assert.equal(podcastToChannel(row).onDemand, undefined);
});

test('인라이브 주소만 인라이브 채널로 본다(지금 곡을 상태 페이지에서 읽는다)', () => {
  assert.equal(podcastToChannel({ ...row, url: 'http://live01.inlive.co.kr:10020/' }).broadcaster, 'inlive');
  assert.equal(podcastToChannel({ ...row, url: 'https://evil.example/inlive.co.kr/' }).broadcaster, 'podcast');
  assert.equal(podcastToChannel({ ...row, url: 'https://inlive.co.kr.evil.example/' }).broadcaster, 'podcast');
});

test('모르는 카테고리·형식, 주소 없는 채널은 뺀다', () => {
  assert.equal(isPodcastRow(row), true);
  for (const bad of [null, {}, { ...row, category: 'sports' }, { ...row, source_type: 'x' }, { ...row, url: '' }, { ...row, url: null }]) assert.equal(isPodcastRow(bad), false);
});
