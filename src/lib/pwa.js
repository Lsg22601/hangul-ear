// Сайт как приложение на телефоне (PWA): регистрация service worker и кнопка «Установить».
import { useEffect, useState } from 'react';

// service worker — только в собранной версии: в dev-режиме он мешал бы видеть правки
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').catch(() => {});
  });
}

// Chrome на Android присылает событие, по которому можно показать своё окно установки
let deferred = null;
const subs = new Set();
const emit = () => subs.forEach((f) => f());
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; emit(); });
window.addEventListener('appinstalled', () => { deferred = null; emit(); });

const standalone = () => window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
const ua = navigator.userAgent;
export const isIos = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
export const isAndroid = /Android/.test(ua);

export function usePwa() {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    subs.add(f);
    return () => subs.delete(f);
  }, []);
  return {
    installed: standalone(),
    canInstall: !!deferred,
    install: async () => {
      if (!deferred) return false;
      deferred.prompt();
      const { outcome } = await deferred.userChoice;
      deferred = null;
      emit();
      return outcome === 'accepted';
    },
  };
}
