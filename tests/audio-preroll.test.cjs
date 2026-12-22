const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');

function runtime() {
  const transpile = (name) => ts.transpileModule(fs.readFileSync(new URL('../src/ads/' + name, 'file://' + __filename), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  const pure = { exports: {} };
  vm.runInNewContext(transpile('prerollSettings.ts'), { exports: pure.exports });
  let now = 100000, noFill = false;
  const players = [], requests = [];
  const slots = {
    radio: { ...pure.exports.DEFAULT_PREROLL, channels: { 'kbs-1radio': 'radio-channel-slot' } },
    music: { ...pure.exports.DEFAULT_PREROLL, minIntervalSec: 60, channels: { 'inlive-61539': 'music-channel-slot' } },
    asmr: { ...pure.exports.DEFAULT_PREROLL, minIntervalSec: 120, channels: { 'inlive-61545': 'asmr-rain-slot' } },
    youtube: { ...pure.exports.DEFAULT_PREROLL, minIntervalSec: 30, channels: { 'youtube-video-abcdefghijk': 'youtube-channel-slot' } },
  };
  const settings = {
    audioAdUrl: (slot) => 'https://ads.test/' + slot,
    getPrerollSettings: (id) => slots[pure.exports.prerollGroup(id, ['inlive-61545', 'inlive-61546'].includes(id) ? 'asmr' : undefined)],
    prerollMediaScriptNo: (id) => { const s = settings.getPrerollSettings(id); return s.channels[id] || s.mediaScriptNo; },
    getAudioAdSettings: () => ({ launch: { enabled: false } }),
  };
  const audio = { exports: {} };
  vm.runInNewContext(transpile('audioAd.ts'), {
    exports: audio.exports,
    require: (id) => {
      if (id === './prerollSettings') return pure.exports;
      if (id === './adSettings') return settings;
      if (id === './vast') return { parseVastAudio: () => noFill ? null : { mediaUrl: 'https://audio.test/ad.mp3', impressions: ['https://ads.test/impression'], durationSec: 10 } };
      if (id === 'react-native') return { Platform: { OS: 'android' }, AppState: { addEventListener() {} } };
      if (id === 'expo-audio') return {
        setAudioModeAsync: async () => {},
        createAudioPlayer: () => {
          const player = { addListener: (_, cb) => player.status = cb, play: () => player.status({ playing: true }), pause() {}, remove() {} };
          players.push(player); return player;
        },
      };
      throw new Error(id);
    },
    Date: { now: () => now }, AbortController,
    setTimeout: () => 1, clearTimeout() {},
    fetch: async (url) => { requests.push(url); return { ok: true, text: async () => '<VAST/>' }; },
  });
  return { ...audio.exports, slots, players, requests, advance: (ms) => now += ms, setNoFill: (v) => noFill = v };
}
const flush = async () => { for (let i = 0; i < 10; i++) await Promise.resolve(); };

test('실제 프리롤 경로가 그룹별 지면을 요청하고 재생 완료 후 탭 간 광고 간격을 적용한다', async () => {
  const r = runtime();
  let pending = r.playPrerollAudioAd('inlive-61539'); await flush();
  assert.equal(r.requests[0], 'https://ads.test/music-channel-slot');
  assert.equal(r.requests.filter((url) => url.endsWith('impression')).length, 1);
  r.players[0].status({ didJustFinish: true }); assert.equal(await pending, true);
  r.advance(20000);
  assert.equal(await r.playPrerollAudioAd('youtube-video-abcdefghijk'), false);
  assert.equal(r.players.length, 1);
  r.advance(10000);
  pending = r.playPrerollAudioAd('youtube-video-abcdefghijk'); await flush();
  assert.ok(r.requests.includes('https://ads.test/youtube-channel-slot'));
  r.players[1].status({ didJustFinish: true }); await pending;
  assert.equal(r.prerollAllowed('inlive-61539'), false);
});

test('광고 없음은 횟수에 포함하지 않고, 이전 화면의 취소가 새 광고를 중단하지 않는다', async () => {
  const r = runtime(); r.setNoFill(true);
  assert.equal(await r.playPrerollAudioAd('inlive-61539'), false);
  assert.equal(r.prerollAllowed('inlive-61539'), true);
  r.setNoFill(false);
  const first = r.playPrerollAudioAd('kbs-1radio'); await flush();
  const oldSession = r.getAudioAdSession(); r.stopAudioAd(oldSession); await first;
  r.advance(60000);
  const second = r.playPrerollAudioAd('youtube-video-abcdefghijk'); await flush();
  r.stopAudioAd(oldSession); assert.equal(r.currentAudioAd(), 'preroll');
  r.stopAudioAd(r.getAudioAdSession()); assert.equal(await second, true); assert.equal(r.currentAudioAd(), null);
});


test('팟캐스트 재생 시 팟캐스트 전용 지면과 간격을 사용한다', async () => {
  const r = runtime();
  const ad = r.playPrerollAudioAd('inlive-61545'); await flush();
  assert.equal(r.requests[0], 'https://ads.test/asmr-rain-slot');
  r.players[0].status({ didJustFinish: true }); await ad;
  r.advance(60000);
  assert.equal(r.prerollAllowed('inlive-61546'), false);
  assert.equal(r.prerollAllowed('inlive-61539'), true);
});
