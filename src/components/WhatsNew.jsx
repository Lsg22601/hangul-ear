// Всплывающая плашка «Что нового»: показывается один раз на каждое обновление (запоминается в браузере).
import { useState } from 'react';
import { UPDATES } from '../data/updates';
import { go } from '../router';
import Icon from './Icon';

const SEEN_KEY = 'hangul-ear-news-seen';

export default function WhatsNew() {
  const latest = UPDATES[0];
  const [open, setOpen] = useState(() => !!latest && localStorage.getItem(SEEN_KEY) !== latest.id);
  if (!open) return null;
  const close = () => {
    localStorage.setItem(SEEN_KEY, latest.id);
    setOpen(false);
  };
  return (
    <div className="news" role="dialog" aria-labelledby="news-title">
      <div className="news-head">
        <span className="news-tag">Обновление</span>
        <b id="news-title">{latest.title}</b>
        <button className="news-x" onClick={close} aria-label="Закрыть"><Icon name="close" solo /></button>
      </div>
      <ul>
        {latest.items.map((it) => (
          <li key={it.text} className={it.to ? 'go' : ''} onClick={it.to ? () => { close(); go(it.to); } : undefined}>
            <Icon name={it.icon} />{it.text}{it.to && <span className="news-arr">→</span>}
          </li>
        ))}
      </ul>
      <div className="news-foot">
        <span className="muted">{latest.date}</span>
        <button className="btn sm" onClick={close}>Понятно</button>
      </div>
    </div>
  );
}
