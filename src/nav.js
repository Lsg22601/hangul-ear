// Пункты меню: [страница, иконка, подпись]. Alt+1…9 открывают разделы в этом же порядке.
export const NAV = [
  ['home', 'home', 'Главная'],
  ['sep', 'Учёба'],
  ['alphabet', 'alphabet', 'Алфавит и раскладка'],
  ['reading', 'reading', 'Правила чтения'],
  ['grammar', 'grammar', 'Уроки грамматики'],
  ['cards', 'cards', 'Карточки слов'],
  ['texts', 'books', 'Тексты и диалоги'],
  ['sep', 'Песни'],
  ['songs', 'music', 'Мои песни'],
  ['dictation', 'headphones', 'Диктант'],
  ['karaoke', 'karaoke', 'Караоке'],
  ['sep', 'Прогресс'],
  ['stats', 'stats', 'Статистика'],
  ['settings', 'bot', 'Настройки'],
  ['news', 'sparkles', 'Что нового'],
];
export const PAGES = NAV.filter((n) => n[0] !== 'sep');
