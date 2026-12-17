// Спряжение глаголов и прилагательных: правильные и неправильные (ㅂ, ㄷ, ㄹ, 르, ㅡ, ㅅ, 하다).
// Используется тренажёром спряжения (pages/Drills.jsx) и «Тренировкой дня».
import { CHO, JUNG, JONG } from './hangul';

const BASE = 0xac00;
const split = (ch) => {
  const c = ch.codePointAt(0) - BASE;
  return [CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)], JONG[c % 28]];
};
const join = (cho, jung, jong = '') => String.fromCharCode(BASE + (CHO.indexOf(cho) * 21 + JUNG.indexOf(jung)) * 28 + JONG.indexOf(jong));
const setJong = (syl, jong) => { const [a, b] = split(syl); return join(a, b, jong); };
const jongOf = (syl) => split(syl)[2];
const jungOf = (syl) => split(syl)[1];

/** Тип спряжения: '' — правильный; t в данных задаётся только для неочевидных (ㅂ, ㄷ, ㅅ) */
export function verbType(v) {
  if (v.t) return v.t;
  const st = v.v.slice(0, -1);
  const last = st.at(-1);
  if (st.endsWith('하')) return '하';
  if (jongOf(last) === 'ㄹ') return 'ㄹ';
  if (last === '르' && st.length > 1) return '르';
  if (jungOf(last) === 'ㅡ' && !jongOf(last)) return 'ㅡ';
  return '';
}

export const TYPE_INFO = {
  '': 'правильный',
  '하': '하다: 하 + 여 → 해',
  'ㅂ': 'ㅂ-неправильный: ㅂ → 우 (перед 아/어 → 워; у 돕다, 곱다 → 와)',
  'ㄷ': 'ㄷ-неправильный: ㄷ → ㄹ перед гласной',
  'ㅅ': 'ㅅ-неправильный: ㅅ выпадает перед гласной (без слияния)',
  'ㄹ': 'основа на ㄹ: ㄹ выпадает перед ㄴ, ㅂ, ㅅ; 으 не нужен',
  '르': '르-неправильный: 르 → ㄹ라 / ㄹ러',
  'ㅡ': 'ㅡ выпадает перед 아/어',
};

/** Форма на 아/어 (без 요): 가다 → 가, 먹다 → 먹어, 덥다 → 더워 */
export function aeo(v) {
  const t = verbType(v);
  const st = v.v.slice(0, -1);
  const head = st.slice(0, -1), last = st.at(-1);
  const [c, j, k] = split(last);
  const bright = (syl) => ['ㅏ', 'ㅗ', 'ㅑ'].includes(jungOf(syl));
  if (t === '하') return head + '해';
  if (t === 'ㅂ') return head + join(c, j) + (v.wa ? '와' : '워');
  if (t === 'ㄷ') return head + join(c, j, 'ㄹ') + (bright(last) ? '아' : '어');
  if (t === 'ㅅ') return head + join(c, j) + (bright(last) ? '아' : '어');
  if (t === '르') {
    const prev = head.at(-1);
    return head.slice(0, -1) + setJong(prev, 'ㄹ') + (bright(prev) ? '라' : '러');
  }
  if (t === 'ㅡ') {
    if (!head) return join(c, 'ㅓ');
    return head + join(c, bright(head.at(-1)) ? 'ㅏ' : 'ㅓ');
  }
  if (k) return st + (bright(last) ? '아' : '어');
  const merged = { 'ㅏ': 'ㅏ', 'ㅓ': 'ㅓ', 'ㅕ': 'ㅕ', 'ㅐ': 'ㅐ', 'ㅔ': 'ㅔ', 'ㅗ': 'ㅘ', 'ㅜ': 'ㅝ', 'ㅣ': 'ㅕ', 'ㅚ': 'ㅙ' }[j];
  if (merged) return head + join(c, merged);
  return st + '어'; // 쉬다 → 쉬어
}

/** Основа перед окончанием с «(으)»: [основа, нужен ли 으] с учётом неправильных */
function euStem(v) {
  const t = verbType(v);
  const st = v.v.slice(0, -1);
  const head = st.slice(0, -1), last = st.at(-1);
  const [c, j, k] = split(last);
  if (t === 'ㅂ') return [head + join(c, j) + '우', false];
  if (t === 'ㄷ') return [head + join(c, j, 'ㄹ'), true];
  if (t === 'ㅅ') return [head + join(c, j), true];
  if (t === 'ㄹ') return [st, false];
  return [st, !!k];
}

/** Присоединить к основе окончание, начинающееся с ㄴ/ㄹ/ㅂ-патчима: 가 + ㄹ → 갈 */
const addJong = (stem, jong) => stem.slice(0, -1) + setJong(stem.at(-1), jong);

export const FORMS = [
  { id: 'present', name: 'настоящее -아요/어요', ru: 'вежливо, сейчас', ex: '가요, 먹어요' },
  { id: 'past', name: 'прошедшее -았어요/었어요', ru: 'вежливо, в прошлом', ex: '갔어요, 먹었어요' },
  { id: 'formal', name: 'официально -(스)ㅂ니다', ru: 'официально-вежливо', ex: '갑니다, 먹습니다' },
  { id: 'future', name: 'будущее -(으)ㄹ 거예요', ru: 'буду / собираюсь', ex: '갈 거예요, 먹을 거예요' },
  { id: 'if', name: 'условие -(으)면', ru: 'если …', ex: '가면, 먹으면' },
  { id: 'please', name: 'просьба -(으)세요', ru: '…те, пожалуйста', ex: '가세요, 읽으세요', verbOnly: true },
  { id: 'want', name: 'желание -고 싶어요', ru: 'хочу …', ex: '가고 싶어요', verbOnly: true },
];

