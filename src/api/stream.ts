import { Platform } from 'react-native';

import type { Channel } from '../data/channels';
import { parsePls } from '../music/shoutcast';
import { API_URL } from './client';

/**
 * 방송사 API에서 일시적으로만 유효한 HLS(m3u8) URL을 받아온다.
 * URL은 만료되므로 캐시하지 말고 재생할 때마다 새로 호출한다.
 * 고정 주소 채널(type: 'url')은 호출 없이 바로 돌려준다.
 * 참고: https://blog.bsod.kr/137, https://github.com/BSofDeath/radio.bsod.kr
 */

const TIMEOUT_MS = 8000;

export class StreamError extends Error {}

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new StreamError(`방송사 서버 응답 오류 (HTTP ${res.status})`);
    return res;
  } catch (e) {
    if (e instanceof StreamError) throw e;
    throw new StreamError('방송사 서버에 연결하지 못했어요');
  } finally {
    clearTimeout(timer);
  }
}

/** JSON 어디에 있든 key 이름이 일치하는 첫 번째 http URL 문자열을 찾는다. */
function findUrlByKey(value: unknown, key: string): string | undefined {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = findUrlByKey(item, key);
      if (found) return found;
    }
    return undefined;
  }
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const direct = record[key];
    if (typeof direct === 'string' && direct.startsWith('http')) return direct;
    for (const child of Object.values(record)) {
      const found = findUrlByKey(child, key);
      if (found) return found;
    }
  }
  return undefined;
}

const M3U8_PATTERN = /https?:\/\/[^\s"'<>]+\.m3u8[^\s"'<>]*/;

function extractM3u8(text: string): string | undefined {
  const match = text.match(M3U8_PATTERN);
  return match ? match[0].replace(/&amp;/g, '&') : undefined;
}

async function resolveKbs(code: string): Promise<string> {
  const res = await fetchWithTimeout(
    `https://cfpwwwapi.kbs.co.kr/api/v1/landing/live/channel_code/${code}`,
  );
  const json: unknown = await res.json();
  // 블로그 본문(channel.item)과 예제(channel_item[0])의 필드명이 달라서 구조와 무관하게 찾는다.
  const url = findUrlByKey(json, 'service_url');
  if (!url) throw new StreamError('KBS 응답에서 스트림 주소를 찾지 못했어요');
  return url;
}

async function resolveMbc(channel: string): Promise<string> {
  // 웹: MBC 주소 조회 API 가 CORS 를 막아서 MHz-BE 가 대신 받는다(GET /stream/mbc/:channel)
  if (Platform.OS === 'web') {
    const res = await fetchWithTimeout(`${API_URL}/stream/mbc/${channel}`);
    const { url } = (await res.json()) as { url?: string };
    if (!url) throw new StreamError('MBC 스트림 주소를 받지 못했어요');
    return url;
  }
  const res = await fetchWithTimeout(
    `https://sminiplay.imbc.com/aacplay.ashx?agent=webapp&channel=${channel}`,
  );
  const url = extractM3u8(await res.text());
  if (!url) throw new StreamError('MBC 응답에서 스트림 주소를 찾지 못했어요');
  return url;
}

async function resolveSbs(path: string): Promise<string> {
  const res = await fetchWithTimeout(
    `https://apis.sbs.co.kr/play-api/1.0/livestream/${path}?protocol=hls&ssl=Y`,
  );
  const url = extractM3u8(await res.text());
  if (!url) throw new StreamError('SBS 응답에서 스트림 주소를 찾지 못했어요');
  return url;
}

async function resolveCpbc(): Promise<string> {
  const res = await fetchWithTimeout('https://apis.cpbc.co.kr/play-api/1.0/onair/channel/radio');
  const json: unknown = await res.json();
  const url = findUrlByKey(json, 'mediaurl');
  if (!url) throw new StreamError('CPBC 응답에서 스트림 주소를 찾지 못했어요');
  // 응답은 http 주소지만 https 로도 같은 스트림이 나온다(iOS ATS 때문에 https 로 바꾼다).
  return url.replace(/^http:\/\//, 'https://');
}

async function resolvePls(url: string): Promise<string> {
  const res = await fetchWithTimeout(url);
  const stream = parsePls(await res.text());
  if (!stream) throw new StreamError('방송이 끝났거나 주소를 찾지 못했어요');
  return stream;
}

export async function getStreamUrl(channel: Channel): Promise<string> {
  const r = channel.resolver;
  switch (r.type) {
    case 'kbs':
      return resolveKbs(r.code);
    case 'mbc':
      return resolveMbc(r.channel);
    case 'sbs':
      return resolveSbs(r.path);
    case 'cpbc':
      return resolveCpbc();
    case 'pls':
      return resolvePls(r.url);
    case 'url':
      return r.url;
  }
}

async function resolveKbsVisual(code: string): Promise<string> {
  const res = await fetchWithTimeout(
    `https://cfpwwwapi.kbs.co.kr/api/v1/landing/live/channel_code/${code}`,
  );
  const json = (await res.json()) as { channel_item?: { media_type?: string; service_url?: string }[] };
  const item = json.channel_item?.find((i) => i.media_type === 'bora');
  if (!item?.service_url) throw new StreamError('지금은 보이는 라디오를 하지 않아요');
  return item.service_url;
}

/** 보이는 라디오(영상) HLS 주소. 오디오와 마찬가지로 재생할 때마다 새로 받는다. */
export async function getVisualStreamUrl(channel: Channel): Promise<string> {
  const v = channel.visual;
  if (!v) throw new StreamError('보이는 라디오를 지원하지 않는 채널이에요');
  switch (v.type) {
    case 'kbs':
      return resolveKbsVisual(v.code);
    case 'sbs':
      return resolveSbs(v.path);
    case 'url':
      return v.url;
  }
}
