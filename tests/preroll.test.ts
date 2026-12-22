import test from 'node:test';
import assert from 'node:assert/strict';
import { canPlayPreroll, parsePreroll, prerollGroup, youtubeAdChannelId } from '../src/ads/prerollSettings.ts';

test('라디오·뮤직·유튜브 광고 그룹과 안정적인 채널 식별자', () => {
  assert.equal(prerollGroup('kbs-1radio'), 'radio');
  assert.equal(prerollGroup('inlive-61539'), 'music');
  assert.equal(prerollGroup('inlive-live-station1'), 'music');
  assert.equal(prerollGroup(youtubeAdChannelId('playlist', 'PLabcdef')), 'youtube');
  assert.notEqual(youtubeAdChannelId('video', 'abcdefghijk'), youtubeAdChannelId('playlist', 'abcdefghijk'));
});

test('채널별 지면과 빈 값·잘못된 설정의 기본값 처리', () => {
  const result = parsePreroll({ enabled: false, media_script_no: ' default ', min_interval_sec: 90, channels: { a: ' slot ', b: '', c: 'bad!' } });
  assert.deepEqual(result, { enabled: false, mediaScriptNo: 'default', minIntervalSec: 90, channels: { a: 'slot' } });
  for (const sec of [-1, 1.5, 86401, '10', NaN]) assert.equal(parsePreroll({ min_interval_sec: sec }).minIntervalSec, 10);
});

test('다른 탭에서 광고를 들어도 목적지 탭의 횟수 제한을 적용한다', () => {
  const radio = parsePreroll({ min_interval_sec: 10 });
  const music = parsePreroll({ min_interval_sec: 60 });
  const youtube = parsePreroll({ min_interval_sec: 30 });
  const endedAt = 100000;
  assert.equal(canPlayPreroll(radio, endedAt, 120000), true);
  assert.equal(canPlayPreroll(music, endedAt, 120000), false);
  assert.equal(canPlayPreroll(youtube, endedAt, 130000), true);
  assert.equal(canPlayPreroll(music, 0, 1000), true);
  assert.equal(canPlayPreroll({ ...music, minIntervalSec: 0 }, endedAt, endedAt), true);
  assert.equal(canPlayPreroll({ ...music, enabled: false }, 0, 100000), false);
});


test('팟캐스트는 뮤직 카테고리만 뮤직 광고, 나머지는 별도 광고 그룹·횟수 제한을 사용한다', () => {
  for (const category of ['economy', 'drama', 'novel', 'ebook', 'asmr']) assert.equal(prerollGroup('podcast-1', category), 'asmr');
  assert.equal(prerollGroup('podcast-1', 'music'), 'music');
  assert.equal(prerollGroup('inlive-61545', 'asmr'), 'asmr');
  assert.equal(prerollGroup('inlive-61539'), 'music');
  const asmr = parsePreroll({ min_interval_sec: 120 });
  const music = parsePreroll({ min_interval_sec: 10 });
  assert.equal(canPlayPreroll(asmr, 100000, 130000), false);
  assert.equal(canPlayPreroll(music, 100000, 130000), true);
});
