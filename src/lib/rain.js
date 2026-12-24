// «Дождь слов»: какие слова падают и с какой скоростью.
import { cardKey } from './storage';

/** Короткий перевод для капли: первое значение без пояснений в скобках */
export const shortRu = (ru) => (ru || '').replace(/\([^)]*\)/g, '').split(/[,;/]/)[0].trim();

const fits = (w) => /^[가-힣]{1,5}$/.test(cardKey(w.ko)) && shortRu(w.ru).length > 0 && shortRu(w.ru).length <= 24;
const seen = (list) => { const s = new Set(); return list.filter((w) => fits(w) && !s.has(cardKey(w.ko)) && s.add(cardKey(w.ko))); };

/** Слова для игры: начатые карточки, затем остальные карточки, затем слова уровня. extra — сколько не из карточек */
export function rainPool(cards, levelWords, min = 20) {
  const mine = seen([...cards.filter((c) => c.srs?.state !== 'new'), ...cards.filter((c) => c.srs?.state === 'new')]);
  if (mine.length >= min) return { words: mine, extra: 0 };
  const words = seen([...mine, ...levelWords]).slice(0, Math.max(min, mine.length));
  return { words, extra: words.length - mine.length };
}

/** Слова с одинаковым переводом засчитываются оба: перевод → набор корейских слов */
export function sameMeaning(words) {
  const m = new Map();
  for (const w of words) { const ru = shortRu(w.ru).toLowerCase(); m.set(ru, (m.get(ru) || new Set()).add(cardKey(w.ko))); }
  return m;
}

/** Чем больше поймано, тем быстрее: время падения и пауза между каплями, мс */
export const fallTime = (caught) => Math.max(7000, 15000 - caught * 250);
export const gapTime = (caught) => Math.max(1900, 4200 - caught * 80);

/** Слоги для набора без клавиатуры: слоги самой нижней капли и несколько чужих, вперемешку */
export function syllableBank(ko, others, size = 8, rnd = Math.random) {
  const own = [...ko];
  const extra = [...new Set(others.flatMap((w) => [...w]))].filter((x) => !own.includes(x));
  const mix = (a) => a.map((x) => [rnd(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  return mix([...own, ...mix(extra).slice(0, Math.max(0, size - own.length))]);
}
