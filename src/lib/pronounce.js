// Правила чтения корейского: как слово пишется → как оно звучит.
// Упрощённая версия стандартных правил (표준 발음법): связывание, ассимиляция носовых и плавных,
// придыхание с ㅎ, напряжение, палатализация, упрощение патчима. Исключения из словаря не учитываются.
import { isSyllable, decompose, compose, CHO, JUNG } from './hangul.js';

export const RULES = {
  liaison: {
    name: 'Связывание (연음)',
    short: 'Патчим переходит в следующий слог, если тот начинается с гласной (ㅇ).',
    text: 'Если слог кончается согласной (патчимом), а следующий начинается с немой ㅇ, согласная «перетекает» в следующий слог. ' +
      'У двойного патчима переходит только вторая буква. Сам патчим ㅇ никуда не переходит.',
    examples: ['음악', '한국어', '옷이', '읽어요', '앉아요', '있어요'],
  },
  hdrop: {
    name: 'Выпадение ㅎ (ㅎ 탈락)',
    short: 'Патчим ㅎ перед гласной не читается.',
    text: 'Патчим ㅎ (а также ㅎ в ㄶ и ㅀ) перед гласной не произносится. В ㄶ и ㅀ оставшаяся ㄴ или ㄹ переходит в следующий слог.',
    examples: ['좋아요', '놓아요', '많이', '싫어요', '괜찮아요'],
  },
  aspiration: {
    name: 'Придыхание (격음화)',
    short: 'ㄱ, ㄷ, ㅂ, ㅈ рядом с ㅎ становятся ㅋ, ㅌ, ㅍ, ㅊ.',
    text: 'Когда ㅎ встречается с ㄱ, ㄷ, ㅂ или ㅈ (в любом порядке), они сливаются в придыхательный звук: ㅋ, ㅌ, ㅍ, ㅊ.',
    examples: ['좋다', '축하해요', '입학', '많다', '못해요', '그렇게'],
  },
  nasal: {
    name: 'Носовая ассимиляция (비음화)',
    short: 'ㄱ, ㄷ, ㅂ перед ㄴ или ㅁ читаются как ㅇ, ㄴ, ㅁ.',
    text: 'Звуки [ㄱ], [ㄷ], [ㅂ] в конце слога перед ㄴ или ㅁ становятся носовыми: [ㄱ]→ㅇ, [ㄷ]→ㄴ, [ㅂ]→ㅁ. ' +
      'Отсюда знаменитое 합니다 [함니다]. А ㄹ после ㅁ, ㅇ (и после ㄱ, ㅂ) читается как ㄴ.',
    examples: ['합니다', '감사합니다', '작년', '거짓말', '종로', '국립'],
  },
  lateral: {
    name: 'Плавная ассимиляция (유음화)',
    short: 'ㄴ рядом с ㄹ читается как ㄹ.',
    text: 'Сочетания ㄴ+ㄹ и ㄹ+ㄴ произносятся как двойное [ㄹㄹ].',
    examples: ['신라', '연락', '설날', '편리', '난로'],
  },
  palatal: {
    name: 'Палатализация (구개음화)',
    short: 'ㄷ, ㅌ перед 이 читаются как ㅈ, ㅊ.',
    text: 'Патчим ㄷ или ㅌ перед слогом 이 (и перед 히) смягчается: ㄷ+이 → [지], ㅌ+이 → [치].',
    examples: ['같이', '굳이', '해돋이', '닫히다'],
  },
  tense: {
    name: 'Напряжение (경음화)',
    short: 'После ㄱ, ㄷ, ㅂ согласные ㄱ, ㄷ, ㅂ, ㅅ, ㅈ становятся двойными.',
    text: 'После звуков [ㄱ], [ㄷ], [ㅂ] в конце слога следующие ㄱ, ㄷ, ㅂ, ㅅ, ㅈ произносятся напряжённо: ㄲ, ㄸ, ㅃ, ㅆ, ㅉ.',
    examples: ['학교', '식당', '잡지', '맛집', '듣기', '먹고'],
  },
  final: {
    name: 'Упрощение патчима (받침)',
    short: 'В конце слога звучат только 7 звуков: ㄱ ㄴ ㄷ ㄹ ㅁ ㅂ ㅇ.',
    text: 'В конце слога (перед согласной или в конце слова) ㅋ ㄲ читаются как [ㄱ]; ㅅ ㅆ ㅈ ㅊ ㅌ ㅎ — как [ㄷ]; ㅍ — как [ㅂ]. ' +
      'Из двойного патчима читается одна буква: 값 [갑], 닭 [닥], 앉다 [안따].',
    examples: ['꽃', '부엌', '옷', '앞', '값', '닭'],
  },
  hweak: {
    name: 'Ослабление ㅎ в живой речи',
    short: 'После ㄴ, ㄹ, ㅁ, ㅇ звук ㅎ почти пропадает.',
    text: 'Между звонкими звуками ㅎ в быстрой речи почти не слышно: 전화 [저놔], 결혼 [겨론], 영화 [영와]. ' +
      'В песнях это встречается постоянно.',
    examples: ['전화', '결혼', '영화', '은행', '사랑해요'],
    casual: true,
  },
};

