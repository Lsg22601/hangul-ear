// Всплывающие плашки в правом нижнем углу. На экране всегда только одна:
// установка корейского языка → (новичку) подсказка → «Что нового» → подсказка.
import { useState } from 'react';
import { useStore, setTipsOff, lettersLearned } from '../lib/storage';
import { useKoSetup, layoutReady, openSetup } from '../lib/koSetup';
import { go } from '../router';
import { KoSetup } from './KoSetup';
import WhatsNew, { hasUnseenNews, newsSeenBefore } from './WhatsNew';
import Icon from './Icon';

const HIDDEN = 'hangul-ear-tip-hidden'; // подсказка, закрытая крестиком: молчит до следующего входа

// Шаги новичка по порядку. Шаг пройден — показываем следующий; own — раздел самого шага, там подсказка не нужна
const TIPS = [
  { id: 'level', icon: 'wave', title: 'Добро пожаловать', own: 'level', btn: 'Выбрать уровень', run: () => go('/level'),
    text: 'Здесь учат корейский на слух: от букв до песен с YouTube. Начнём с выбора уровня, это одна минута.',
    done: (s) => !!s.level },
  { id: 'language', icon: 'keyboard', title: 'Поставьте корейский язык', btn: 'Показать, как', run: openSetup,
    text: 'Он нужен, чтобы слышать слова и писать хангылем. Установка займёт пару минут.',
    done: (s, ko) => layoutReady(ko) },
  { id: 'letters', icon: 'alphabet', title: 'Первые буквы', own: 'alphabet', btn: 'К алфавиту', run: () => go('/alphabet'),
    text: 'Послушайте букву и найдите её на клавиатуре. Начните с пяти, остальные добавятся.',
    done: (s) => s.level > 1 || Object.keys(s.letters).length > 0 },
  { id: 'dictation', icon: 'headphones', title: 'Первый диктант', btn: 'Открыть диктант', run: () => go('/dictation'),
    text: 'Буквы вы знаете. Попробуйте записать на слух строку песни, подсказки рядом.',
    wait: (s) => s.level === 1 && lettersLearned(s) < 24,
    done: (s) => s.songs.some((x) => Object.keys(x.progress || {}).length > 0) },
  { id: 'today', icon: 'flame', title: 'Тренировка дня', btn: 'Начать тренировку', run: () => go('/today'),
    text: 'Пять коротких шагов, около 15 минут: карточки, звуки, диктант, урок и спряжение.',
    wait: (s) => s.days.length < 2,
    done: (s) => !!s.today },
];

function currentTip(s, ko, page) {
  if (s.tipsOff || !['home', 'alphabet'].includes(page)) return null;
  // шаг, время которого ещё не пришло, не мешает следующим
  const t = TIPS.find((x) => !x.done(s, ko) && !x.wait?.(s));
  return t && t.own !== page && sessionStorage.getItem(HIDDEN) !== t.id ? t : null;
}

export default function Popups({ page }) {
  const s = useStore();
  const ko = useKoSetup();
  const [, redraw] = useState(0);
  if (ko.open) return <KoSetup />;
  const tip = currentTip(s, ko, page);
  // приветствие важнее новостей только для совсем нового человека; остальные всегда видят «Что нового» первым
  const newcomer = !s.level && !s.days.length && !newsSeenBefore();
  if (hasUnseenNews() && !(newcomer && tip)) return <WhatsNew onClose={() => redraw((n) => n + 1)} />;
  if (!tip) return null;
  const hide = () => { sessionStorage.setItem(HIDDEN, tip.id); redraw((n) => n + 1); };
  return (
    <div className="news tip" role="dialog" aria-labelledby="tip-title" key={tip.id}>
      <div className="news-head">
        <Icon name={tip.icon} size={32} solo />
        <b id="tip-title">{tip.title}</b>
        <button className="news-x" onClick={hide} aria-label="Закрыть"><Icon name="close" solo /></button>
      </div>
      <p>{tip.text}</p>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <button className="btn" onClick={() => { hide(); tip.run(); }}>{tip.btn}</button>
        <span className="tip-dots" aria-label={`Шаг ${TIPS.indexOf(tip) + 1} из ${TIPS.length}`}>
          {TIPS.map((t) => <i key={t.id} className={t === tip ? 'on' : ''} />)}
        </span>
      </div>
      <button className="tip-off" onClick={() => setTipsOff(true)}>Больше не показывать подсказки</button>
    </div>
  );
}
