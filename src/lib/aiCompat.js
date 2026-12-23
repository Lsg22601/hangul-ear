// DeepSeek и Qwen: оба дают API в формате «chat completions» и принимают запросы прямо из браузера.
import { getAiSettings, PROVIDERS, baseUrlFor, hasCustomBaseUrl } from './aiSettings';
import {
  AiError, SYSTEM, EXAMPLE_JSON, buildPrompt, analysisJsonSchema, normalizeAnalysis,
  WORDS_SYSTEM, WORDS_EXAMPLE_JSON, buildWordsPrompt, wordsJsonSchema, normalizeWords,
} from './aiSchema';
import {
  talkSystem, talkPrompt, TalkTurnSchema, TALK_EXAMPLE, normalizeTurn, REVIEW_SYSTEM, reviewPrompt, TalkReviewSchema, REVIEW_EXAMPLE, normalizeReview, jsonSchema,
} from './talk';

const baseUrl = (p) => baseUrlFor(p, getAiSettings());
const custom = (p) => hasCustomBaseUrl(p, getAiSettings());

function httpError(p, status, msg) {
  const name = PROVIDERS[p].name;
  const detail = msg ? ` (${msg})` : '';
  if (status === 401)
    return new AiError('auth', p === 'qwen'
      ? 'Ключ не подошёл. Проверьте ключ и регион в настройках: ключ из Сингапура не работает с Пекином, и наоборот.'
      : 'Ключ не подошёл. Проверьте, что скопировали его полностью и что он не удалён.');
  if (status === 402) return new AiError('billing', `На счёте ${name} закончились средства. Пополните баланс.`);
  if (status === 403) return new AiError('perm', `У ключа нет доступа к этой модели${p === 'qwen' ? ' (возможно, модель не активирована в Model Studio)' : ''}. Попробуйте другую модель.${detail}`);
  if (status === 404) return new AiError('model', custom(p)
    ? `Адрес или модель не найдены (404). Проверьте base URL в настройках (обычно он заканчивается на «/v1») и название модели.${detail}`
    : `Модель не найдена. Проверьте название модели в настройках.${detail}`);
  if (status === 429) return new AiError('rate', `Слишком много запросов или исчерпана квота ${name}. Подождите минуту и попробуйте снова.${detail}`);
  if (status >= 500) return new AiError('server', `Сервис ${name} временно недоступен. Попробуйте через минуту.`);
  if (/model/i.test(msg || '') && /(not exist|not found|invalid|unsupported)/i.test(msg)) return new AiError('model', `Модель не найдена или не поддерживается.${detail}`);
  if (/balance|insufficient|arrear|quota/i.test(msg || '')) return new AiError('billing', `Недостаточно средств или квоты на счёте ${name}.${detail}`);
  return new AiError('bad', `${name} отклонил запрос${detail}`);
}

