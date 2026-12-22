/**
 * 어드민 모바일 미리보기 모드의 주소·메시지 해석 (react-native 를 쓰지 않는 순수 함수 — npm test 로 확인).
 * 어드민(MHz-BE src/admin/page.html)이 웹 앱을 `?preview=1&group=radio|music|ai|podcast` 로 iframe 에 띄우고,
 * 채널 관리 하위 탭을 바꾸면 `{ type: 'mhz-preview', group }` 메시지를 보낸다.
 */

/** LIVE 탭 대카테고리 (src/components/channelRows.ts 의 Group 과 같은 값) */
export type PreviewGroup = 'radio' | 'music' | 'ai' | 'podcast';

const GROUPS: readonly PreviewGroup[] = ['radio', 'music', 'ai', 'podcast'];
const toGroup = (v: unknown): PreviewGroup | null =>
  GROUPS.includes(v as PreviewGroup) ? (v as PreviewGroup) : null;

export function parsePreview(search: string): { enabled: boolean; group: PreviewGroup | null } {
  const params = new URLSearchParams(search);
  if (params.get('preview') !== '1') return { enabled: false, group: null };
  return { enabled: true, group: toGroup(params.get('group')) };
}

/** 어드민 주소(allowedOrigin)에서 온 올바른 메시지면 대카테고리, 아니면 null */
export function parsePreviewMessage(data: unknown, origin: string, allowedOrigin: string): PreviewGroup | null {
  if (origin !== allowedOrigin) return null;
  if (typeof data !== 'object' || data === null) return null;
  const msg = data as { type?: unknown; group?: unknown };
  if (msg.type !== 'mhz-preview') return null;
  return toGroup(msg.group);
}
