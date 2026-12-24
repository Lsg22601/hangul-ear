// «Песня по памяти»: какие слова скрыты на каждом шаге.
export const MEMORY_STEPS = [
  { name: 'Весь текст', about: 'Прочитайте и пропойте песню с текстом.' },
  { name: 'Каждое третье', about: 'Вспоминайте скрытые слова, пока идёт песня.' },
  { name: 'Половина', about: 'Скрыта половина слов.' },
  { name: 'По памяти', about: 'Весь текст скрыт. Остались музыка и перевод.' },
];
export const MEMORY_POINTS = 5;

// С какого шага скрыто слово с номером n. Узор из шести слов: скрытое на раннем шаге остаётся скрытым дальше.
const FROM = [2, 3, 1, 3, 3, 1];
export const isHidden = (step, n) => step >= FROM[n % FROM.length];

/** Строки песни словами: [{ i, words: [{ w, n }] }], n — сквозной номер слова в песне */
export function memoryLines(song) {
  let n = 0;
  return song.lines.map((l, i) => ({ i, words: l.ko.split(/\s+/).filter(Boolean).map((w) => ({ w, n: /[가-힣]/.test(w) ? n++ : -1 })) }));
}
