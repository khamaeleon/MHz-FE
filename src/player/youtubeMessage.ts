/** 유튜브 퍼가기 페이지(MHz-BE /music/youtube/embed)와 주고받는 메시지 해석. 앱 모듈에 의존하지 않는다. */
export type YoutubeCommand = 'play' | 'pause' | 'left';
export type YoutubeStatus = { playing: boolean; time: number; duration: number };

const seconds = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0);

/** 앱은 문자열(JSON), 웹은 객체로 받는다. 우리 메시지가 아니면 null */
export function parseYoutubeMessage(raw: unknown): YoutubeStatus | null {
  let data = raw;
  if (typeof raw === 'string') {
    try { data = JSON.parse(raw); } catch { return null; }
  }
  if (!data || typeof data !== 'object') return null;
  const m = data as Record<string, unknown>;
  if (m.type !== 'mhz-yt' || typeof m.state !== 'number') return null;
  // 유튜브 상태: 1 재생, 3 버퍼링 (2 일시정지, 0 끝, -1 시작 전, 5 준비됨)
  return { playing: m.state === 1 || m.state === 3, time: seconds(m.time), duration: seconds(m.duration) };
}

export const youtubeCommandMessage = (command: YoutubeCommand) => ({ type: 'mhz-yt', command });

/** 목록에서 이전/다음. 끝에서는 처음으로 돌아가고, 지금 것이 목록에 없으면 처음부터 */
export function stepItem<T extends { id: number }>(list: T[], currentId: number, delta: number): T | null {
  if (list.length === 0) return null;
  const index = list.findIndex((i) => i.id === currentId);
  return index < 0 ? list[0] : list[(index + delta + list.length) % list.length];
}
