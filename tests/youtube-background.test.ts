import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { YT_BACKGROUND_SCRIPT, YT_BACKGROUND_TEST, youtubeDirectEmbedUrl } from '../src/player/youtubeBackground.ts';

function run(userAgent = 'Android') {
  const on: Record<string, (e: unknown) => void> = {};
  const timers: { fn: () => void; ms: number }[] = [];
  const clock = { now: 100_000 };
  class Document { addEventListener(t: string, fn: (e: unknown) => void) { on[t] = fn; } }
  const document = new Document();
  const ctx: Record<string, unknown> = {
    Document, document, navigator: { userAgent }, Date: { now: () => clock.now }, isFinite, _lact: 1,
    setInterval: (fn: () => void, ms: number) => timers.push({ fn, ms }),
    setTimeout: (fn: () => void) => fn(),
    addEventListener: (t: string, fn: (e: unknown) => void) => { on[t] = fn; },
  };
  ctx.window = ctx;
  vm.runInNewContext(YT_BACKGROUND_SCRIPT, ctx);
  return { on, timers, clock, ctx, document: document as unknown as { hidden: boolean; visibilityState: string } };
}
const video = (over = {}) => {
  const v = { paused: true, ended: false, readyState: 4, plays: 0, play() { v.plays++; return Promise.resolve(); }, ...over };
  return v;
};

test('백그라운드 재생은 기본으로 켜져 있다', () => assert.equal(YT_BACKGROUND_TEST, true));

test('화면 상태를 보임으로 알리고 전환 이벤트를 막는다', () => {
  const { document, on } = run();
  assert.equal(document.hidden, false);
  assert.equal(document.visibilityState, 'visible');
  let stopped = false;
  on.visibilitychange({ stopImmediatePropagation: () => { stopped = true; } });
  assert.ok(stopped);
});

test('5분마다 마지막 조작 시각을 갱신한다', () => {
  const { timers, ctx, clock } = run();
  assert.equal(timers[0].ms, 300_000);
  timers[0].fn();
  assert.equal(ctx._lact, clock.now);
});

test('앱을 내린 직후 멈추면 다시 재생하고, 끝났거나 다른 이유로 멈췄으면 그대로 둔다', () => {
  const { on, clock, ctx } = run();
  const ctl = ctx.__mhzCtl as { left(): void };
  const other = video(); // 다른 앱이 음악을 틀었거나 사용자가 멈춤
  on.pause({ target: other });
  assert.equal(other.plays, 0);
  ctl.left();
  clock.now += 1000;
  const auto = video();
  on.pause({ target: auto });
  assert.equal(auto.plays, 1);
  const ended = video({ ended: true });
  on.pause({ target: ended });
  assert.equal(ended.plays, 0);
  clock.now += 5000;
  const later = video();
  on.pause({ target: later });
  assert.equal(later.plays, 0);
});

test('상태가 바뀔 때만 앱에 알린다', () => {
  const { ctx, timers } = run();
  const sent: string[] = [];
  ctx.ReactNativeWebView = { postMessage: (m: string) => sent.push(m) };
  const v = video({ paused: false, currentTime: 12.4, duration: 200 });
  const page = ctx.document as Record<string, unknown>;
  page.querySelector = () => v;
  page.getElementById = () => ({ getVideoData: () => ({}) });
  const tick = timers.find((t) => t.ms === 500)!.fn;
  tick();
  tick();
  assert.deepEqual(sent.map((m) => JSON.parse(m)), [{ type: 'mhz-yt', state: 1, time: 12, duration: 200 }]);
  v.paused = true;
  tick();
  assert.equal(JSON.parse(sent[1]).state, 2);
});

test('알림 플레이어의 일시정지는 자동 재생이 되살리지 않는다', () => {
  const { ctx, on } = run();
  const v = video({ paused: false, pause() { v.paused = true; }, currentTime: 12, duration: 200 }) as ReturnType<typeof video> & { pause(): void };
  const page = ctx.document as Record<string, unknown>;
  page.querySelector = () => v;
  page.getElementById = () => ({ getVideoData: () => ({ video_id: 'abc', title: '곡', author: '채널' }), getPlaylist: () => ['a', 'b'] });
  const ctl = ctx.__mhzCtl as { state(): unknown; pause(): void };
  assert.deepEqual({ ...(ctl.state() as object) }, { id: 'abc', title: '곡', author: '채널', t: 12, dur: 200, playing: true, list: true });
  (ctl as unknown as { left(): void }).left();
  ctl.pause();
  on.pause({ target: v });
  assert.equal(v.plays, 0);
});

test('iOS 에서는 자동 재생을 붙이지 않는다', () => assert.equal(run('iPhone').on.pause, undefined));

test('플레이어 주소', () => {
  assert.match(youtubeDirectEmbedUrl('video', 'abcdefghijk'), /embed\/abcdefghijk\?/);
  assert.match(youtubeDirectEmbedUrl('playlist', 'PLabc'), /videoseries\?list=PLabc&/);
});
