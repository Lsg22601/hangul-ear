// ИИ-разбор строк песни через Claude API.
// Модуль подгружается только при первом обращении к ИИ, чтобы не утяжелять сайт.
import Anthropic from '@anthropic-ai/sdk';
import { z } from 'zod';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { getAiSettings } from './aiSettings';

const SYSTEM = `Ты — терпеливый преподаватель корейского языка. Твой ученик говорит по-русски и учит корейский с нуля, \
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

const AnalysisSchema = z.object({
  translation_ru: z.string(),
  translation_en: z.string(),
  pronunciation: z.string().describe('произношение всей строки кириллицей'),
  words: z.array(WordSchema),
  grammar_notes: z.array(z.string()).describe('1–3 главные грамматические конструкции строки, по одному предложению'),
  review: ReviewSchema.nullable().describe('null, если ученик не прислал своего перевода'),
});

function client() {
  const { apiKey } = getAiSettings();
  if (!apiKey) throw new AiError('no-key', 'Сначала добавьте API-ключ на странице «Настройки ИИ».');
  // Ключ хранится в браузере пользователя и отправляется только на api.anthropic.com
  return new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
}

export class AiError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function explain(err) {
  if (err instanceof AiError) return err;
  if (err instanceof Anthropic.AuthenticationError) return new AiError('auth', 'Ключ не подошёл. Проверьте, что скопировали его полностью, и что ключ не удалён в Claude Console.');
  if (err instanceof Anthropic.PermissionDeniedError) return new AiError('perm', 'У ключа нет доступа к этой модели. Попробуйте другую модель в настройках.');
  if (err instanceof Anthropic.NotFoundError) return new AiError('model', 'Модель не найдена. Выберите другую модель в настройках.');
  if (err instanceof Anthropic.RateLimitError) return new AiError('rate', 'Слишком много запросов подряд. Подождите минуту и попробуйте снова.');
  if (err instanceof Anthropic.PaymentRequiredError) return new AiError('billing', 'На счёте Claude Console закончились средства. Пополните баланс в разделе Billing.');
  if (err instanceof Anthropic.BadRequestError) {
    const msg = String(err.message || '');
    if (/credit|balance|billing/i.test(msg)) return new AiError('billing', 'На счёте Claude Console недостаточно средств. Пополните баланс в разделе Billing.');
    return new AiError('bad', 'Сервис отклонил запрос: ' + msg);
  }
  if (err instanceof Anthropic.OverloadedError || err instanceof Anthropic.InternalServerError || err instanceof Anthropic.ServiceUnavailableError)
    return new AiError('server', 'Сервис Claude временно перегружен. Попробуйте через минуту.');
  if (err instanceof Anthropic.APIConnectionError) return new AiError('net', 'Нет связи с api.anthropic.com. Проверьте интернет.');
  if (err instanceof Anthropic.APIError) return new AiError('api', `Ошибка API (${err.status}): ${err.message}`);
  return new AiError('unknown', 'Неожиданная ошибка: ' + (err?.message || err));
}

/** Бесплатная проверка ключа: запрос информации о модели (токены не тратятся) */
export async function testKey() {
  try {
    const m = await client().models.retrieve(getAiSettings().model);
    return m.display_name || m.id;
  } catch (e) {
    throw explain(e);
  }
}

/**
 * Разбор строки: перевод, слова, грамматика и (если есть) проверка перевода ученика.
 * context — соседние строки песни, чтобы перевод учитывал смысл.
 */
export async function analyzeLine({ ko, context = [], userRu = '', userEn = '', songTitle = '' }) {
  const { model } = getAiSettings();
  const hasUser = !!(userRu.trim() || userEn.trim());
  const prompt = [
    songTitle && `Песня: ${songTitle}`,
    context.length ? `Соседние строки (для понимания смысла):\n${context.join('\n')}` : '',
    `Разбери эту строку:\n${ko}`,
    hasUser
      ? `Перевод ученика:\nрусский: ${userRu.trim() || '(нет)'}\nанглийский: ${userEn.trim() || '(нет)'}\nОцени его перевод (поле review).`
      : 'Ученик не прислал перевод, поле review = null.',
  ].filter(Boolean).join('\n\n');

  const params = {
    model,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: 'medium', format: betaZodOutputFormat(AnalysisSchema) },
    messages: [{ role: 'user', content: prompt }],
  };
  // Если модель откажется отвечать, сервер сам повторит запрос на запасной модели.
  // Для Haiku серверного запасного варианта нет.
  if (model !== 'claude-haiku-5-5') {
    params.betas = ['server-side-fallback-2026-07-01'];
    params.fallbacks = 'default';
  }

  let res;
  try {
    res = await client().beta.messages.parse(params);
  } catch (e) {
    throw explain(e);
  }
  if (res.stop_reason === 'refusal') throw new AiError('refusal', 'Модель отказалась разбирать эту строку. Попробуйте другую модель в настройках.');
  if (res.stop_reason === 'max_tokens') throw new AiError('long', 'Ответ получился слишком длинным и оборвался. Попробуйте ещё раз.');
  if (!res.parsed_output) throw new AiError('parse', 'Не удалось прочитать ответ модели. Попробуйте ещё раз.');
  return { ...res.parsed_output, model: res.model, reviewedRu: userRu, reviewedEn: userEn, at: Date.now() };
}
