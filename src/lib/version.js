// Новая версия сайта: как о ней узнать.
// При сборке в сайт зашивается метка версии, а рядом кладётся version.json с той же меткой.
// Открытая вкладка сверяет их сразу после запуска, раз в несколько минут и при возврате на неё.
// На сервере другая сборка → плашка «Вышла новая версия» с кнопкой «Обновить».
// Сами страницу не перезагружаем: иначе обновление проходит незаметно.
// Если человек открыл уже новую версию, плашка говорит «Сайт обновлён» (метка прошлой версии — в браузере).
import { useEffect, useState } from 'react';

const CURRENT = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
const SEEN = 'hangul-ear-version'; // версия, о которой человек уже знает
const START = 2000; // первая проверка после запуска
const EVERY = 5 * 60 * 1000; // как часто проверять, пока вкладка открыта
const MIN_GAP = 15 * 1000; // не чаще при переключениях вкладок

let fresh = null; // метка новой версии, если она вышла
let lastCheck = 0;
const subs = new Set();
const emit = () => subs.forEach((f) => f());

export const markVersionSeen = (v = CURRENT) => localStorage.setItem(SEEN, v);

/** Открыта версия новее той, что была в этом браузере. known — человек уже бывал на сайте */
export function wasUpdated(known) {
  if (!import.meta.env.PROD) return false;
  const seen = localStorage.getItem(SEEN);
  return seen ? seen !== CURRENT : known;
}

export function reloadToNew() {
  if (fresh) markVersionSeen(fresh); // человек обновил сам — второй раз не сообщаем
  location.reload();
}

async function check() {
  if (Date.now() - lastCheck < MIN_GAP) return;
  lastCheck = Date.now();
  try {
    const res = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) return;
    const { version } = await res.json();
    if (!version || version === CURRENT || fresh === version) return;
    fresh = version;
    emit();
  } catch { /* нет сети — проверим позже */ }
}

if (import.meta.env.PROD) {
  setTimeout(check, START);
  setInterval(check, EVERY);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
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
