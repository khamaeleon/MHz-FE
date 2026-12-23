import { useEffect, useRef } from 'react';

import { parseYoutubeMessage, youtubeCommandMessage, type YoutubeStatus } from '../player/youtubeMessage';
import { registerYoutubePlayer } from '../player/youtubeSession';

/** 웹에서는 네이티브 WebView 대신 서버의 공식 퍼가기 페이지를 iframe으로 표시한다. */
export function YoutubePlayer({ url, onStatus }: { url: string; onStatus?: (status: YoutubeStatus) => void }) {
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!onStatus) return;
    const onMessage = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const status = parseYoutubeMessage(e.data);
      if (status) onStatus(status);
    };
    window.addEventListener('message', onMessage);
    const unregister = registerYoutubePlayer((command) =>
      frame.current?.contentWindow?.postMessage(youtubeCommandMessage(command), new URL(url).origin),
    );
    return () => {
      window.removeEventListener('message', onMessage);
      unregister();
    };
  }, [url, onStatus]);

  return (
    <iframe
      ref={frame}
      src={url}
      title="YouTube 플레이어"
      style={{ display: 'block', width: '100%', height: '100%', border: 0, backgroundColor: '#000' }}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
