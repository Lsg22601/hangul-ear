// Настройки ИИ-ассистента. Хранятся отдельно от прогресса и НЕ попадают в резервную копию,
// чтобы ключи случайно не оказались в файле, который вы куда-то отправите.
import { useSyncExternalStore } from 'react';

const KEY = 'hangul-ear-ai';

export const PROVIDERS = {
  claude: {
    name: 'Claude',
    org: 'Anthropic',
    keyHint: 'sk-ant-api03-…',
    keyPrefix: 'sk-ant-',
    console: 'https://console.anthropic.com',
    models: [
      { id: 'claude-opus-5-5', name: 'Claude Opus 5.5', note: 'лучшее качество объяснений (рекомендуется)', price: '$4 / $20 за 1 млн токенов' },
      { id: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5', note: 'быстрее и дешевле, тоже хорошо объясняет', price: '$2 / $10 за 1 млн токенов' },
      { id: 'claude-haiku-5-5', name: 'Claude Haiku 5.5', note: 'самый дешёвый и быстрый', price: '$0.10 / $0.50 за 1 млн токенов' },
    ],
    steps: [
      ['Откройте ', 'console.anthropic.com', ' и войдите или зарегистрируйтесь. Это отдельный аккаунт, не тот, что на claude.ai.'],
      ['В разделе Billing пополните баланс: API оплачивается отдельно от подписки Claude.'],
      ['В разделе API Keys нажмите Create Key и скопируйте ключ. Его показывают только один раз.'],
    ],
    server: 'api.anthropic.com (США)',
    strict: true,
  },
  deepseek: {
    name: 'DeepSeek',
    org: 'DeepSeek',
    keyHint: 'sk-…',
    keyPrefix: 'sk-',
    console: 'https://platform.deepseek.com',
    models: [
      { id: 'deepseek-flash', name: 'DeepSeek Flash', note: 'быстрая и очень дешёвая (рекомендуется)', price: '$0.15–0.30 / $0.60–1.20 за 1 млн токенов' },
      { id: 'deepseek-v4-pro', name: 'DeepSeek V4 Pro', note: 'умнее, медленнее и дороже', price: '$0.66–1.32 / $1.98–3.96 за 1 млн токенов' },
    ],
    steps: [
      ['Откройте ', 'platform.deepseek.com', ' и зарегистрируйтесь.'],
      ['В разделе Top up пополните баланс.'],
      ['В разделе API keys нажмите Create new API key и скопируйте ключ.'],
    ],
    priceNote: 'Днём по Европе (в часы пик по Китаю) цена вдвое выше, ночью — ниже.',
    server: 'api.deepseek.com (Китай)',
    strict: false,
  },
  qwen: {
    name: 'Qwen',
    org: 'Alibaba Cloud',
    keyHint: 'sk-…',
    keyPrefix: 'sk-',
    console: 'https://modelstudio.console.alibabacloud.com',
    models: [
      { id: 'qwen3.7-plus', name: 'Qwen 3.7 Plus', note: 'баланс качества и цены (рекомендуется)', price: 'цены в консоли Model Studio' },
      { id: 'qwen4-max', name: 'Qwen 4 Max', note: 'самая умная', price: 'цены в консоли Model Studio' },
      { id: 'qwen3.8-flash', name: 'Qwen 3.8 Flash', note: 'быстрая и дешёвая', price: 'цены в консоли Model Studio' },
    ],
    steps: [
      ['Откройте ', 'modelstudio.console.alibabacloud.com', ' (международная версия) и войдите в аккаунт Alibaba Cloud.'],
      ['Активируйте Model Studio и привяжите способ оплаты. Новым аккаунтам обычно дают бесплатные токены.'],
      ['В разделе API Key создайте ключ и скопируйте его. Ключ работает только в своём регионе.'],
    ],
    server: 'серверы Alibaba Cloud (Сингапур или Пекин)',
    strict: true,
  },
};

export const PROVIDER_IDS = Object.keys(PROVIDERS);

const defaults = {
  provider: 'claude',
  keys: { claude: '', deepseek: '', qwen: '' },
  models: { claude: 'claude-opus-5-5', deepseek: 'deepseek-flash', qwen: 'qwen3.7-plus' },
  qwenRegion: 'intl',
};

function load() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
    const s = { ...defaults, ...raw, keys: { ...defaults.keys, ...raw.keys }, models: { ...defaults.models, ...raw.models } };
    // перенос из первой версии, где был только ключ Claude
    if (raw.apiKey && !s.keys.claude) s.keys.claude = raw.apiKey;
    if (raw.model && !raw.models) s.models.claude = raw.model;
    delete s.apiKey;
    delete s.model;
    return s;
  } catch {
    return structuredClone(defaults);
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

function persist(next) {
  settings = next;
  localStorage.setItem(KEY, JSON.stringify(settings));
  listeners.forEach((l) => l());
}

export function setProvider(provider) {
  persist({ ...settings, provider });
}
export function setKey(provider, key) {
  persist({ ...settings, keys: { ...settings.keys, [provider]: key } });
}
export function setModel(provider, model) {
  persist({ ...settings, models: { ...settings.models, [provider]: model } });
}
export function setQwenRegion(qwenRegion) {
  persist({ ...settings, qwenRegion });
}

export const currentKey = (s = settings) => s.keys[s.provider] || '';
export const currentModel = (s = settings) => s.models[s.provider];
export const hasKey = (s = settings) => !!currentKey(s);

export function modelLabel(s = settings) {
  const p = PROVIDERS[s.provider];
  const id = currentModel(s);
  return p.models.find((m) => m.id === id)?.name || id;
}

/** sk-ant-api03-abc…xyz → «sk-ant-…xyz» для отображения */
export function maskKey(k) {
  if (!k) return '';
  return k.slice(0, 7) + '…' + k.slice(-4);
}
