/** VAST(3.0) 오디오 광고 XML 해석. 앱 모듈을 쓰지 않아 Node 에서도 테스트할 수 있다 */

export type AudioAd = {
  id: string | null;
  title: string | null;
  impressions: string[];
  mediaUrl: string;
  /** <Linear><Duration> (초). 없거나 형식이 다르면 null → 파일 끝까지 재생 */
  durationSec: number | null;
};

/** CDATA 든 아니든 태그 안의 텍스트 */
function tagTexts(xml: string, tag: string): string[] {
  const re = new RegExp(`<${tag}\\b[^>]*>\\s*(?:<!\\[CDATA\\[([\\s\\S]*?)\\]\\]>|([^<]*))\\s*</${tag}>`, 'g');
  const out: string[] = [];
  for (const m of xml.matchAll(re)) {
    const text = (m[1] ?? m[2] ?? '').trim();
    if (text) out.push(text);
  }
  return out;
}

/** 'HH:MM:SS' 또는 'HH:MM:SS.mmm' → 초 */
export function parseVastDuration(text: string | undefined): number | null {
  const m = text?.trim().match(/^(\d+):(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/);
  if (!m) return null;
  const sec = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]);
  return sec > 0 ? sec : null;
}

/** VAST XML 에서 필요한 것만 뽑는다. mp3(audio/mpeg) MediaFile 을 우선한다 */
export function parseVastAudio(xml: string): AudioAd | null {
  const mediaTags = [
    ...xml.matchAll(/<MediaFile\b([^>]*)>\s*(?:<!\[CDATA\[([\s\S]*?)\]\]>|([^<]*))\s*<\/MediaFile>/g),
  ];
  const media =
    mediaTags.find((m) => /audio\/mpeg/i.test(m[1])) ??
    mediaTags.find((m) => /audio\//i.test(m[1])) ??
    mediaTags[0];
  const rawUrl = media ? (media[2] ?? media[3] ?? '').trim() : '';
  if (!rawUrl) return null;
  return {
    id: xml.match(/<Ad\b[^>]*\bid="([^"]*)"/)?.[1] ?? null,
    title: tagTexts(xml, 'AdTitle')[0] ?? null,
    impressions: tagTexts(xml, 'Impression'),
    // 파일명에 한글이 들어 있어서 그대로는 재생 요청이 실패할 수 있다
    mediaUrl: encodeURI(decodeURI(rawUrl)),
    durationSec: parseVastDuration(tagTexts(xml, 'Duration')[0]),
  };
}
