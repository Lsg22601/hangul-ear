// Единая точка входа для ИИ: выбирает провайдера из настроек.
// SDK Claude подгружается только для Claude, модуль DeepSeek/Qwen — только для них.
import { getAiSettings, PROVIDERS } from './aiSettings';

export async function testKey() {
  const p = getAiSettings().provider;
  if (p === 'claude') return (await import('./ai.js')).testKey();
  return (await import('./aiCompat.js')).testKey(p);
}

/** Новые слова по теме: {topic, count, exclude} → [{ko, pron, ru, en, example, exampleRu}] */
export async function generateWords(args) {
  const p = getAiSettings().provider;
  if (p === 'claude') return (await import('./ai.js')).generateWords(args);
  return (await import('./aiCompat.js')).generateWords(p, args);
}

/** Карточка по одному слову (корейскому, русскому или английскому): 1–3 варианта */
export async function lookupWord(text) {
  return generateWords({ lookup: text.trim(), count: 1, exclude: [] });
}

export async function analyzeLine(args) {
  const s = getAiSettings();
  const p = s.provider;
  const result = p === 'claude'
    ? await (await import('./ai.js')).analyzeLine(args)
    : await (await import('./aiCompat.js')).analyzeLine(p, args);
  return {
    model: s.models[p],
    ...result,
    provider: PROVIDERS[p].name,
    reviewedRu: args.userRu || '',
    reviewedEn: args.userEn || '',
    at: Date.now(),
  };
}

/** «Диалог с ИИ»: {talk, level, lines, text} → {ko, ru, goals, hints, finished} */
export async function talkTurn(args) {
  const p = getAiSettings().provider;
  if (p === 'claude') return (await import('./ai.js')).talkTurn(args);
  return (await import('./aiCompat.js')).talkTurn(p, args);
}

/** Разбор разговора: {talk, level, lines} → {summary, good, mistakes, words, tip} */
export async function talkReview(args) {
  const p = getAiSettings().provider;
  if (p === 'claude') return (await import('./ai.js')).talkReview(args);
  return (await import('./aiCompat.js')).talkReview(p, args);
}
