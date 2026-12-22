/** 앱 모듈에 의존하지 않는 프리롤 설정 해석·제한 계산. */
export type PrerollSettings = { enabled: boolean; mediaScriptNo: string; minIntervalSec: number; channels: Record<string, string> };
export type PrerollGroup = 'radio' | 'music' | 'youtube' | 'asmr';
export const DEFAULT_PREROLL: PrerollSettings = { enabled: true, mediaScriptNo: '93c12425-79c6-4a31-9ac6-cd23c63839a0', minIntervalSec: 10, channels: {} };
/** 팟캐스트는 카테고리로 나눈다: 뮤직 → 뮤직 광고, 그 밖 → 팟캐스트 광고('asmr' — 저장된 설정을 잇기 위한 예전 이름) */
export const prerollGroup = (id: string, podcastCategory?: string): PrerollGroup => podcastCategory ? (podcastCategory === 'music' ? 'music' : 'asmr') : id.startsWith('youtube-') ? 'youtube' : id.startsWith('inlive-') ? 'music' : 'radio';
export const youtubeAdChannelId = (kind: 'video' | 'playlist', id: string) => `youtube-${kind}-${id}`;
export function parsePreroll(raw: unknown): PrerollSettings {
  const v = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : {};
  const validId = (x: unknown): x is string => typeof x === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(x.trim());
  return {
    enabled: typeof v.enabled === 'boolean' ? v.enabled : DEFAULT_PREROLL.enabled,
    mediaScriptNo: validId(v.media_script_no) ? v.media_script_no.trim() : DEFAULT_PREROLL.mediaScriptNo,
    minIntervalSec: typeof v.min_interval_sec === 'number' && Number.isInteger(v.min_interval_sec) && v.min_interval_sec >= 0 && v.min_interval_sec <= 86400 ? v.min_interval_sec : DEFAULT_PREROLL.minIntervalSec,
    channels: v.channels && typeof v.channels === 'object' && !Array.isArray(v.channels)
      ? Object.fromEntries(Object.entries(v.channels).flatMap(([id, value]) => validId(value) ? [[id, value.trim()]] : [])) : {},
  };
}
export function canPlayPreroll(settings: PrerollSettings, lastEndedAt: number, now: number) {
  return settings.enabled && (lastEndedAt === 0 || now - lastEndedAt >= settings.minIntervalSec * 1000);
}
