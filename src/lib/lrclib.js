// Поиск текстов песен в открытой базе LRCLIB (lrclib.net): бесплатно, без ключа,
// часто сразу с таймингами строк (формат LRC). Плюс название клипа с YouTube через oEmbed.
import { parseLyrics } from './lyrics.js';

const HANGUL = /[ᄀ-ᇿ㄰-㆏가-힯]/;
export const hasHangul = (s) => HANGUL.test(s || '');

/** Название видео YouTube (без ключа API) */
export async function fetchVideoTitle(videoId) {
  const url = 'https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + videoId);
  const r = await fetch(url);
  if (!r.ok) throw new Error('oEmbed ' + r.status);
  const d = await r.json();
  return { title: d.title || '', channel: d.author_name || '' };
}

const JUNK = /\b(official|music|video|mv|m\/v|lyrics?|lyric video|eng|sub|subs|color coded|han|rom|audio|visualizer|performance|live|clip|teaser|hd|4k|1080p)\b/gi;

/** «[MV] IU(아이유) _ Blueming(블루밍)» → ['IU Blueming', '아이유 블루밍', …] — варианты запроса */
export function titleQueries(title) {
  let t = (title || '').replace(/\[[^\]]*\]|【[^】]*】/g, ' ');
  t = t.replace(/[「」『』“”"']/g, ' ');
  const inParens = [...t.matchAll(/\(([^)]*)\)/g)].map((m) => m[1]);
  const clean = (s) => s.replace(JUNK, ' ').replace(/[_|/\\·•–—\-:~]+/g, ' ').replace(/\s+/g, ' ').trim();
  const noParens = clean(t.replace(/\([^)]*\)/g, ' '));
  const parensOnly = clean(inParens.filter((p) => !/official|mv|m\/v|lyrics|eng|sub|feat|prod/i.test(p)).join(' '));
  const full = clean(t.replace(/[()]/g, ' '));
  // корейские слова из всего названия
  const koOnly = full.split(' ').filter(hasHangul).join(' ');
  return [...new Set([noParens, parensOnly, koOnly, full].filter((q) => q && q.length >= 2))];
}

/** Поиск по нескольким запросам; результаты без дублей */
export async function searchLyrics(queries) {
  const seen = new Map();
  for (const q of queries) {
    let list;
    try {
      const r = await fetch('https://lrclib.net/api/search?q=' + encodeURIComponent(q));
      if (!r.ok) throw new Error('LRCLIB ' + r.status);
      list = await r.json();
    } catch (e) {
      if (seen.size === 0 && q === queries[queries.length - 1]) throw e;
      continue;
    }
    for (const x of list || []) {
      if (x.instrumental || (!x.syncedLyrics && !x.plainLyrics)) continue;
      if (!seen.has(x.id)) seen.set(x.id, x);
    }
    if (seen.size >= 5) break;
  }
  return [...seen.values()].map((x) => ({
    id: x.id,
    track: x.trackName,
    artist: x.artistName,
    album: x.albumName,
    duration: x.duration,
    synced: !!x.syncedLyrics,
    korean: hasHangul(x.syncedLyrics || x.plainLyrics),
    text: x.syncedLyrics || x.plainLyrics,
  }));
}

/** Сначала с таймингами и на корейском, потом ближе по длительности к видео */
export function rankResults(list, videoDuration) {
  const score = (x) =>
    (x.korean ? 0 : 1000) + (x.synced ? 0 : 500) +
    (videoDuration && x.duration ? Math.min(400, Math.abs(videoDuration - x.duration) * 2) : 0);
  return [...list].sort((a, b) => score(a) - score(b));
}

const TAG = /\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/g;

/** LRC → [{start, end, ko}]. Пустые строки с временем считаются концом предыдущей строки. */
export function parseLrc(text) {
  const items = [];
  for (const raw of text.replace(/\r/g, '').split('\n')) {
    const tags = [...raw.matchAll(TAG)];
    if (!tags.length) continue;
    const ko = raw.replace(TAG, '').replace(/<\d+:\d+(?:\.\d+)?>/g, '').trim();
    for (const m of tags) items.push({ t: Number(m[1]) * 60 + Number(m[2].replace(':', '.')), ko });
  }
  items.sort((a, b) => a.t - b.t);
  const lines = [];
  items.forEach((it, i) => {
    if (!it.ko) {
      if (lines.length && lines[lines.length - 1].end == null) lines[lines.length - 1].end = it.t;
      return;
    }
    const [ko, ru = '', en = ''] = it.ko.split('|').map((x) => x.trim());
    if (ko) lines.push({ start: Math.round(it.t * 100) / 100, end: null, ko, ru, en });
  });
  return lines;
}

/** Любой вставленный текст: LRC, SRT/VTT, «[0:12] текст» или просто строки без времени */
export function parseAnyLyrics(text) {
  if (/^\s*\[\d{1,3}:\d{1,2}([.:]\d+)?\]/m.test(text) && !text.includes('-->')) {
    const lrc = parseLrc(text);
    if (lrc.length) return lrc;
  }
  return parseLyrics(text).lines.filter((l) => l.ko);
}
