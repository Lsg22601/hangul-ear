// Пункты меню: [страница, иконка, подпись]. Alt+1…9 открывают разделы в этом же порядке.
export const NAV = [
  ['home', 'home', 'Главная'],
  ['today', 'flame', 'Тренировка дня'],
  ['sep', 'Учёба'],
  ['alphabet', 'alphabet', 'Алфавит и раскладка'],
  ['reading', 'reading', 'Правила чтения'],
  ['grammar', 'grammar', 'Уроки грамматики'],
  ['cards', 'cards', 'Карточки слов'],
  ['families', 'family', 'Семьи слов'],
  ['texts', 'books', 'Тексты и диалоги'],
  ['drills', 'target', 'Тренажёры'],
  ['talk', 'chat', 'Диалог с ИИ'],
  ['sep', 'Песни'],
  ['songs', 'music', 'Мои песни'],
  ['dictation', 'headphones', 'Диктант'],
  ['karaoke', 'karaoke', 'Караоке'],
  ['memory', 'mic', 'Песня по памяти'],
  ['sep', 'Прогресс'],
  ['stats', 'stats', 'Статистика'],
  ['team', 'party', 'Неделя вместе'],
  ['settings', 'bot', 'Настройки'],
  ['news', 'sparkles', 'Что нового'],
];
// Новые разделы без сочетаний клавиш: иначе они сдвинули бы привычное Alt+9 («Мои песни»).
export const PAGES = NAV.filter((n) => !['sep', 'talk', 'families'].includes(n[0]));
