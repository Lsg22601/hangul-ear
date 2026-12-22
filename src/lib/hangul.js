// Всё про устройство хангыля: разбор слогов на буквы, раскладка клавиатуры, таблица букв.

export const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
export const JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'];
export const JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];

const BASE = 0xac00;
export const VOWELS = new Set(JUNG);

export function isSyllable(ch) {
  const c = ch.codePointAt(0);
  return c >= 0xac00 && c <= 0xd7a3;
}

/** 빛 → ['ㅂ','ㅣ','ㅊ'] */
export function decompose(ch) {
  if (!isSyllable(ch)) return [ch];
  const c = ch.codePointAt(0) - BASE;
  return [CHO[Math.floor(c / 588)], JUNG[Math.floor((c % 588) / 28)], JONG[c % 28]].filter(Boolean);
}

/** ('ㅂ','ㅣ','ㅊ') → 빛 */
export function compose(cho, jung, jong = '') {
  const i = CHO.indexOf(cho), j = JUNG.indexOf(jung), k = JONG.indexOf(jong);
  if (i < 0 || j < 0 || k < 0) return null;
  return String.fromCharCode(BASE + (i * 21 + j) * 28 + k);
}

// Сложные гласные и двойные патчимы набираются несколькими нажатиями
const SPLIT = {
  'ㅘ': 'ㅗㅏ', 'ㅙ': 'ㅗㅐ', 'ㅚ': 'ㅗㅣ', 'ㅝ': 'ㅜㅓ', 'ㅞ': 'ㅜㅔ', 'ㅟ': 'ㅜㅣ', 'ㅢ': 'ㅡㅣ',
  'ㄳ': 'ㄱㅅ', 'ㄵ': 'ㄴㅈ', 'ㄶ': 'ㄴㅎ', 'ㄺ': 'ㄹㄱ', 'ㄻ': 'ㄹㅁ', 'ㄼ': 'ㄹㅂ', 'ㄽ': 'ㄹㅅ',
  'ㄾ': 'ㄹㅌ', 'ㄿ': 'ㄹㅍ', 'ㅀ': 'ㄹㅎ', 'ㅄ': 'ㅂㅅ',
};

/** Буквы в порядке нажатия клавиш: 왜 → ['ㅇ','ㅗ','ㅐ'] */
export function strokes(ch) {
  return decompose(ch).flatMap((j) => (SPLIT[j] ? [...SPLIT[j]] : [j]));
}

// Раскладка дубольсик: [латинская клавиша, буква, буква с Shift]
export const KEYBOARD = [
  [['Q', 'ㅂ', 'ㅃ'], ['W', 'ㅈ', 'ㅉ'], ['E', 'ㄷ', 'ㄸ'], ['R', 'ㄱ', 'ㄲ'], ['T', 'ㅅ', 'ㅆ'], ['Y', 'ㅛ'], ['U', 'ㅕ'], ['I', 'ㅑ'], ['O', 'ㅐ', 'ㅒ'], ['P', 'ㅔ', 'ㅖ']],
  [['A', 'ㅁ'], ['S', 'ㄴ'], ['D', 'ㅇ'], ['F', 'ㄹ'], ['G', 'ㅎ'], ['H', 'ㅗ'], ['J', 'ㅓ'], ['K', 'ㅏ'], ['L', 'ㅣ']],
  [['Z', 'ㅋ'], ['X', 'ㅌ'], ['C', 'ㅊ'], ['V', 'ㅍ'], ['B', 'ㅠ'], ['N', 'ㅜ'], ['M', 'ㅡ']],
];

export const KEY_OF = {};
export const SHIFT_KEY_OF = {};
KEYBOARD.flat().forEach(([k, a, s]) => {
  KEY_OF[a] = k;
  if (s) SHIFT_KEY_OF[s] = k;
});

/** 'ㄲ' → 'Shift+R', 'ㄱ' → 'R' */
export function keyFor(jamo) {
  if (KEY_OF[jamo]) return KEY_OF[jamo];
  if (SHIFT_KEY_OF[jamo]) return 'Shift+' + SHIFT_KEY_OF[jamo];
  return null;
}

