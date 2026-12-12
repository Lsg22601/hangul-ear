// Аккаунты и облачное хранение прогресса (Supabase).
// Прогресс по-прежнему живёт в localStorage (быстро и работает без сети),
// а после каждой правки через ~1,5 с копируется в таблицу progress аккаунта.
import { useSyncExternalStore } from 'react';
import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './cloudConfig';
import { getState, replaceState, subscribeStore, localSavedAt, freshState, STORE_KEY } from './storage';

// Ссылка из письма (приглашение, сброс пароля) приходит в адресе: #access_token=…&type=invite
const linkParams = new URLSearchParams(window.location.hash.replace(/^#\/?/, ''));
export const authLinkType = linkParams.get('type'); // invite | recovery | signup | magiclink | null
export const authLinkError = linkParams.get('error_description') || (linkParams.get('error') ? 'Ссылка не сработала' : '');
if (authLinkError) history.replaceState(null, '', window.location.pathname + window.location.search);

export const cloudConfigured = !!(SUPABASE_URL && SUPABASE_ANON_KEY);

export const supabase = cloudConfigured
  ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { flowType: 'implicit', persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'hangul-ear-auth' },
    })
  : null;

/** Адрес, куда ведут ссылки из писем: эта же страница сайта */
export const siteUrl = () => window.location.origin + window.location.pathname;

const TABLE = 'progress';
const OWNER = 'hangul-ear-owner'; // чей прогресс лежит в этом браузере
const SYNCED = 'hangul-ear-synced-at'; // какая локальная версия уже в облаке
const REMOTE_AT = 'hangul-ear-remote-at'; // updated_at облачной версии, которую мы видели
const LOCAL_KEYS = [STORE_KEY, 'hangul-ear-saved-at', OWNER, SYNCED, REMOTE_AT];

/* ---------- Состояние синхронизации для интерфейса ---------- */

let status = 'idle'; // idle | loading | pending | saving | saved | offline | error
const statusSubs = new Set();
function setStatus(s) {
  if (s === status) return;
  status = s;
  statusSubs.forEach((f) => f());
}
export function useSyncStatus() {
  return useSyncExternalStore((cb) => { statusSubs.add(cb); return () => statusSubs.delete(cb); }, () => status);
}
export const SYNC_LABELS = {
  idle: '', loading: 'загрузка…', pending: 'сохраняю…', saving: 'сохраняю…',
  saved: 'сохранено в облаке', offline: 'нет сети — сохраню позже', error: 'не удалось сохранить',
};

/* ---------- Синхронизация ---------- */

let user = null;
let timer = null;
let queue = Promise.resolve();
let unsubStore = null;

export const currentUser = () => user;
const pending = () => localSavedAt() > Number(localStorage.getItem(SYNCED) || 0);

async function fetchRemote() {
  const { data, error } = await supabase.from(TABLE).select('data, updated_at').eq('user_id', user.id).maybeSingle();
  if (error) throw error;
  return data;
}

async function doPush() {
  clearTimeout(timer);
  timer = null;
  if (!user || !pending()) return;
  const at = localSavedAt();
  setStatus('saving');
  const { data, error } = await supabase
    .from(TABLE)
    .upsert({ user_id: user.id, data: getState(), updated_at: new Date().toISOString() })
    .select('updated_at')
    .single();
  if (error) {
    console.error('Облако: не удалось сохранить', error);
    setStatus(navigator.onLine ? 'error' : 'offline');
    return;
  }
  localStorage.setItem(SYNCED, String(at));
  localStorage.setItem(REMOTE_AT, data.updated_at);
  setStatus(pending() ? 'pending' : 'saved');
}

/** Отправить изменения сейчас (очередью, по одному запросу) */
export function pushNow() {
  queue = queue.then(doPush, doPush);
  return queue;
}

function schedule() {
  setStatus('pending');
  clearTimeout(timer);
  timer = setTimeout(pushNow, 1500);
}

