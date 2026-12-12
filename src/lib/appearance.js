// Оформление: акцентный цвет и шрифт для хангыля. Хранится в этом браузере.
import { useSyncExternalStore } from 'react';

const KEY = 'hangul-ear-look';

// [тёмная тема, светлая тема, цвет текста на кнопке]
export const ACCENTS = {
  pink: { name: 'розовый', dark: '#ff5c8a', light: '#e8457a', on: '#fff' },
  blue: { name: 'синий', dark: '#6c8cff', light: '#4a6cf0', on: '#fff' },
  green: { name: 'зелёный', dark: '#3ccf8e', light: '#15935e', on: '#06210f' },
  violet: { name: 'фиолетовый', dark: '#a78bfa', light: '#7c5cf0', on: '#fff' },
  amber: { name: 'янтарный', dark: '#ffc35c', light: '#c4800c', on: '#2b1d03' },
};

// css — как подключить шрифт; family — имя в font-family
export const FONTS = {
  malgun: { name: 'Malgun Gothic', note: 'системный, как сейчас', family: '"Malgun Gothic", "Apple SD Gothic Neo"' },
  gowun: { name: 'Gowun Dodum', note: 'мягкий, округлый', family: '"Gowun Dodum"', css: 'Gowun+Dodum' },
  noto: { name: 'Noto Sans KR', note: 'чёткий, современный', family: '"Noto Sans KR"', css: 'Noto+Sans+KR:wght@400;500;700' },
  myeongjo: { name: 'Nanum Myeongjo', note: 'с засечками, книжный', family: '"Nanum Myeongjo"', css: 'Nanum+Myeongjo:wght@400;700' },
};

function load() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { accent: ACCENTS[v.accent] ? v.accent : 'pink', font: FONTS[v.font] ? v.font : 'malgun' };
  } catch {
    return { accent: 'pink', font: 'malgun' };
  }
}

let look = load();
const subs = new Set();

/** Применить к странице: переменные --accent / --on-accent и шрифт хангыля */
export function applyLook(theme = document.documentElement.dataset.theme || 'dark') {
  const root = document.documentElement;
  const a = ACCENTS[look.accent];
  root.style.setProperty('--accent', theme === 'light' ? a.light : a.dark);
  root.style.setProperty('--on-accent', a.on);
  const f = FONTS[look.font];
  root.style.setProperty('--font-ko', f.family);
  if (f.css && !document.getElementById('font-' + look.font)) {
    const link = document.createElement('link');
    link.id = 'font-' + look.font;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${f.css}&display=swap`;
    document.head.appendChild(link);
  }
}

export function setLook(patch) {
  look = { ...look, ...patch };
  localStorage.setItem(KEY, JSON.stringify(look));
  applyLook();
  subs.forEach((f) => f());
}

export function useLook() {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb); }, () => look);
}

/** Подгрузить все 4 шрифта (для превью в настройках) */
export function preloadFonts() {
  Object.entries(FONTS).forEach(([id, f]) => {
    if (!f.css || document.getElementById('font-' + id)) return;
    const link = document.createElement('link');
    link.id = 'font-' + id;
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?family=${f.css}&display=swap`;
    document.head.appendChild(link);
  });
}

applyLook();
