import { usePlayerStore } from '../src/store/player';

/**
 * 앱 밖에서 들어오는 주소를 앱 화면 주소로 바꾼다 (expo-router).
 * Android 알림 플레이어를 누르면 track-player 가 `trackplayer://notification.click` 으로 앱을 연다
 * → 지금 재생 중인 채널의 플레이어 화면(/player)으로. 재생 중인 채널이 없으면 LIVE 탭.
 */
export function redirectSystemPath({ path }: { path: string; initial: boolean }): string {
  if (path.includes('notification.click')) {
    return usePlayerStore.getState().currentId ? '/player' : '/';
  }
  return path;
}
