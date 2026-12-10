// 실행: npm test (node --test, Node 23.6+ 는 TypeScript 를 그대로 읽는다)
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { parsePls, parseShoutcast7, statusUrl } from '../src/music/shoutcast.ts';

test('7.html 에서 청취자 수와 지금 곡을 꺼낸다', () => {
  const html = '<HTML><meta http-equiv="Pragma" content="no-cache"></head><body>31,1,33,1000,11,128,XIA(준수) - 기억의 숲</body></html>';
  assert.deepEqual(parseShoutcast7(html), { listeners: 31, song: 'XIA(준수) - 기억의 숲' });
});

test('곡 제목에 쉼표가 있어도 끝까지 이어 붙인다', () => {
  const html = '<body>43,1,52,1000,3,128,Hugo Reyne - Recorder Concerto in D Minor, RV 565: Largo</body>';
  assert.equal(parseShoutcast7(html)?.song, 'Hugo Reyne - Recorder Concerto in D Minor, RV 565: Largo');
});

test('HTML 엔티티를 풀어 준다', () => {
  assert.equal(parseShoutcast7('<body>1,1,1,1000,1,128,Tom &amp; Jerry &#39;Hi&#39;</body>')?.song, "Tom & Jerry 'Hi'");
});

test('방송이 내려갔거나(상태 0) 형식이 다르면 null', () => {
  assert.equal(parseShoutcast7('<body>0,0,3,1000,0,128,</body>'), null);
  assert.equal(parseShoutcast7('<html>Not found</html>'), null);
  assert.equal(parseShoutcast7(''), null);
});

test('곡 제목이 비어 있으면 song 은 null', () => {
  assert.deepEqual(parseShoutcast7('<body>5,1,5,1000,2,128,</body>'), { listeners: 5, song: null });
});

test('스트림 주소에서 상태 페이지 주소를 만든다', () => {
  assert.equal(statusUrl('http://live01.inlive.co.kr:10040/'), 'http://live01.inlive.co.kr:10040/7.html');
  assert.equal(statusUrl('http://live01.inlive.co.kr:10040'), 'http://live01.inlive.co.kr:10040/7.html');
});

test('PLS 재생 목록에서 첫 스트림 주소를 꺼낸다 (끝에 / 를 붙인다)', () => {
  const pls = '[playlist]\r\nNumberofentries=1\r\nFile1=http://pb1.inlive.co.kr:10090\r\nTitle1=방송\r\nLength1=-1\r\nVersion=2\r\n';
  assert.equal(parsePls(pls), 'http://pb1.inlive.co.kr:10090/');
  assert.equal(parsePls('[playlist]\nNumberOfEntries=1\nFile1=http://live01.inlive.co.kr:10040/\n'), 'http://live01.inlive.co.kr:10040/');
});

test('PLS 에 주소가 없거나 http(s) 가 아니면 null', () => {
  assert.equal(parsePls('<html>error</html>'), null);
  assert.equal(parsePls('[playlist]\nFile1=ftp://x/y\n'), null);
});
