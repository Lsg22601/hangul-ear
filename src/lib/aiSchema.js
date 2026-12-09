// Общее для всех провайдеров: формат ответа, промпт, ошибки.
import { z } from 'zod';

export class AiError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export const SYSTEM = `Ты — терпеливый преподаватель корейского языка. Твой ученик говорит по-русски и учит корейский с нуля, \
в том числе по текстам песен. Объясняй просто, коротко и по-русски, без лингвистического жаргона \
(если термин нужен, сразу поясни его). Произношение пиши кириллицей по системе Концевича. \
Строки песен бывают поэтичными и неполными: переводи по смыслу, учитывая соседние строки, но не выдумывай того, чего в строке нет.`;

const WordSchema = z.object({
  word: z.string().describe('слово или слово с частицей, как в строке'),
  pronunciation: z.string().describe('произношение кириллицей (Концевич)'),
  base_form: z.string().describe('словарная форма, например 빛나다 для 빛나요'),
  meaning_ru: z.string(),
  meaning_en: z.string(),
  grammar: z.string().describe('коротко: какие частицы/окончания и что они делают; пустая строка, если нечего сказать'),
});

const ReviewSchema = z.object({
  score_ru: z.number().describe('оценка русского перевода от 0 до 10, или -1, если перевода нет'),
  score_en: z.number().describe('оценка английского перевода от 0 до 10, или -1, если перевода нет'),
  feedback: z.string().describe('2–4 предложения по-русски: что верно, что исправить и почему'),
  corrected_ru: z.string().describe('исправленный вариант перевода ученика на русский, близкий к его формулировке'),
  corrected_en: z.string().describe('исправленный вариант перевода ученика на английский, близкий к его формулировке'),
});

export const AnalysisSchema = z.object({
  translation_ru: z.string(),
  translation_en: z.string(),
  pronunciation: z.string().describe('произношение всей строки кириллицей'),
  words: z.array(WordSchema),
  grammar_notes: z.array(z.string()).describe('1–3 главные грамматические конструкции строки, по одному предложению'),
  review: ReviewSchema.nullable().describe('null, если ученик не прислал своего перевода'),
});

/** JSON Schema для провайдеров со строгим режимом (Qwen) */
export function analysisJsonSchema() {
  const { $schema, ...schema } = z.toJSONSchema(AnalysisSchema);
  return schema;
}

/** Пример ответа: моделям без строгой схемы (DeepSeek) он нужен, чтобы держать структуру */
export const EXAMPLE_JSON = JSON.stringify({
  translation_ru: 'Сегодня ночью сияют звёзды',
  translation_en: 'The stars are shining tonight',
  pronunciation: 'оныль пам пёри пиннаё',
  words: [
    { word: '별이', pronunciation: 'пёри', base_form: '별', meaning_ru: 'звезда', meaning_en: 'star', grammar: '이 — частица подлежащего: показывает, кто сияет' },
  ],
  grammar_notes: ['-아요/-어요 — вежливое окончание настоящего времени'],
  review: { score_ru: 7, score_en: -1, feedback: 'Смысл передан, но пропущено слово «ночью» (밤).', corrected_ru: 'Сегодня ночью звёзды светят', corrected_en: '' },
}, null, 1);

export function buildPrompt({ ko, context = [], userRu = '', userEn = '', songTitle = '' }) {
  const hasUser = !!(userRu.trim() || userEn.trim());
  return [
    songTitle && `Песня: ${songTitle}`,
    context.length ? `Соседние строки (для понимания смысла):\n${context.join('\n')}` : '',
    `Разбери эту строку:\n${ko}`,
    hasUser
      ? `Перевод ученика:\nрусский: ${userRu.trim() || '(нет)'}\nанглийский: ${userEn.trim() || '(нет)'}\nОцени его перевод (поле review).`
      : 'Ученик не прислал перевод, поле review = null.',
  ].filter(Boolean).join('\n\n');
}

/* ---------- Подбор слов по теме для карточек ---------- */