// Двойные патчимы: [остаётся, переходит]
const SPLIT = { 'ㄳ': ['ㄱ', 'ㅆ'], 'ㄵ': ['ㄴ', 'ㅈ'], 'ㄺ': ['ㄹ', 'ㄱ'], 'ㄻ': ['ㄹ', 'ㅁ'], 'ㄼ': ['ㄹ', 'ㅂ'],
  'ㄽ': ['ㄹ', 'ㅆ'], 'ㄾ': ['ㄹ', 'ㅌ'], 'ㄿ': ['ㄹ', 'ㅍ'], 'ㅄ': ['ㅂ', 'ㅆ'] };
// Как звучит патчим перед согласной / в конце слова
const NEUTRAL = { 'ㄲ': 'ㄱ', 'ㅋ': 'ㄱ', 'ㄳ': 'ㄱ', 'ㄺ': 'ㄱ', 'ㅅ': 'ㄷ', 'ㅆ': 'ㄷ', 'ㅈ': 'ㄷ', 'ㅊ': 'ㄷ', 'ㅌ': 'ㄷ', 'ㅎ': 'ㄷ',
  'ㅍ': 'ㅂ', 'ㄿ': 'ㅂ', 'ㅄ': 'ㅂ', 'ㄵ': 'ㄴ', 'ㄶ': 'ㄴ', 'ㄻ': 'ㅁ', 'ㄼ': 'ㄹ', 'ㄽ': 'ㄹ', 'ㄾ': 'ㄹ', 'ㅀ': 'ㄹ' };
const neutral = (j) => NEUTRAL[j] || j;
const TENSE = { 'ㄱ': 'ㄲ', 'ㄷ': 'ㄸ', 'ㅂ': 'ㅃ', 'ㅅ': 'ㅆ', 'ㅈ': 'ㅉ' };
const NASAL = { 'ㄱ': 'ㅇ', 'ㄷ': 'ㄴ', 'ㅂ': 'ㅁ' };
const ASP = { 'ㄱ': 'ㅋ', 'ㄷ': 'ㅌ', 'ㅂ': 'ㅍ', 'ㅈ': 'ㅊ' };
// Патчим (уже упрощённый) + ㅎ → придыхательный
const ASP_BEFORE_H = { 'ㄱ': 'ㅋ', 'ㄲ': 'ㅋ', 'ㅋ': 'ㅋ', 'ㄷ': 'ㅌ', 'ㅅ': 'ㅌ', 'ㅆ': 'ㅌ', 'ㅌ': 'ㅌ', 'ㅈ': 'ㅊ', 'ㅊ': 'ㅊ', 'ㅂ': 'ㅍ', 'ㅍ': 'ㅍ' };

