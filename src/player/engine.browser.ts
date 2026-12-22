import type Hls from 'hls.js';
import { create } from 'zustand';

import { getStreamUrl } from '../api/stream';
import { streamFormat } from '../data/channels';
import type { Engine, PlaybackStatus } from './types';

/**
 * 웹(브라우저) 엔진: HTML <audio> + hls.js.
 * 사파리는 HLS 를 <audio> 로 바로 재생하고, 크롬·파이어폭스·엣지는 hls.js(MSE)로 재생한다.
 * MP3·AAC 같은 일반 스트림(progressive)은 <audio> 로 바로.
 * 잠금화면·미디어 키는 Media Session API 로 제목·이미지만 넣는다(재생·일시정지는 브라우저가 <audio> 에 직접 한다).
 *
 * 파일 이름에 '.web' 을 붙이지 않는다(CLAUDE.md). engine.ts 가 웹일 때만 불러오고,
 * hls.js 는 metro.config.js 가 웹이 아닌 빌드에서 빈 모듈로 바꾼다.
 */

const useStatusStore = create<PlaybackStatus>(() => ({ isPlaying: false, isBuffering: false }));
const setStatus = (next: Partial<PlaybackStatus>) => {
  const prev = useStatusStore.getState();
  if (
    (next.isPlaying ?? prev.isPlaying) !== prev.isPlaying ||
    (next.isBuffering ?? prev.isBuffering) !== prev.isBuffering
  ) {
    useStatusStore.setState(next);
  }
};

let audio: HTMLAudioElement | null = null;
let hls: Hls | null = null;
let currentChannelId: string | null = null;

function getAudio(): HTMLAudioElement {
  if (audio) return audio;
  const el = new Audio();
  el.preload = 'none';
  el.addEventListener('playing', () => setStatus({ isPlaying: true, isBuffering: false }));
  el.addEventListener('waiting', () => setStatus({ isBuffering: true }));
  el.addEventListener('pause', () => setStatus({ isPlaying: false, isBuffering: false }));
  el.addEventListener('error', () => setStatus({ isPlaying: false, isBuffering: false }));
  audio = el;
  return el;
}

function detach() {
  hls?.destroy();
  hls = null;
  if (audio) {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }
}

/** 브라우저가 HLS 를 <audio> 로 바로 재생할 수 있는지 (사파리·iOS) */
function nativeHls(el: HTMLAudioElement) {
  return el.canPlayType('application/vnd.apple.mpegurl') !== '';
}

async function attachHls(el: HTMLAudioElement, url: string) {
  const { default: HlsClass } = (await import('hls.js')) as { default: typeof Hls };
  if (!HlsClass.isSupported()) throw new Error('이 브라우저는 라디오 재생(HLS)을 지원하지 않아요');
  const h = new HlsClass({ lowLatencyMode: false });
  let recovered = false;
  h.on(HlsClass.Events.ERROR, (_evt, data) => {
    if (!data.fatal) return;
    // 한 번은 되살려 보고, 또 나면 멈춘다(라이브라 다시 누르면 새 주소로 붙는다)
    if (!recovered && data.type === HlsClass.ErrorTypes.MEDIA_ERROR) {
      recovered = true;
      h.recoverMediaError();
      return;
    }
    if (!recovered && data.type === HlsClass.ErrorTypes.NETWORK_ERROR) {
      recovered = true;
      h.startLoad();
      return;
    }
    console.warn('[MHz] HLS 재생 오류', data.details);
    detach();
    setStatus({ isPlaying: false, isBuffering: false });
  });
  h.loadSource(url);
  h.attachMedia(el);
  hls = h;
}

const engine: Engine = {
  async setup() {},

  async play(channel, isLatest) {
    const url = await getStreamUrl(channel);
    if (!isLatest()) return;
    const el = getAudio();
    detach();
    currentChannelId = channel.id;
    setStatus({ isBuffering: true });

    if (streamFormat(channel) === 'hls' && !nativeHls(el)) {
      await attachHls(el, url);
      if (!isLatest()) return;
    } else {
      el.src = url;
    }

    try {
      await el.play();
    } catch (e) {
      // 사용자가 화면을 누르기 전에는 브라우저가 소리를 막는다(자동 재생). 오류 대신 '재생 전' 상태로 둔다
      if (e instanceof DOMException && e.name === 'NotAllowedError') {
        setStatus({ isPlaying: false, isBuffering: false });
        return;
      }
      // 다른 채널로 바뀌면서 끊긴 경우
      if (e instanceof DOMException && e.name === 'AbortError') return;
      setStatus({ isPlaying: false, isBuffering: false });
      throw new Error('방송을 재생하지 못했어요');
    }
  },

  async pause() {
    audio?.pause();
  },

  async resume(channelId) {
    if (!audio?.src || !audio.paused || audio.ended || currentChannelId !== channelId) return false;
    await audio.play();
    return true;
  },

  async stop() {
    detach();
    setStatus({ isPlaying: false, isBuffering: false });
  },

  async setVolume(volume) {
    getAudio().volume = Math.min(1, Math.max(0, volume));
  },

  async isActive() {
    return !!audio && !audio.paused;
  },

  async setNowPlaying(info) {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator)) return;
    if (currentChannelId && info.channelId !== currentChannelId) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: info.title,
      artist: info.artist,
      artwork: info.artworkUrl ? [{ src: info.artworkUrl, sizes: '600x600', type: 'image/jpeg' }] : [],
    });
  },

  useStatus() {
    const isPlaying = useStatusStore((s) => s.isPlaying);
    const isBuffering = useStatusStore((s) => s.isBuffering);
    return { isPlaying, isBuffering };
  },
};

export default engine;
