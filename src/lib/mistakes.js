// Ошибки диктанта → колода «Мои ошибки».
// Слово, записанное с ошибкой в MISTAKE_LIMIT разных строках (или подходах), само становится карточкой:
// перевод берётся из словаря тем, из ИИ-разбора строки или (если ничего нет) из перевода строки.
import { addCards, bringCardBack, cardKey, getState, recordMistakes, MISTAKE_LIMIT } from './storage';
import { matcher, wordToCard } from './songWords';

/** Слова строки, в которых есть ошибка: [слово без знаков препинания] */
export function wrongWords(result) {
  const out = [];
  let word = '', bad = false;
  const flush = () => {
    const w = word.replace(/[^가-힣]/g, '');
    if (w && bad && !out.includes(w)) out.push(w);
    word = ''; bad = false;
  };
  for (const c of result.chars) {
    if (/\s/.test(c.ch)) { flush(); continue; }
    word += c.ch;
    if (c.status === 'near' || c.status === 'wrong' || c.status === 'missing') bad = true;
  }
  flush();
  return out;
}

/**
 * Записать ошибки строки. Слова, набравшие лимит, добавляются в карточки
 * (или, если уже есть, возвращаются в повторение). Возвращает [{word, ko, action: 'added'|'back'}].
 */
export async function handleMistakes(words, song, idx) {
  if (!words.length) return [];
  const line = song.lines[idx];
  const hit = recordMistakes(words, { songId: song.id, songTitle: song.title, line: line.ko, lineRu: line.ru });
  if (!hit.length) return [];

  const { TOPICS } = await import('../data/topicDecks');
  const dict = matcher(TOPICS.flatMap((t) => t.words));
  const out = [];
  for (const w of hit) {
    const cards = getState().cards || [];
    const mine = matcher(cards)(w);
    if (mine) {
      bringCardBack(mine.id);
      out.push({ word: w, ko: mine.ko, action: 'back' });
      continue;
    }
    const source = { mistakes: true, songId: song.id, songTitle: song.title };
    const ai = song.progress?.[idx]?.ai;
    const aw = ai?.words?.find((x) => cardKey(x.word).replace(/[^가-힣]/g, '') === w);
    const found = dict(w);
    let card;
    if (found) {
      card = { ko: found.ko, ru: found.ru, en: found.en, pron: found.pron, example: line.ko, exampleRu: line.ru || '', note: w !== found.ko ? `в песне: ${w}` : '', source };
    } else if (aw) {
      card = { ...wordToCard(aw, line, ai, song), source };
    } else {
      card = {
        ko: w, ru: line.ru ? `из строки: «${line.ru}»` : '', en: line.en || '', example: line.ko, exampleRu: line.ru || '',
        note: 'Перевода слова нет в словаре — уточните его (✏️) или разберите строку с ИИ', source,
      };
    }
    if (addCards([card])) out.push({ word: w, ko: card.ko, action: 'added' });
  }
  return out;
}

export { MISTAKE_LIMIT };