/** Разбор одного слова (без пробелов): массив слогов {cho, jung, jong, src, rules:Set} */
function pronounceWord(word, casual) {
  const sy = [...word].map((ch) => {
    if (!isSyllable(ch)) return { ch, rules: new Set() };
    const [cho, jung, jong = ''] = decompose(ch);
    return { cho, jung, jong, src: ch, rules: new Set() };
  });
  const mark = (i, r) => { sy[i].rules.add(r); };

  for (let i = 0; i < sy.length - 1; i++) {
    const a = sy[i], b = sy[i + 1];
    if (!a.cho || !b.cho) continue;
    const J = a.jong, C = b.cho;
    if (!J) continue;

    if (C === 'ㅇ') {
      // палатализация: ㄷ/ㅌ + 이
      if (b.jung === 'ㅣ' && (J === 'ㄷ' || J === 'ㅌ' || J === 'ㄾ')) {
        if (J === 'ㄾ') { a.jong = 'ㄹ'; b.cho = 'ㅊ'; } else { a.jong = ''; b.cho = J === 'ㄷ' ? 'ㅈ' : 'ㅊ'; }
        mark(i, 'palatal'); mark(i + 1, 'palatal');
      } else if (J === 'ㅇ') {
        // ㅇ не переходит
      } else if (J === 'ㅎ') {
        a.jong = ''; mark(i, 'hdrop');
      } else if (J === 'ㄶ' || J === 'ㅀ') {
        a.jong = ''; b.cho = J === 'ㄶ' ? 'ㄴ' : 'ㄹ'; mark(i, 'hdrop'); mark(i + 1, 'liaison');
      } else if (SPLIT[J]) {
        a.jong = SPLIT[J][0]; b.cho = SPLIT[J][1]; mark(i, 'liaison'); mark(i + 1, 'liaison');
      } else {
        a.jong = ''; b.cho = J; mark(i, 'liaison'); mark(i + 1, 'liaison');
      }
      continue;
    }

    if (C === 'ㅎ') {
      if (SPLIT[J] && ASP_BEFORE_H[SPLIT[J][1]]) {
        // 밝히다 → 발키다, 앉히다 → 안치다
        a.jong = SPLIT[J][0]; b.cho = ASP_BEFORE_H[SPLIT[J][1]]; mark(i, 'aspiration'); mark(i + 1, 'aspiration');
      } else if (ASP_BEFORE_H[J]) {
        a.jong = ''; b.cho = ASP_BEFORE_H[J];
        // 닫히다 → 다치다: ㄷ + 히 → 치
        if (J === 'ㄷ' && b.jung === 'ㅣ') { b.cho = 'ㅊ'; mark(i, 'palatal'); mark(i + 1, 'palatal'); }
        else { mark(i, 'aspiration'); mark(i + 1, 'aspiration'); }
      } else if (casual && (J === 'ㄴ' || J === 'ㄹ' || J === 'ㅁ')) {
        a.jong = ''; b.cho = J; mark(i, 'hweak'); mark(i + 1, 'hweak');
      } else if (casual && J === 'ㅇ') {
        b.cho = 'ㅇ'; mark(i + 1, 'hweak');
      } else if (J === 'ㄶ' || J === 'ㅀ') {
        a.jong = ''; b.cho = J === 'ㄶ' ? 'ㄴ' : 'ㄹ'; mark(i, 'hdrop'); mark(i + 1, 'hdrop');
      }
      continue;
    }

    // дальше C — обычная согласная
    if ((J === 'ㅎ' || J === 'ㄶ' || J === 'ㅀ') && ASP[C]) {
      a.jong = J === 'ㅎ' ? '' : J === 'ㄶ' ? 'ㄴ' : 'ㄹ'; b.cho = ASP[C];
      mark(i, 'aspiration'); mark(i + 1, 'aspiration');
      continue;
    }
    if ((J === 'ㅎ' || J === 'ㄶ' || J === 'ㅀ') && C === 'ㅅ') {
      a.jong = J === 'ㅎ' ? '' : J === 'ㄶ' ? 'ㄴ' : 'ㄹ'; b.cho = 'ㅆ';
      mark(i, 'tense'); mark(i + 1, 'tense');
      continue;
    }
    if (J === 'ㅎ' && C === 'ㄴ') { a.jong = 'ㄴ'; mark(i, 'nasal'); continue; }

    // основы на ㄵ ㄻ ㄼ ㄾ: 앉다 [안따], 넓다 [널따], 삶다 [삼따]
    if ((J === 'ㄵ' || J === 'ㄻ' || J === 'ㄼ' || J === 'ㄾ') && TENSE[C]) {
      a.jong = neutral(J); b.cho = TENSE[C]; mark(i, 'final'); mark(i + 1, 'tense');
      continue;
    }

    const N = neutral(J);
    if (N !== J) { a.jong = N; mark(i, 'final'); }

    if (NASAL[N] && (C === 'ㄴ' || C === 'ㅁ')) {
      a.jong = NASAL[N]; mark(i, 'nasal'); mark(i + 1, 'nasal');
    } else if (NASAL[N] && C === 'ㄹ') {
      a.jong = NASAL[N]; b.cho = 'ㄴ'; mark(i, 'nasal'); mark(i + 1, 'nasal');
    } else if (NASAL[N] && TENSE[C]) {
      b.cho = TENSE[C]; mark(i + 1, 'tense');
    } else if ((N === 'ㅁ' || N === 'ㅇ') && C === 'ㄹ') {
      b.cho = 'ㄴ'; mark(i + 1, 'nasal');
    } else if (N === 'ㄴ' && C === 'ㄹ') {
      a.jong = 'ㄹ'; mark(i, 'lateral'); mark(i + 1, 'lateral');
    } else if (N === 'ㄹ' && C === 'ㄴ') {
      b.cho = 'ㄹ'; mark(i, 'lateral'); mark(i + 1, 'lateral');
    }
  }

  // конец слова: патчим упрощается
  const last = sy[sy.length - 1];
  if (last?.cho && last.jong && neutral(last.jong) !== last.jong) {
    last.jong = neutral(last.jong); last.rules.add('final');
  }

  return sy.map((s) => {
    if (!s.cho) return { ch: s.ch, said: s.ch, rules: [] };
    const said = compose(s.cho, s.jung, s.jong) || s.src;
    return { ch: s.src, said, rules: [...s.rules] };
  });
}

