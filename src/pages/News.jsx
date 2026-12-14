// Все обновления сайта — от новых к старым (данные из data/updates.js).
import { useEffect } from 'react';
import { UPDATES } from '../data/updates';
import { NewsItems, markNewsSeen } from '../components/WhatsNew';
import Icon from '../components/Icon';

export default function News() {
  useEffect(markNewsSeen, []); // открыл список — значит, всё уже видел
  return (
    <>
      <h1>Что нового</h1>
      <p className="sub">Все обновления 한글 Ear — сверху самые свежие. Нажмите на пункт со стрелкой, чтобы перейти к новинке.</p>
      <div className="news-list">
        {UPDATES.map((u, i) => (
          <div key={u.id} className="card news-card">
            <div className="news-card-h">
              {i === 0 && <span className="news-tag">Последнее</span>}
              <h3><Icon name="sparkles" />{u.title}</h3>
              <span className="muted" style={{ marginLeft: 'auto', fontSize: 13 }}>{u.date}</span>
            </div>
            <NewsItems items={u.items} />
          </div>
        ))}
      </div>
    </>
  );
}
