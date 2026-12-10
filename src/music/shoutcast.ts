/**
 * SHOUTcast v1 서버(인라이브 인스테이션)의 상태 페이지 7.html 해석.
 * 본문은 `청취자,상태,최고 청취자,최대,고유 청취자,비트레이트,지금 곡` 한 줄이다. 곡 제목에 쉼표가 들어갈 수 있다.
 * 이 파일은 import 가 없어야 한다(tests/shoutcast.test.ts 가 node --test 로 바로 읽는다).
 */

export type ShoutcastStatus = { listeners: number; song: string | null };

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function decodeEntities(s: string): string {
  return s.replace(/&(#\d+|#x[0-9a-f]+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === '#') {
      const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** 방송이 내려갔거나(상태 0) 형식이 다르면 null */
export function parseShoutcast7(html: string): ShoutcastStatus | null {
  const body = html.match(/<body[^>]*>([\s\S]*?)<\/body>/i)?.[1] ?? '';
  const parts = body.trim().split(',');
  if (parts.length < 7) return null;
  const listeners = Number(parts[0]);
  if (!Number.isInteger(listeners) || parts[1] !== '1') return null;
  const song = decodeEntities(parts.slice(6).join(',')).trim();
  return { listeners, song: song || null };
}

/** 스트림 주소(http://호스트:포트/) → 상태 페이지 주소 */
export function statusUrl(streamUrl: string): string {
  return `${streamUrl.replace(/\/+$/, '')}/7.html`;
}

/**
 * PLS 재생 목록(.pls)의 첫 스트림 주소. 인라이브 회원 방송은 http://<방송국>.inlive.co.kr/live/listen.pls 가
 * `File1=http://liveNN.inlive.co.kr:포트` 를 준다(서버 점검 뒤 바뀔 수 있어 재생할 때마다 받는다).
 * SHOUTcast v1 은 경로 없이 부르면 오디오를 주므로 끝에 / 를 붙여 둔다.
 */
export function parsePls(text: string): string | null {
  const url = text.match(/^File1=(\S+)\s*$/im)?.[1];
  if (!url || !/^https?:\/\//i.test(url)) return null;
  return /^https?:\/\/[^/]+$/i.test(url) ? `${url}/` : url;
}
