// Слова песни: сколько из них вы уже знаете и какие можно добавить в карточки.
import { cardKey } from './storage';

/** Корейские слова песни без знаков препинания: [{w, line}] */
export function songTokens(song) {
  const out = [];
  song.lines.forEach((l, line) => {
    for (const raw of l.ko.split(/\s+/)) {
      const w = raw.replace(/[^가-힣]/g, '');
      if (w) out.push({ w, line });
    }
  });
  return out;
}

/** Основа карточки для сравнения: 하다 → 하, 예쁘다 → 예쁘 */
const stem = (ko) => {
  const k = cardKey(ko).replace(/[^가-힣]/g, '');
  return k.length > 1 && k.endsWith('다') ? k.slice(0, -1) : k;
};

/** Есть ли слово песни среди карточек (приблизительно: совпадение начала слова с основой) */
export function matcher(cards) {
  const stems = cards.map((c) => ({ s: stem(c.ko), c })).filter((x) => x.s);
  return (w) => {
    let found = null;
    for (const x of stems) {
      const ok = w === x.s || (x.s.length >= 2 && w.startsWith(x.s)) || (x.s.length === 1 && w.length <= 3 && w.startsWith(x.s));
      if (ok && (!found || x.s.length > found.s.length)) found = x;
    }
    return found?.c || null;
  };
}

/**
 * Насколько знакома песня: доля слов, которые есть в карточках.
 * known — карточка уже изучается (не новая), seen — просто есть в карточках.
 */
export function songKnowledge(song, cards) {
  const toks = songTokens(song);
  if (!toks.length) return { total: 0, known: 0, inDeck: 0, pct: 0, unknown: [] };
  const find = matcher(cards);
  let known = 0, inDeck = 0;
  const unknown = new Set();
  for (const t of toks) {
    const c = find(t.w);
    if (c) { inDeck++; if (c.srs?.state !== 'new') known++; } else unknown.add(t.w);
  }
  return { total: toks.length, known, inDeck, pct: Math.round((known / toks.length) * 100), unknown: [...unknown] };
}

/** Карточка из слова ИИ-разбора (как в AiPanel) */
export function wordToCard(w, line, ai, song) {
  const base = (w.base_form || '').split(/[\s(,/]/)[0].trim();
  const ko = /[가-힣]/.test(base) ? base : w.word;
  return {
    ko,
    ru: w.meaning_ru,
    en: w.meaning_en,
    pron: ko === w.word ? w.pronunciation : '',
    example: line.ko,
    exampleRu: ai.translation_ru,
    note: w.grammar ? `${w.word}: ${w.grammar}` : '',
    source: { songId: song.id, songTitle: song.title },
  };
}

/** Все слова из разобранных ИИ строк песни, которых ещё нет в карточках */
export function songCardCandidates(song, cards) {
  const have = new Set(cards.map((c) => cardKey(c.ko)));
  const seen = new Set();
  const out = [];
  song.lines.forEach((line, i) => {
    const ai = song.progress?.[i]?.ai;
    if (!ai?.words) return;
    for (const w of ai.words) {
      const c = wordToCard(w, line, ai, song);
      const k = cardKey(c.ko);
      if (!k || have.has(k) || seen.has(k)) continue;
      seen.add(k);
      out.push(c);
    }
  });
  const analyzed = song.lines.filter((_, i) => song.progress?.[i]?.ai).length;
  return { cards: out, analyzed, total: song.lines.length };
}