export function conjugate(v, form) {
  const t = verbType(v);
  const st = v.v.slice(0, -1);
  switch (form) {
    case 'present': return aeo(v) + '요';
    case 'past': { const a = aeo(v); return addJong(a, 'ㅆ') + '어요'; }
    case 'want': return st + '고 싶어요';
    case 'formal': {
      if (t === 'ㄹ') return addJong(st, 'ㅂ') + '니다';
      return jongOf(st.at(-1)) ? st + '습니다' : addJong(st, 'ㅂ') + '니다';
    }
    case 'if': { const [s, eu] = euStem(v); return s + (eu ? '으면' : '면'); }
    case 'please': {
      if (t === 'ㄹ') return st.slice(0, -1) + setJong(st.at(-1), '') + '세요';
      const [s, eu] = euStem(v); return s + (eu ? '으세요' : '세요');
    }
    case 'future': {
      if (t === 'ㄹ') return st + ' 거예요';
      const [s, eu] = euStem(v);
      return (eu ? s + '을' : addJong(s, 'ㄹ')) + ' 거예요';
    }
    default: return '';
  }
}

// a — прилагательное (нет просьбы и «хочу»), t — неправильный тип, который не виден по написанию
const V = (v, ru, o = {}) => ({ v, ru, ...o });
export const VERBS = [
  V('가다', 'идти'), V('오다', 'приходить'), V('보다', 'смотреть'), V('먹다', 'есть'), V('마시다', 'пить'),
  V('읽다', 'читать'), V('자다', 'спать'), V('배우다', 'учить'), V('주다', 'давать'), V('만나다', 'встречаться'),
  V('기다리다', 'ждать'), V('앉다', 'сидеть'), V('입다', 'надевать (одежду)'), V('찾다', 'искать'), V('되다', 'становиться'),
  V('보내다', 'отправлять'), V('서다', 'стоять'), V('켜다', 'включать'), V('쉬다', 'отдыхать'), V('웃다', 'смеяться'),
  V('좋다', 'хороший', { a: 1 }), V('많다', 'много', { a: 1 }), V('작다', 'маленький', { a: 1 }), V('있다', 'быть, иметься', { a: 1 }),
  V('공부하다', 'учиться'), V('사랑하다', 'любить'), V('일하다', 'работать'), V('좋아하다', 'любить, нравиться'), V('피곤하다', 'устать', { a: 1 }),
  V('덥다', 'жаркий', { t: 'ㅂ', a: 1 }), V('춥다', 'холодный', { t: 'ㅂ', a: 1 }), V('쉽다', 'лёгкий', { t: 'ㅂ', a: 1 }),
  V('어렵다', 'трудный', { t: 'ㅂ', a: 1 }), V('맵다', 'острый', { t: 'ㅂ', a: 1 }), V('가깝다', 'близкий', { t: 'ㅂ', a: 1 }),
  V('돕다', 'помогать', { t: 'ㅂ', wa: 1 }), V('귀엽다', 'милый', { t: 'ㅂ', a: 1 }), V('눕다', 'ложиться', { t: 'ㅂ' }),
  V('듣다', 'слушать', { t: 'ㄷ' }), V('걷다', 'ходить пешком', { t: 'ㄷ' }), V('묻다', 'спрашивать', { t: 'ㄷ' }),
  V('살다', 'жить'), V('만들다', 'делать, создавать'), V('알다', 'знать'), V('놀다', 'играть, гулять'), V('열다', 'открывать'), V('멀다', 'далёкий', { a: 1 }),
  V('모르다', 'не знать'), V('부르다', 'петь, звать'), V('다르다', 'другой', { a: 1 }), V('빠르다', 'быстрый', { a: 1 }), V('고르다', 'выбирать'),
  V('바쁘다', 'занятой', { a: 1 }), V('아프다', 'больной', { a: 1 }), V('예쁘다', 'красивый', { a: 1 }), V('쓰다', 'писать'), V('크다', 'большой', { a: 1 }),
  V('슬프다', 'грустный', { a: 1 }), V('기쁘다', 'радостный', { a: 1 }), V('배고프다', 'голодный', { a: 1 }),
  V('낫다', 'выздоравливать', { t: 'ㅅ' }), V('짓다', 'строить', { t: 'ㅅ' }),
];

export const TYPES = ['', '하', 'ㅂ', 'ㄷ', 'ㄹ', '르', 'ㅡ', 'ㅅ'];
export const TYPE_NAMES = { '': 'правильные', '하': '하다', 'ㅂ': 'ㅂ', 'ㄷ': 'ㄷ', 'ㄹ': 'ㄹ', '르': '르', 'ㅡ': 'ㅡ', 'ㅅ': 'ㅅ' };

/** Почему форма такая: короткое объяснение для ответа */
export function explain(v, form) {
  const t = verbType(v);
  const f = FORMS.find((x) => x.id === form);
  const parts = [`${f.name}: ${f.ex}`];
  if (t) parts.push(TYPE_INFO[t]);
  return parts.join(' · ');
}
