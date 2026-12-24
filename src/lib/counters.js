// Счётные слова: что каким словом считают и задания для тренажёра.
import { native, sino } from './numbers';

export const COUNTERS = [
  { id: '개', ru: 'штуки: предметы без своего счётного слова', basic: true },
  { id: '명', ru: 'люди', basic: true },
  { id: '마리', ru: 'животные, птицы и рыбы', basic: true },
  { id: '잔', ru: 'напитки в чашках и стаканах', basic: true },
  { id: '병', ru: 'бутылки', basic: true },
  { id: '권', ru: 'книги и тетради', basic: true },
  { id: '장', ru: 'плоское: бумага, фото, билеты', basic: true },
  { id: '대', ru: 'машины и техника', basic: true },
  { id: '벌', ru: 'одежда' },
  { id: '켤레', ru: 'пары обуви и носков' },
  { id: '송이', ru: 'цветы' },
  { id: '그루', ru: 'деревья' },
];
export const counterById = (id) => COUNTERS.find((c) => c.id === id);

// [слово, перевод, счётное слово, картинка из CountPic]
export const COUNT_ITEMS = [
  ['고양이', 'кошки', '마리', 'cat'], ['강아지', 'щенки', '마리', 'dog'], ['물고기', 'рыбы', '마리', 'fish'],
  ['사과', 'яблоки', '개', 'apple'], ['의자', 'стулья', '개', 'chair'], ['학생', 'ученики', '명', 'person'], ['친구', 'друзья', '명', 'person'],
  ['커피', 'кофе в чашках', '잔', 'cup'], ['물', 'вода в бутылках', '병', 'bottle'], ['책', 'книги', '권', 'book'],
  ['사진', 'фотографии', '장', 'photo'], ['자동차', 'автомобили', '대', 'car'], ['옷', 'одежда', '벌', 'shirt'],
  ['신발', 'пары обуви', '켤레', 'shoes'], ['꽃', 'цветы', '송이', 'flower'], ['나무', 'деревья', '그루', 'tree'],
].map(([ko, ru, c, pic]) => ({ ko, ru, c, pic }));

const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

/** Задание: верный ответ и три ошибки (не та форма числа, китайское число, чужое счётное слово) */
export function makeCount(item, n) {
  const right = `${native(n, true)} ${item.c}`;
  const others = shuffle(COUNTERS.filter((c) => c.id !== item.c)).slice(0, 2).map((c) => `${native(n, true)} ${c.id}`);
  const plain = native(n) !== native(n, true) ? `${native(n)} ${item.c}` : `${native(n - 1, true)} ${item.c}`;
  return { item, n, right, options: shuffle([right, plain, ...(Math.random() < 0.5 ? [`${sino(n)} ${item.c}`, others[0]] : others)]) };
}

/** Почему так: счётное слово и форма числа */
export function whyCount({ item, n }) {
  const c = counterById(item.c);
  const form = native(n) !== native(n, true) ? ` Перед счётным словом ${native(n)} → ${native(n, true)}.` : '';
  return `${c.id} — ${c.ru}.${form}`;
}
