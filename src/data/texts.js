// Все тексты и диалоги по уровням (раздел «Тексты»). Сами тексты — в texts1.js, texts2.js, texts3.js.
import { TEXTS_1 } from './texts1';
import { TEXTS_2 } from './texts2';
import { TEXTS_3 } from './texts3';
import { TEXTS_4 } from './texts4';

export const TEXTS = [
  ...TEXTS_1.map((t) => ({ ...t, level: 1 })),
  ...TEXTS_2.map((t) => ({ ...t, level: 2 })),
  ...TEXTS_3.map((t) => ({ ...t, level: 3 })),
  ...TEXTS_4.map((t) => ({ ...t, level: 4 })),
];

export const textsOfLevel = (n) => TEXTS.filter((t) => t.level === n);
export const textById = (id) => TEXTS.find((t) => t.id === id);
