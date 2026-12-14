import { Linking } from 'react-native';
import { WebView } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

/** 네이티브 앱용 플레이어. 웹에서는 YoutubePlayer.web.tsx를 사용한다. */
export function YoutubePlayer({ url }: { url: string }) {
  const onNavigate = (req: ShouldStartLoadRequest) => {
    if (req.url === url || req.url.startsWith('https://www.youtube.com/embed/') || req.url === 'about:blank') return true;
    if (req.isTopFrame === false) return true;
    void Linking.openURL(req.url).catch(() => undefined);
    return false;
  };

  return (
    <WebView
      source={{ uri: url }}
      style={{ backgroundColor: '#000' }}
      allowsInlineMediaPlayback
      mediaPlaybackRequiresUserAction={false}
      allowsFullscreenVideo
      javaScriptEnabled
      domStorageEnabled
      setSupportMultipleWindows={false}
      onShouldStartLoadWithRequest={onNavigate}
    />
  );
}
