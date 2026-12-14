/** 웹에서는 네이티브 WebView 대신 서버의 공식 퍼가기 페이지를 iframe으로 표시한다. */
export function YoutubePlayer({ url }: { url: string }) {
  return (
    <iframe
      src={url}
      title="YouTube 플레이어"
      style={{ display: 'block', width: '100%', height: '100%', border: 0, backgroundColor: '#000' }}
      allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