/** Взять облачную версию, если она новее того, что есть здесь */
async function pull() {
  if (!user || pending()) return;
  try {
    const remote = await fetchRemote();
    if (remote && remote.updated_at !== localStorage.getItem(REMOTE_AT)) applyRemote(remote);
  } catch {
    /* нет сети — попробуем в другой раз */
  }
}

function applyRemote(remote) {
  const at = Date.parse(remote.updated_at);
  replaceState(remote.data, at);
  localStorage.setItem(SYNCED, String(at));
  localStorage.setItem(REMOTE_AT, remote.updated_at);
  setStatus('saved');
}

function onVisibility() {
  if (document.visibilityState === 'hidden') { if (pending()) pushNow(); }
  else pull();
}
function onOnline() {
  if (pending()) pushNow();
}

/** Сколько всего сделано: чтобы при первом входе не затереть больший прогресс меньшим */
function progressScore(s) {
  if (!s) return 0;
  const lines = (s.songs || []).reduce((a, x) => a + Object.keys(x.progress || {}).length, 0);
  const letters = Object.values(s.letters || {}).reduce((a, l) => a + (l.ok || 0) + (l.bad || 0), 0);
  return (s.cards?.length || 0) * 3 + lines * 3 + (s.songs?.length || 0) * 5 + (s.days?.length || 0) * 2 + letters + Object.keys(s.grammar || {}).length * 2;
}

/** После входа: свести прогресс этого браузера и облака, дальше сохранять автоматически */
export async function startSync(u) {
  user = u;
  setStatus('loading');
  const owner = localStorage.getItem(OWNER);
  const legacy = !owner; // прогресс из времени до аккаунтов (или первый вход в этом браузере)
  if (owner !== u.id) {
    if (owner) {
      // в браузере прогресс другого аккаунта — начинаем с чистого листа
      replaceState(freshState(), 0);
      localStorage.setItem(OWNER, u.id);
    } else {
      // прогресс, накопленный до появления аккаунтов: сохраним копию на всякий случай
      const raw = localStorage.getItem(STORE_KEY);
      if (raw) localStorage.setItem('hangul-ear-before-login', raw);
    }
    localStorage.removeItem(SYNCED);
    localStorage.removeItem(REMOTE_AT);
  }

  try {
    const remote = await fetchRemote();
    if (!remote) {
      // первый вход: переносим в облако то, что уже есть на устройстве
      localStorage.setItem('hangul-ear-saved-at', String(Math.max(1, localSavedAt())));
      await pushNow();
    } else if (legacy && progressScore(getState()) > progressScore(remote.data)) {
      // в этом браузере прогресса больше, чем в облаке (например, учились тут до появления аккаунтов)
      localStorage.setItem('hangul-ear-saved-at', String(Date.now()));
      await pushNow();
    } else if (pending() && localSavedAt() > Date.parse(remote.updated_at)) {
      await pushNow(); // правки, сделанные здесь без сети, новее облачных
    } else {
      applyRemote(remote);
    }
    // хозяин данных в браузере запоминается только после удачной сверки с облаком
    localStorage.setItem(OWNER, u.id);
  } catch (e) {
    console.error('Облако: не удалось загрузить прогресс', e);
    setStatus('offline');
  }

  unsubStore?.();
  unsubStore = subscribeStore(() => { if (pending()) schedule(); });
  document.addEventListener('visibilitychange', onVisibility);
  window.addEventListener('online', onOnline);
}

/** Выйти: дослать изменения, убрать прогресс аккаунта из браузера */
export async function signOut() {
  if (pending()) await pushNow();
  unsubStore?.();
  document.removeEventListener('visibilitychange', onVisibility);
  window.removeEventListener('online', onOnline);
  user = null;
  await supabase.auth.signOut();
  LOCAL_KEYS.forEach((k) => localStorage.removeItem(k));
  window.location.replace(siteUrl());
}
