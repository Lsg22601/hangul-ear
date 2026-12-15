// Новая версия сайта без ручного обновления страницы.
// При сборке в сайт зашивается метка версии, а рядом кладётся version.json с той же меткой.
// Открытая вкладка время от времени сверяет их: если на сервере уже другая сборка —
//   вкладка в фоне (человек на неё не смотрит) и ничего не набрано → тихо перезагружаемся;
//   вкладка на экране → показываем плашку «Вышла новая версия» с кнопкой «Обновить».
// Прогресс хранится в localStorage сразу, поэтому перезагрузка его не теряет.
import { useEffect, useState } from 'react';

const CURRENT = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
const EVERY = 10 * 60 * 1000; // как часто проверять, пока вкладка открыта
const MIN_GAP = 60 * 1000; // не чаще раза в минуту (при переключениях вкладок)

let fresh = null; // метка новой версии, если она вышла
let lastCheck = 0;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

// что-то набрано в поле — тихо не перезагружаем, чтобы не потерять текст
const typing = () => [...document.querySelectorAll('input, textarea')].some((el) =>
  !['checkbox', 'radio', 'range', 'hidden', 'file', 'color'].includes(el.type) && el.value.trim() !== '');

export function reloadToNew() {
  location.reload();
}

async function check() {
  if (Date.now() - lastCheck < MIN_GAP) return;
  lastCheck = Date.now();
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const { version } = await res.json();
    if (!version || version === CURRENT) return;
    if (fresh !== version) { fresh = version; emit(); }
    if (document.hidden && !typing()) reloadToNew();
  } catch { /* нет сети — проверим позже */ }
}

if (import.meta.env.PROD) {
  setInterval(check, EVERY);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) check();
    else if (fresh && !typing()) reloadToNew(); // человек ушёл с вкладки — самое время обновиться
  });
  window.addEventListener('online', check);
  window.addEventListener('focus', check);
}

/** Вышла ли новая версия сайта (метка новой версии или null) */
export function useNewVersion() {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return fresh;
}

export const appVersion = CURRENT;