/** Какие клавиши нажать, чтобы набрать слог/слово: 빛 → ['Q','L','C'] */
export function keysFor(text) {
  return [...text].flatMap((ch) => strokes(ch)).map((j) => keyFor(j) || j);
}

/** Слог, которым удобно озвучить букву: ㄱ → 가, ㅓ → 어 */
export function sampleSyllable(jamo) {
  if (VOWELS.has(jamo)) return compose('ㅇ', jamo);
  if (CHO.includes(jamo)) return compose(jamo, 'ㅏ');
  return jamo;
}

const L = (ch, ru, name, group, basic = false) => ({ ch, ru, name, group, basic });

export const LETTERS = [
  L('ㄱ', 'г / к', '기역', 'cons', true),
  L('ㄴ', 'н', '니은', 'cons', true),
  L('ㄷ', 'д / т', '디귿', 'cons', true),
  L('ㄹ', 'р / л', '리을', 'cons', true),
  L('ㅁ', 'м', '미음', 'cons', true),
  L('ㅂ', 'б / п', '비읍', 'cons', true),
  L('ㅅ', 'с', '시옷', 'cons', true),
  L('ㅇ', 'немая / нъ', '이응', 'cons', true),
  L('ㅈ', 'дж / ч', '지읒', 'cons', true),
  L('ㅊ', 'чх', '치읓', 'cons', true),
  L('ㅋ', 'кх', '키읔', 'cons', true),
  L('ㅌ', 'тх', '티읕', 'cons', true),
  L('ㅍ', 'пх', '피읖', 'cons', true),
  L('ㅎ', 'х', '히읗', 'cons', true),
  L('ㅏ', 'а', '아', 'vowel', true),
  L('ㅑ', 'я', '야', 'vowel', true),
  L('ㅓ', 'о (открытое)', '어', 'vowel', true),
  L('ㅕ', 'ё (открытое)', '여', 'vowel', true),
  L('ㅗ', 'о', '오', 'vowel', true),
  L('ㅛ', 'ё', '요', 'vowel', true),
  L('ㅜ', 'у', '우', 'vowel', true),
  L('ㅠ', 'ю', '유', 'vowel', true),
  L('ㅡ', 'ы', '으', 'vowel', true),
  L('ㅣ', 'и', '이', 'vowel', true),
  L('ㄲ', 'кк (напряжённое)', '쌍기역', 'double'),
  L('ㄸ', 'тт', '쌍디귿', 'double'),
  L('ㅃ', 'пп', '쌍비읍', 'double'),
  L('ㅆ', 'сс', '쌍시옷', 'double'),
  L('ㅉ', 'чч', '쌍지읒', 'double'),
  L('ㅐ', 'э', '애', 'compound'),
  L('ㅒ', 'йэ', '얘', 'compound'),
  L('ㅔ', 'е', '에', 'compound'),
  L('ㅖ', 'йе', '예', 'compound'),
  L('ㅘ', 'ва', '와', 'compound'),
  L('ㅙ', 'вэ', '왜', 'compound'),
  L('ㅚ', 'ве', '외', 'compound'),
  L('ㅝ', 'во', '워', 'compound'),
  L('ㅞ', 'вэ', '웨', 'compound'),
  L('ㅟ', 'ви', '위', 'compound'),
  L('ㅢ', 'ый', '의', 'compound'),
];

export const GROUPS = [
  ['cons', 'Базовые согласные'],
  ['vowel', 'Базовые гласные'],
  ['double', 'Двойные согласные (Shift)'],
  ['compound', 'Сложные гласные'],
];

export const isVowel = (ch) => VOWELS.has(ch);

/** Вставить вариант в пропуск «___»: буква в начале варианта садится патчимом на слог перед пропуском (바쁘 + ㄹ 텐데 → 바쁠 텐데) */
export function fillBlank(q, opt) {
  const [before, after = ''] = q.split('___');
  const last = before.slice(-1);
  const first = opt[0];
  if (isSyllable(last) && JONG.includes(first) && first) {
    const [c, v, j] = decompose(last);
    const merged = !j && compose(c, v, first);
    if (merged) return before.slice(0, -1) + merged + opt.slice(1) + after;
  }
  return before + opt + after;
}