async function call(p, path, { method = 'GET', body } = {}) {
  const key = getAiSettings().keys[p];
  if (!key) throw new AiError('no-key', `Сначала добавьте API-ключ ${PROVIDERS[p].name} на странице «Настройки ИИ».`);
  const url = baseUrl(p) + path;
  let res;
  try {
    res = await fetch(url, {
      method,
      headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new AiError('net', custom(p)
      ? `Нет связи с ${new URL(url).host}. Проверьте интернет и base URL: сервер должен быть доступен и разрешать запросы из браузера (CORS).`
      : `Нет связи с ${new URL(url).host}. Проверьте интернет.`);
  }
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch { /* не JSON */ }
  if (!res.ok) throw httpError(p, res.status, data?.error?.message || data?.message || text.slice(0, 200));
  return data;
}

/** Проверка ключа: список моделей (токены не тратятся) */
export async function testKey(p) {
  const model = getAiSettings().models[p];
  const data = await call(p, '/models');
  const ids = (data?.data || []).map((m) => m.id);
  if (ids.length && !ids.includes(model)) return `${model}. Ключ работает, но такой модели нет в списке доступных: проверьте её название`;
  return model;
}

function extractJson(text) {
  const t = (text || '').trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(t); } catch { /* попробуем вырезать объект */ }
  const a = t.indexOf('{'), b = t.lastIndexOf('}');
  if (a >= 0 && b > a) {
    try { return JSON.parse(t.slice(a, b + 1)); } catch { /* сдаёмся */ }
  }
  return null;
}

export async function analyzeLine(p, args) {
  const parsed = await jsonRequest(p, {
    system: `${SYSTEM}\n\nОтвечай только одним JSON-объектом без пояснений вокруг. Структура JSON — как в этом примере (значения замени своими, в words — все слова строки):\n${EXAMPLE_JSON}`,
    user: buildPrompt(args),
    schemaName: 'line_analysis',
    schema: analysisJsonSchema(),
    normalize: normalizeAnalysis,
  });
  return parsed;
}

/** Подбор новых слов по теме для карточек */
export async function generateWords(p, args) {
  const { value } = await jsonRequest(p, {
    system: `${WORDS_SYSTEM}\n\nОтвечай только одним JSON-объектом без пояснений вокруг. Структура JSON — как в этом примере:\n${WORDS_EXAMPLE_JSON}`,
    user: buildWordsPrompt(args),
    schemaName: 'word_list',
    schema: wordsJsonSchema(),
    normalize: (raw) => {
      const w = normalizeWords(raw, args.exclude);
      return w ? { value: w } : null;
    },
  });
  return value;
}

/** Запрос с ответом в JSON: строгая схема (Qwen) или JSON-режим (DeepSeek), с одним повтором */
async function jsonRequest(p, { system, user, schemaName, schema, normalize }) {
  const model = getAiSettings().models[p];
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
  const body = { model, messages };
  // Qwen умеет строгую схему; DeepSeek — только «любой JSON-объект»
  body.response_format = p === 'qwen'
    ? { type: 'json_schema', json_schema: { name: schemaName, schema, strict: true } }
    : { type: 'json_object' };

  let lastProblem = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    let data;
    try {
      data = await call(p, '/chat/completions', { method: 'POST', body });
    } catch (e) {
      // Если у выбранной модели Qwen нет строгой схемы — повторяем в обычном JSON-режиме
      if (p === 'qwen' && e.code === 'bad' && body.response_format.type === 'json_schema') {
        body.response_format = { type: 'json_object' };
        continue;
      }
      throw e;
    }
    const choice = data?.choices?.[0];
    if (choice?.finish_reason === 'length') throw new AiError('long', 'Ответ получился слишком длинным и оборвался. Попробуйте ещё раз.');
    if (choice?.finish_reason === 'content_filter') throw new AiError('refusal', 'Модель отказалась отвечать (сработал фильтр). Попробуйте другого провайдера.');
    const parsed = normalize(extractJson(choice?.message?.content));
    if (parsed) return { ...parsed, model: data.model || model };
    // DeepSeek иногда возвращает пустой ответ в JSON-режиме — пробуем ещё раз
    lastProblem = choice?.message?.content?.trim() ? 'format' : 'empty';
  }
  throw new AiError('parse', lastProblem === 'empty'
    ? 'Модель вернула пустой ответ. Попробуйте ещё раз.'
    : 'Модель ответила не в том формате. Попробуйте ещё раз или выберите другую модель.');
}

/** Ответ персонажа на реплику ученика («Диалог с ИИ») */
export async function talkTurn(p, args) {
  return (await jsonRequest(p, {
    system: `${talkSystem(args)}\n\nОтвечай только одним JSON-объектом без пояснений вокруг. Структура JSON — как в этом примере:\n${TALK_EXAMPLE}`,
    user: talkPrompt(args),
    schemaName: 'talk_turn',
    schema: jsonSchema(TalkTurnSchema),
    normalize: (raw) => { const value = normalizeTurn(raw, args.talk.goals.length); return value && { value }; },
  })).value;
}

/** Разбор всего разговора */
export async function talkReview(p, args) {
  return (await jsonRequest(p, {
    system: `${REVIEW_SYSTEM}\n\nОтвечай только одним JSON-объектом без пояснений вокруг. Структура JSON — как в этом примере:\n${REVIEW_EXAMPLE}`,
    user: reviewPrompt(args),
    schemaName: 'talk_review',
    schema: jsonSchema(TalkReviewSchema),
    normalize: (raw) => { const value = normalizeReview(raw); return value && { value }; },
  })).value;
}
