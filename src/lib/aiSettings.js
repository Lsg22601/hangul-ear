// Настройки ИИ-ассистента. Хранятся отдельно от прогресса и НЕ попадают в резервную копию,
// чтобы ключ случайно не оказался в файле, который вы куда-то отправите.
import { useSyncExternalStore } from 'react';

const KEY = 'hangul-ear-ai';

export const MODELS = [
  { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', note: 'лучшее качество объяснений (рекомендуется)', price: '$4 / $20' },
  { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', note: 'быстрее и дешевле, тоже хорошо объясняет', price: '$2 / $10' },
  { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'самый дешёвый и быстрый', price: '$0.10 / $0.50' },
];

const defaults = { apiKey: '', model: MODELS[0].id };

function load() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || '{}') };
  } catch {
    return { ...defaults };
  }
}

let settings = load();
const listeners = new Set();

export function useAiSettings() {
  return useSyncExternalStore(
    (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    () => settings,
  );
}

export const getAiSettings = () => settings;

export function saveAiSettings(patch) {
  settings = { ...settings, ...patch };
  localStorage.setItem(KEY, JSON.stringify(settings));
  listeners.forEach((l) => l());
}

export function clearApiKey() {
  saveAiSettings({ apiKey: '' });
}

export const hasApiKey = () => !!settings.apiKey;

/** sk-ant-api03-abc…xyz → «sk-ant-…xyz» для отображения */
export function maskKey(k) {
  if (!k) return '';
  return k.slice(0, 7) + '…' + k.slice(-4);
}
