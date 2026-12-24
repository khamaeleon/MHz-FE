/**
 * 유튜브 백그라운드 재생: 앱을 내리거나 화면을 꺼도, 앱 안에서 다른 화면으로 가도 이어서 재생한다.
 * 유튜브 정책은 이런 재생을 금지한다(API 차단·스토어 심사 위험). 사용자가 알고 포함하기로 결정(2026-12-23).
 * 끄기: 빌드·Metro 실행 때 EXPO_PUBLIC_YT_BACKGROUND_TEST=0 → LIVE 화면에 있을 때만 재생
 *
 * 방식은 브레이브의 brave-video-bg-play(-update).js 참고 (원본 mozilla/video-bg-play, MIT).
 */
export const YT_BACKGROUND_TEST = process.env.EXPO_PUBLIC_YT_BACKGROUND_TEST !== '0';

/**
 * 퍼가기 플레이어를 최상위 페이지로 여는 주소. Android WebView 는 iframe 안에 스크립트를 넣지 못해
 * 서버의 /music/youtube/embed 페이지를 거치지 않는다(대신 Referer 헤더를 직접 준다).
 */
export function youtubeDirectEmbedUrl(kind: 'playlist' | 'video', ytId: string): string {
  const id = encodeURIComponent(ytId);
  const common = 'playsinline=1&autoplay=1&rel=0';
  return kind === 'playlist'
    ? `https://www.youtube.com/embed/videoseries?list=${id}&${common}`
    : `https://www.youtube.com/embed/${id}?${common}`;
}

export const YT_BACKGROUND_SCRIPT = `(function () {
  if (window.__mhzBg) return;
  window.__mhzBg = true;
  var ios = /iPad|iPhone|iPod/.test(navigator.userAgent);

  // 1) 화면 상태: 늘 보이는 것으로
  Object.defineProperty(Document.prototype, 'hidden', { get: function () { return false; }, configurable: true });
  Object.defineProperty(Document.prototype, 'visibilityState', { get: function () { return 'visible'; }, configurable: true });
  if (!ios) {
    window.addEventListener('visibilitychange', function (e) { e.stopImmediatePropagation(); }, true);
  }

  // 2) 사용자 활동: 5분마다 마지막 조작 시각 갱신
  setInterval(function () { if ('_lact' in window) window._lact = Date.now(); }, 5 * 60 * 1000);

  // 알림·잠금화면 플레이어용 (modules/yt-background-test 가 부른다)
  var leftAt = 0;
  var video = function () { return document.querySelector('video'); };
  var api = function () { return document.getElementById('movie_player'); };
  window.__mhzCtl = {
    state: function () {
      var v = video(), p = api();
      if (!v || !p || !p.getVideoData) return null;
      var d = p.getVideoData() || {}, list = p.getPlaylist && p.getPlaylist();
      return { id: d.video_id || '', title: d.title || '', author: d.author || '', t: v.currentTime || 0,
        dur: isFinite(v.duration) ? v.duration : 0, playing: !v.paused, list: !!(list && list.length > 1) };
    },
    play: function () { var v = video(); if (v) v.play().catch(function () {}); },
    pause: function () { leftAt = 0; var v = video(); if (v) v.pause(); },
    next: function () { var p = api(); if (p && p.nextVideo) p.nextVideo(); },
    prev: function () { var p = api(); if (p && p.previousVideo) p.previousVideo(); },
    seek: function (t) { var v = video(); if (v) v.currentTime = t; },
    // 앱을 내리는 순간·다른 화면으로 가는 순간 앱이 부른다
    left: function () { leftAt = Date.now(); }
  };

  // 앱 화면의 재생 버튼·진행 바용: 상태가 바뀌면 알린다 (src/player/youtubeMessage.ts)
  var last = '';
  setInterval(function () {
    var s = window.__mhzCtl.state();
    if (!s || !window.ReactNativeWebView) return;
    var out = JSON.stringify({ type: 'mhz-yt', state: s.playing ? 1 : 2, time: Math.floor(s.t), duration: Math.floor(s.dur) });
    if (out !== last) window.ReactNativeWebView.postMessage(last = out);
  }, 500);

  // 유튜브가 영상 위에 띄우는 제목·버튼·자막을 숨긴다(조작은 앱 버튼으로만 한다).
  // 10초 안에 재생되지 않으면 오류 안내일 수 있으니 다시 보여 준다
  var root = null, openedAt = Date.now();
  var hideUi = function () {
    if (!root && document.documentElement) {
      root = document.documentElement;
      var css = document.createElement('style');
      css.textContent = '.mhz-clean #player-controls, .mhz-clean #movie_player > :not(.html5-video-container):not(.ytp-error) { visibility: hidden !important; opacity: 0 !important; }' +
        '.mhz-clean #player-controls * { visibility: hidden !important; }';
      root.appendChild(css);
    }
    if (!root) return;
    var v = video();
    root.classList.toggle('mhz-clean', !!(v && v.currentTime > 0) || Date.now() - openedAt < 10000);
  };
  hideUi();
  document.addEventListener('readystatechange', hideUi);
  setInterval(hideUi, 500);

  // 3) 앱을 내린 직후에 멈추면 다시 재생 (iOS 제외). 그 밖의 멈춤은 그대로 둔다 —
  //    다른 앱이 음악을 틀거나 전화가 와서 멈춘 것을 되살리면 소리가 겹친다
  if (ios) return;
  document.addEventListener('pause', function (e) {
    var v = e.target;
    if (Date.now() - leftAt > 5000) return;
    setTimeout(function () {
      if (v.paused && !v.ended && v.readyState >= 2) v.play().catch(function () {});
    }, 250);
  }, true);
})();
true;`;
