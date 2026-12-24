import { requireNativeView, requireOptionalNativeModule } from 'expo';
import { useEffect, useRef, type ComponentType } from 'react';
import { Linking, type ViewProps } from 'react-native';
import { WebView } from 'react-native-webview';
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes';

import { API_URL } from '../api/client';
import { YT_BACKGROUND_SCRIPT, YT_BACKGROUND_TEST } from '../player/youtubeBackground';
import { parseYoutubeMessage, youtubeCommandMessage, type YoutubeStatus } from '../player/youtubeMessage';
import { registerYoutubePlayer } from '../player/youtubeSession';

/** Android: 앱을 내려도 소리가 막히지 않게 하는 포그라운드 서비스 (modules/yt-background-test) */
const backgroundService = YT_BACKGROUND_TEST
  ? requireOptionalNativeModule<{ start(): void; stop(): void }>('YtBackgroundTest')
  : null;
/** 앱을 내려도 WebView 가 영상을 멈추지 않게 감싸는 틀 */
const KeepVisible: ComponentType<ViewProps> | null = backgroundService ? requireNativeView<ViewProps>('YtBackgroundTest') : null;

/** 네이티브 앱용 플레이어. 웹에서는 YoutubePlayer.web.tsx를 사용한다. */
export function YoutubePlayer({ url, onStatus }: { url: string; onStatus?: (status: YoutubeStatus) => void }) {
  const web = useRef<WebView<object>>(null);

  useEffect(() => {
    if (!onStatus) return;
    return registerYoutubePlayer((command, time) =>
      web.current?.injectJavaScript(
        YT_BACKGROUND_TEST
          ? `window.__mhzCtl && window.__mhzCtl.${command}(${time ?? ''}); true;`
          : `window.postMessage(${JSON.stringify(youtubeCommandMessage(command, time))}, '*'); true;`,
      ),
    );
  }, [onStatus]);

  useEffect(() => {
    if (!backgroundService) return;
    backgroundService.start();
    return () => backgroundService.stop();
  }, []);

  const onNavigate = (req: ShouldStartLoadRequest) => {
    if (req.url === url || req.url.startsWith('https://www.youtube.com/embed/') || req.url === 'about:blank') return true;
    if (req.isTopFrame === false) return true;
    void Linking.openURL(req.url).catch(() => undefined);
    return false;
  };

  const player = (
    <WebView
      ref={web}
      onMessage={(e) => {
        const status = parseYoutubeMessage(e.nativeEvent.data);
        if (status) onStatus?.(status);
      }}
      source={YT_BACKGROUND_TEST ? { uri: url, headers: { Referer: `${API_URL}/` } } : { uri: url }}
      injectedJavaScriptBeforeContentLoaded={YT_BACKGROUND_TEST ? YT_BACKGROUND_SCRIPT : undefined}
      webviewDebuggingEnabled={__DEV__ && YT_BACKGROUND_TEST}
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
  return KeepVisible ? <KeepVisible style={{ flex: 1 }}>{player}</KeepVisible> : player;
}
