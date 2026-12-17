// Работа без сети: плашка «нет сети» и запасной экран, если раздел сайта не удалось загрузить.
import { Component, useState } from 'react';
import { useOnline } from '../lib/cloud';
import Icon from './Icon';

/** Плашка сверху, пока нет интернета: что работает, что нет и что будет с прогрессом */
export function OfflineBadge() {
  const online = useOnline();
  const [open, setOpen] = useState(false);
  if (online) return null;
  return (
    <div className="offline-badge" role="status">
      <span className="off-dot" />
      <span><b>Нет сети.</b> Занимайтесь как обычно: прогресс сохраняется на устройстве и уйдёт в облако, когда появится интернет.</span>
      <button className="btn xs sec" onClick={() => setOpen(!open)}>{open ? 'Скрыть' : 'Что работает?'}</button>
      {open && (
        <div className="off-more muted">
          Работают карточки, уроки, тексты, тренажёры, алфавит и правила чтения. Не работают клипы YouTube, ИИ и поиск текстов песен.
          Озвучка работает, если корейский голос установлен на устройстве.
        </div>
      )}
    </div>
  );
}

/** Если файл раздела не загрузился (нет сети или вышла новая версия) — понятное сообщение вместо пустой страницы */
export class PageBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    const offline = !navigator.onLine;
    return (
      <div className="card page-error">
        <Icon name={offline ? 'cloud' : 'refresh'} size={40} solo />
        <h3>{offline ? 'Этот раздел ещё не сохранён на устройстве' : 'Раздел не загрузился'}</h3>
        <p className="muted">
          {offline
            ? 'Без сети открываются разделы, которые уже загружались. Откройте этот раздел, когда появится интернет, — дальше он будет работать и без сети.'
            : 'Скорее всего, вышла новая версия сайта. Обновите страницу — прогресс сохранится.'}
        </p>
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={() => window.location.reload()}><Icon name="refresh" />Обновить страницу</button>
          <a className="btn sec" href="#/">На главную</a>
        </div>
      </div>
    );
  }
}
