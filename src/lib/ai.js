// ИИ-разбор строк песни через Claude API (официальный SDK Anthropic).
// Модуль подгружается только при первом обращении к Claude, чтобы не утяжелять сайт.
import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { getAiSettings, baseUrlFor, hasCustomBaseUrl } from './aiSettings';
import {
  AiError, SYSTEM, AnalysisSchema, buildPrompt, WORDS_SYSTEM, WordListSchema, buildWordsPrompt, normalizeWords,
} from './aiSchema';
import {
  talkSystem, talkPrompt, TalkTurnSchema, normalizeTurn, REVIEW_SYSTEM, reviewPrompt, TalkReviewSchema, normalizeReview,
} from './talk';

function client() {
  const apiKey = getAiSettings().keys.claude;
  if (!apiKey) throw new AiError('no-key', 'Сначала добавьте API-ключ Claude на странице «Настройки ИИ».');
  // Ключ хранится в браузере пользователя и отправляется только на api.anthropic.com
  // или на свой адрес (прокси), если он задан в настройках
  const opts = { apiKey, dangerouslyAllowBrowser: true };
  if (hasCustomBaseUrl('claude', getAiSettings())) opts.baseURL = baseUrlFor('claude', getAiSettings());
  return new Anthropic(opts);
}

function explain(err) {
  if (err instanceof AiError) return err;
  if (err instanceof Anthropic.AuthenticationError) return new AiError('auth', 'Ключ не подошёл. Проверьте, что скопировали его полностью, и что ключ не удалён в Claude Console.');
  if (err instanceof Anthropic.PermissionDeniedError) return new AiError('perm', 'У ключа нет доступа к этой модели. Попробуйте другую модель в настройках.');
  if (err instanceof Anthropic.NotFoundError) return new AiError('model', hasCustomBaseUrl('claude', getAiSettings())
    ? 'Адрес или модель не найдены (404). Проверьте base URL в настройках (без «/v1» в конце) и название модели.'
    : 'Модель не найдена. Выберите другую модель в настройках.');
  if (err instanceof Anthropic.RateLimitError) return new AiError('rate', 'Слишком много запросов подряд. Подождите минуту и попробуйте снова.');
  if (err instanceof Anthropic.PaymentRequiredError) return new AiError('billing', 'На счёте Claude Console закончились средства. Пополните баланс в разделе Billing.');
  if (err instanceof Anthropic.BadRequestError) {
    const msg = String(err.message || '');
    if (/credit|balance|billing/i.test(msg)) return new AiError('billing', 'На счёте Claude Console недостаточно средств. Пополните баланс в разделе Billing.');
    return new AiError('bad', 'Сервис отклонил запрос: ' + msg);
  }
  if (err instanceof Anthropic.OverloadedError || err instanceof Anthropic.InternalServerError || err instanceof Anthropic.ServiceUnavailableError)
    return new AiError('server', 'Сервис Claude временно перегружен. Попробуйте через минуту.');
  if (err instanceof Anthropic.APIConnectionError) {
    const s = getAiSettings();
    const host = new URL(baseUrlFor('claude', s)).host;
    return new AiError('net', hasCustomBaseUrl('claude', s)
      ? `Нет связи с ${host}. Проверьте интернет и base URL: сервер должен быть доступен и разрешать запросы из браузера (CORS).`
      : `Нет связи с ${host}. Проверьте интернет.`);
  }
  if (err instanceof Anthropic.APIError) return new AiError('api', `Ошибка API (${err.status}): ${err.message}`);
  return new AiError('unknown', 'Неожиданная ошибка: ' + (err?.message || err));
}

/** Бесплатная проверка ключа: запрос информации о модели (токены не тратятся) */
export async function testKey() {
  try {
    const m = await client().models.retrieve(getAiSettings().models.claude);
    return m.display_name || m.id;
  } catch (e) {
    throw explain(e);
  }
}

/** Разбор строки: перевод, слова, грамматика и (если есть) проверка перевода ученика */
export async function analyzeLine(args) {
  const model = getAiSettings().models.claude;
  const params = {
    model,
    max_tokens: 16000,
    system: SYSTEM,
    output_config: { effort: 'medium', format: betaZodOutputFormat(AnalysisSchema) },
    messages: [{ role: 'user', content: buildPrompt(args) }],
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
  return res.parsed_output;
}

/** Подбор новых слов по теме для карточек */
export async function generateWords(args) {
  const model = getAiSettings().models.claude;
  const params = {
    model,
    max_tokens: 8000,
    system: WORDS_SYSTEM,
    output_config: { effort: 'low', format: betaZodOutputFormat(WordListSchema) },
    messages: [{ role: 'user', content: buildWordsPrompt(args) }],
  };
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
  if (res.stop_reason === 'refusal') throw new AiError('refusal', 'Модель отказалась подбирать слова на эту тему. Попробуйте другую тему.');
  if (res.stop_reason === 'max_tokens') throw new AiError('long', 'Ответ оборвался. Попросите меньше слов за раз.');
  const words = normalizeWords(res.parsed_output, args.exclude);
  if (!words) throw new AiError('parse', 'Не удалось прочитать ответ модели. Попробуйте ещё раз.');
  return words;
}

/** Запрос с ответом по схеме — для «Диалога с ИИ» */
async function structured({ system, user, schema, effort }) {
  const model = getAiSettings().models.claude;
  const params = {
    model,
    max_tokens: 16000,
    system,
    output_config: { effort, format: betaZodOutputFormat(schema) },
    messages: [{ role: 'user', content: user }],
  };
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
  if (res.stop_reason === 'refusal') throw new AiError('refusal', 'Модель отказалась отвечать. Напишите иначе или выберите другую модель в настройках.');
  if (res.stop_reason === 'max_tokens') throw new AiError('long', 'Ответ оборвался. Попробуйте ещё раз.');
  return res.parsed_output;
}

const need = (value) => {
  if (!value) throw new AiError('parse', 'Не удалось прочитать ответ модели. Попробуйте ещё раз.');
  return value;
};

/** Ответ персонажа на реплику ученика */
export async function talkTurn(args) {
  return need(normalizeTurn(await structured({ system: talkSystem(args), user: talkPrompt(args), schema: TalkTurnSchema, effort: 'low' }), args.talk.goals.length));
}

/** Разбор всего разговора */
export async function talkReview(args) {
  return need(normalizeReview(await structured({ system: REVIEW_SYSTEM, user: reviewPrompt(args), schema: TalkReviewSchema, effort: 'medium' })));
}
