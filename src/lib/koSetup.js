// Корейский язык на устройстве: голос (для «Послушать») и раскладка (для ввода хангыля).
// Голос браузер показывает сам, а раскладку проверить нельзя — судим по набранным буквам или ответу «Уже установлено».
import { useSyncExternalStore } from 'react';
import { hasKoreanVoice, onVoiceMissing } from './tts';
import { getState } from './storage';
import { isIos, isAndroid } from './pwa';

const KEY = 'hangul-ear-ko-setup'; // { done, layout, later }
const MAX_LATER = 3; // после трёх «Позже» сами больше не напоминаем
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };

let state = { ...read(), open: false };
let laterPage = null; // раздел, где нажали «Позже»: напомним уже в другом
const subs = new Set();
const set = (patch) => {
  state = { ...state, ...patch };
  const { open, ...saved } = state;
  try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* не страшно */ }
  subs.forEach((f) => f());
};
const pageNow = () => window.location.hash.replace(/^#\/?/, '').split('/')[0];

export const useKoSetup = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => state);

/** Раскладка точно есть: уже печатали хангылем, подтвердили сами или раньше писали диктанты */
export const layoutReady = (st = state) => !!(st.done || st.layout) || Object.values(getState().log || {}).some((d) => d.line);

export const openSetup = () => set({ open: true });
export const setupDone = () => set({ done: true, open: false });
export const setupLater = () => { laterPage = pageNow(); set({ later: (state.later || 0) + 1, open: false }); };

/** Показать подсказку, если чего-то не хватает: need — 'voice' или 'layout' */
export function suggestSetup(need) {
  if (state.open || state.done || (state.later || 0) >= MAX_LATER || laterPage === pageNow()) return;
  if (need === 'voice' ? hasKoreanVoice() : layoutReady()) return;
  set({ open: true });
}
onVoiceMissing(() => suggestSetup('voice'));

// Человек сам набрал хангыль в корейском поле — раскладка установлена
document.addEventListener('input', (e) => {
  if (e.isTrusted && !state.layout && e.target.lang === 'ko' && /[ㄱ-ㅣ가-힣]/.test(e.data || '')) set({ layout: true });
}, true);

export const deviceOs = isIos && !/Macintosh/.test(navigator.userAgent) ? 'iPhone' : isAndroid ? 'Android' : /Mac/.test(navigator.userAgent) ? (isIos ? 'iPhone' : 'Mac') : 'Windows';

export const SETUP_STEPS = {
  Windows: [
    'Параметры → Время и язык → Язык и регион',
    '«Добавить язык» → Корейский',
    'Оставьте галочку «Преобразование текста в речь» и нажмите «Установить»',
    'Перезапустите браузер. Переключение: Win + Пробел, затем правый Alt',
  ],
  Android: [
    'Настройки Gboard → Языки → Добавить клавиатуру',
    'Корейский → раскладка 2-Bulsik',
    'Голос: настройки синтеза речи Google → установить корейский',
  ],
  iPhone: [
    'Настройки → Основные → Клавиатура → Клавиатуры',
    '«Новые клавиатуры» → Корейская → Стандартная',
    'Переключение: значок глобуса на клавиатуре',
  ],
  Mac: [
    'Системные настройки → Клавиатура → Источники ввода',
    '«+» → Корейский → 2-Set Korean',
    'Переключение: Control + Пробел',
  ],
};