export const WORDS_SYSTEM = `Ты — преподаватель корейского языка и составляешь карточки слов для русскоязычного ученика, \
который учит корейский с нуля. Выбирай самые полезные и частотные слова темы, сначала простые. \
Слова давай в словарной форме (глаголы и прилагательные на -다). Произношение пиши кириллицей по системе Концевича. \
Пример — короткое простое предложение (3–6 слов) в вежливом стиле -아요/-어요, где слово используется естественно.`;

export const WordListSchema = z.object({
  words: z.array(z.object({
    ko: z.string().describe('слово хангылем в словарной форме'),
    pron: z.string().describe('произношение кириллицей (Концевич)'),
    ru: z.string().describe('перевод на русский, 1–3 варианта через запятую'),
    en: z.string().describe('перевод на английский'),
    example: z.string().describe('короткий пример на корейском'),
    example_ru: z.string().describe('перевод примера на русский'),
  })),
});

export function wordsJsonSchema() {
  const { $schema, ...schema } = z.toJSONSchema(WordListSchema);
  return schema;
}

export const WORDS_EXAMPLE_JSON = JSON.stringify({
  words: [
    { ko: '사과', pron: 'сагва', ru: 'яблоко', en: 'apple', example: '사과를 먹어요', example_ru: 'Я ем яблоко' },
  ],
}, null, 1);

export function buildWordsPrompt({ topic, count, exclude = [], lookup = '' }) {
  if (lookup) {
    return [
      `Ученик хочет добавить карточку для слова: «${lookup}».`,
      'Если это корейское слово (или его форма) — дай его словарную форму и перевод.',
      'Если это русское или английское слово — дай самый употребительный корейский перевод. ' +
        'Если есть несколько равноценных вариантов (например, разные значения), дай до 3 вариантов, первым — самый частый.',
      'Обычно в words один элемент.',
    ].join('\n');
  }
  return [
    `Тема: ${topic}`,
    `Подбери ${count} новых слов по этой теме.`,
    exclude.length
      ? `Ученик уже знает эти слова, их НЕ предлагай (и их формы тоже):\n${exclude.join(', ')}`
      : '',
  ].filter(Boolean).join('\n\n');
}

const HANGUL_RE = /[가-힯]/;

/** Чистит список слов: убирает пустые, без хангыля и дубли */
export function normalizeWords(raw, exclude = []) {
  const list = Array.isArray(raw?.words) ? raw.words : Array.isArray(raw) ? raw : null;
  if (!list) return null;
  const seen = new Set(exclude.map((x) => x.trim()));
  const out = [];
  for (const w of list) {
    const ko = String(w?.ko ?? '').trim();
    if (!ko || !HANGUL_RE.test(ko) || seen.has(ko)) continue;
    seen.add(ko);
    const s = (v) => (v == null ? '' : String(v).trim());
    out.push({ ko, pron: s(w.pron), ru: s(w.ru), en: s(w.en), example: s(w.example), exampleRu: s(w.example_ru ?? w.exampleRu) });
  }
  return out;
}

/** Мягко чинит мелкие отклонения (числа строкой, пропущенные поля) и проверяет структуру */
export function normalizeAnalysis(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const str = (v) => (v == null ? '' : String(v));
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : -1);
  const fixed = {
    translation_ru: str(raw.translation_ru),
    translation_en: str(raw.translation_en),
    pronunciation: str(raw.pronunciation),
    words: Array.isArray(raw.words)
      ? raw.words.map((w) => ({
          word: str(w?.word), pronunciation: str(w?.pronunciation), base_form: str(w?.base_form),
          meaning_ru: str(w?.meaning_ru), meaning_en: str(w?.meaning_en), grammar: str(w?.grammar),
        }))
      : [],
    grammar_notes: Array.isArray(raw.grammar_notes) ? raw.grammar_notes.map(str) : [],
    review: raw.review && typeof raw.review === 'object'
      ? {
          score_ru: num(raw.review.score_ru), score_en: num(raw.review.score_en), feedback: str(raw.review.feedback),
          corrected_ru: str(raw.review.corrected_ru), corrected_en: str(raw.review.corrected_en),
        }
      : null,
  };
  const ok = AnalysisSchema.safeParse(fixed);
  if (!ok.success || !fixed.translation_ru || fixed.words.length === 0) return null;
  return ok.data;
}
