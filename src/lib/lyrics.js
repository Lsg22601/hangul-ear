// Разбор текста песни: «[0:12] 텍스트 | перевод | translation» или субтитры .srt / .vtt

export function parseTime(s) {
  const parts = s.trim().replace(',', '.').split(':').map(Number);
  if (parts.some((p) => Number.isNaN(p))) return null;
  return parts.reduce((acc, p) => acc * 60 + p, 0);
}

export function fmtTime(sec) {
  if (sec == null) return '—';
  sec = Math.round(sec * 10) / 10;
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  const whole = Math.floor(s);
  const frac = Math.round((s - whole) * 10);
  return `${m}:${String(whole).padStart(2, '0')}${frac ? '.' + frac : ''}`;
}

const stripTags = (t) => t.replace(/<[^>]+>/g, '').replace(/\{[^}]+\}/g, '').trim();

function splitTranslations(rest) {
  const [ko = '', ru = '', en = ''] = rest.split('|').map((x) => x.trim());
  return { ko, ru, en };
}

function parseSubtitles(text) {
  const blocks = text.replace(/\r/g, '').split(/\n\s*\n/);
  const lines = [];
  for (const b of blocks) {
    const rows = b.split('\n').map((r) => r.trim()).filter(Boolean);
    const ti = rows.findIndex((r) => r.includes('-->'));
    if (ti < 0) continue;
    const [a, z] = rows[ti].split('-->').map((x) => x.trim().split(/\s+/)[0]);
    const ko = stripTags(rows.slice(ti + 1).join(' '));
    if (!ko) continue;
    lines.push({ start: parseTime(a), end: parseTime(z), ko, ru: '', en: '' });
  }
  return lines;
}

const TIMED = /^\[?(\d{1,2}:\d{2}(?::\d{2})?(?:[.,]\d+)?)\]?\s+(.+)$/;

/** → { lines: [{start, end, ko, ru, en}], errors: [] } */
export function parseLyrics(text) {
  if (text.includes('-->')) return { lines: parseSubtitles(text), errors: [] };
  const lines = [], errors = [];
  text.replace(/\r/g, '').split('\n').forEach((raw, n) => {
    const row = raw.trim();
    if (!row || row.startsWith('#')) return;
    const m = row.match(TIMED);
    if (m) {
      const start = parseTime(m[1]);
      if (start == null) errors.push(`Строка ${n + 1}: не понял время «${m[1]}»`);
      lines.push({ start, end: null, ...splitTranslations(m[2]) });
    } else {
      lines.push({ start: null, end: null, ...splitTranslations(row) });
    }
  });
  lines.forEach((l, i) => { if (!l.ko) errors.push(`Строка ${i + 1}: нет корейского текста`); });
  return { lines, errors };
}

export function serializeLyrics(lines, withTime) {
  return lines
    .map((l) => {
      const tail = [l.ko, l.ru, l.en];
      while (tail.length > 1 && !tail[tail.length - 1]) tail.pop();
      return (withTime && l.start != null ? `[${fmtTime(l.start)}] ` : '') + tail.join(' | ');
    })
    .join('\n');
}
