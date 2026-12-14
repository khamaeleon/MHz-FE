import { Platform } from 'react-native';
import { create } from 'zustand';

import { parsePreview, parsePreviewMessage, type PreviewGroup } from './previewParams';

/**
 * 어드민 모바일 미리보기 모드 (웹에서 `?preview=1` 로 열렸을 때만).
 * - 스플래시·시작 오디오 광고·자동 재생을 건너뛴다(app/_layout.tsx) — 어드민 작업 중 소리가 저절로 나지 않게
 * - 서버 값은 실제 앱과 똑같이 읽는다(같은 주기·같은 캐시) — 어드민에서 저장한 값이 실제 사용자와 같은 시점에 보이게
 * - 어드민의 postMessage 로 LIVE 대카테고리를 바꾼다(app/(tabs)/index.tsx)
 * 주소는 앱 시작 때 한 번 읽는다(화면을 옮기면 주소의 ?preview 가 사라지므로).
 */
const initial =
  Platform.OS === 'web' && typeof window !== 'undefined'
    ? parsePreview(window.location.search)
    : { enabled: false, group: null };

export const isPreview = initial.enabled;

const usePreviewStore = create<{ group: PreviewGroup | null }>(() => ({ group: initial.group }));

/** 어드민이 고른 LIVE 대카테고리 (미리보기가 아니거나 정하지 않았으면 null) */
export function usePreviewGroup(): PreviewGroup | null {
  return usePreviewStore((s) => s.group);
}

/** 어드민(= API 서버와 같은 주소)에서 온 메시지만 받는다. client.ts 와 서로 import 하지 않게 주소를 여기서 읽는다 */
function adminOrigin(): string | null {
  try {
    return new URL((process.env.EXPO_PUBLIC_API_URL ?? '').trim()).origin;
  } catch {
    return null;
  }
}

let listening = false;

export function startPreviewListener(): void {
  if (!isPreview || listening) return;
  const allowed = adminOrigin();
  if (!allowed) return;
  listening = true;
  window.addEventListener('message', (e: MessageEvent) => {
    const group = parsePreviewMessage(e.data, e.origin, allowed);
    if (group) usePreviewStore.setState({ group });
  });
}
