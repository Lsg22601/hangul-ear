// «Что нового»: плашка при входе со всеми обновлениями, которые человек пропустил
// (последнее показанное запоминается в браузере), и список для страницы «Все обновления».
import { useState } from 'react';
import { UPDATES } from '../data/updates';
import { go } from '../router';
import Icon from './Icon';

const SEEN_KEY = 'hangul-ear-news-seen';
const MAX_IN_POPUP = 3;
const plural = (n) => (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'обновления' : 'обновлений');

/** Обновления, вышедшие после последнего показанного. Новому человеку — только самое свежее. */
function unseenUpdates() {
  if (!UPDATES.length) return [];
  const seen = localStorage.getItem(SEEN_KEY);
  const i = UPDATES.findIndex((u) => u.id === seen);
  if (i === 0) return [];
  return i > 0 ? UPDATES.slice(0, i) : UPDATES.slice(0, 1);
}

export const hasUnseenNews = () => unseenUpdates().length > 0;

/** Человек уже бывал здесь: закрывал «Что нового» в этом браузере */
export const newsSeenBefore = () => !!localStorage.getItem(SEEN_KEY);

export const markNewsSeen = () => UPDATES[0] && localStorage.setItem(SEEN_KEY, UPDATES[0].id);

/** Пункты одного обновления; onGo — что сделать перед переходом по ссылке */
export function NewsItems({ items, onGo }) {
  return (
    <ul className="news-items">
      {items.map((it) => (
        <li key={it.text} className={it.to ? 'go' : ''} onClick={it.to ? () => { onGo?.(); go(it.to); } : undefined}>
          <Icon name={it.icon} />{it.text}{it.to && <span className="news-arr">→</span>}
        </li>
      ))}
    </ul>
  );
}

export default function WhatsNew({ onClose }) {
  const [list, setList] = useState(unseenUpdates);
  if (!list.length) return null;
  const close = () => { markNewsSeen(); setList([]); onClose?.(); };
  const shown = list.slice(0, MAX_IN_POPUP);
  const more = list.length - shown.length;
  const many = list.length > 1;
  return (
    <div className="news" role="dialog" aria-labelledby="news-title">
      <div className="news-head">
        <span className="news-tag">{many ? `${list.length} ${plural(list.length)}` : 'Сайт обновлён'}</span>
        <b id="news-title">{many ? 'Пока вас не было' : list[0].title}</b>
        <button className="news-x" onClick={close} aria-label="Закрыть"><Icon name="close" solo /></button>
      </div>
      <div className="news-body">
        {shown.map((u) => (
          <section key={u.id} className="news-sec">
            {many && <div className="news-sec-h"><b>{u.title}</b><span className="muted">{u.date}</span></div>}
            <NewsItems items={u.items} onGo={close} />
          </section>
        ))}
        {more > 0 && <div className="muted news-more">и ещё {more} — в списке всех обновлений</div>}
      </div>
      <div className="news-foot">
        {many ? <span /> : <span className="muted">{list[0].date}</span>}
        <div className="row" style={{ gap: 6 }}>
          <button className="btn sec sm" onClick={() => { close(); go('/news'); }}>Все обновления</button>
          <button className="btn sm" onClick={close}>Понятно</button>
        </div>
      </div>
    </div>
  );
}