/**
 * Как читается текст. Возвращает:
 *   said — текст произношения (например «함니다»),
 *   parts — по слогам: {ch, said, rules[]}, пробелы и знаки — как есть,
 *   rules — какие правила сработали (без повторов).
 */
export function pronounce(text, { casual = false } = {}) {
  const parts = [];
  for (const tok of (text || '').normalize('NFC').split(/(\s+)/)) {
    if (!tok) continue;
    if (/^\s+$/.test(tok)) { parts.push({ ch: tok, said: tok, rules: [] }); continue; }
    parts.push(...pronounceWord(tok, casual));
  }
  const said = parts.map((p) => p.said).join('');
  const rules = [...new Set(parts.flatMap((p) => p.rules))];
  return { said, parts, rules };
}

/* ---------- Кириллическая транскрипция (по мотивам системы Концевича) ---------- */

const CY_CHO = { 'ㄱ': ['к', 'г'], 'ㄲ': ['кк', 'кк'], 'ㄴ': ['н', 'н'], 'ㄷ': ['т', 'д'], 'ㄸ': ['тт', 'тт'], 'ㄹ': ['р', 'р'],
  'ㅁ': ['м', 'м'], 'ㅂ': ['п', 'б'], 'ㅃ': ['пп', 'пп'], 'ㅅ': ['с', 'с'], 'ㅆ': ['сс', 'сс'], 'ㅇ': ['', ''],
  'ㅈ': ['ч', 'дж'], 'ㅉ': ['чч', 'чч'], 'ㅊ': ['чх', 'чх'], 'ㅋ': ['кх', 'кх'], 'ㅌ': ['тх', 'тх'], 'ㅍ': ['пх', 'пх'], 'ㅎ': ['х', 'х'] };
const CY_JUNG = { 'ㅏ': 'а', 'ㅐ': 'э', 'ㅑ': 'я', 'ㅒ': 'йэ', 'ㅓ': 'о', 'ㅔ': 'е', 'ㅕ': 'ё', 'ㅖ': 'йе', 'ㅗ': 'о', 'ㅘ': 'ва',
  'ㅙ': 'вэ', 'ㅚ': 'вэ', 'ㅛ': 'ё', 'ㅜ': 'у', 'ㅝ': 'во', 'ㅞ': 'вэ', 'ㅟ': 'ви', 'ㅠ': 'ю', 'ㅡ': 'ы', 'ㅢ': 'ый', 'ㅣ': 'и' };
const CY_JONG = { 'ㄱ': 'к', 'ㄴ': 'н', 'ㄷ': 'т', 'ㄹ': 'ль', 'ㅁ': 'м', 'ㅂ': 'п', 'ㅇ': 'н' };
// после гласной в начале слога ㅕ/ㅑ/ㅛ/ㅠ пишутся как ё/я/ё/ю, после согласной — так же (упрощение)

/** Кириллица по произношению: 감사합니다 → камсахамнида */
export function cyrillic(text) {
  const { said } = pronounce(text);
  let out = '';
  const chars = [...said];
  chars.forEach((ch, i) => {
    if (!isSyllable(ch)) { out += ch; return; }
    const [cho, jung, jong = ''] = decompose(ch);
    const prev = chars[i - 1];
    const prevSy = prev && isSyllable(prev) ? decompose(prev) : null;
    // звонкие варианты ㄱ ㄷ ㅂ ㅈ — внутри слова после гласной или ㄴ ㄹ ㅁ ㅇ
    const voiced = prevSy && (!prevSy[2] || 'ㄴㄹㅁㅇ'.includes(prevSy[2]));
    let c = CY_CHO[cho]?.[voiced ? 1 : 0] ?? '';
    if (cho === 'ㄹ' && prevSy?.[2] === 'ㄹ') c = 'л';
    let v = CY_JUNG[jung] ?? '';
    if (cho !== 'ㅇ' && jung === 'ㅖ') v = 'е';
    let f = CY_JONG[jong] ?? '';
    const next = chars[i + 1];
    const nextSy = next && isSyllable(next) ? decompose(next) : null;
    if (jong === 'ㄹ' && nextSy?.[0] === 'ㄹ') f = 'л';
    if (jong === 'ㅇ' && nextSy?.[0] === 'ㅇ') f = 'нъ';
    out += c + v + f;
  });
  return out;
}

export { CHO, JUNG };
