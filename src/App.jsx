import { useState } from 'react';
import { useRoute, go } from './router';
import Home from './pages/Home';
import Alphabet from './pages/Alphabet';
import Songs from './pages/Songs';
import Dictation from './pages/Dictation';
import Settings from './pages/Settings';
import Cards from './pages/Cards';
import Icon from './components/Icon';
import { useStore, newLeftToday } from './lib/storage';
import { queueCounts } from './lib/srs';

const NAV = [
  ['home', 'home', 'Главная'],
  ['sep', 'Учёба'],
  ['alphabet', 'alphabet', 'Алфавит и раскладка'],
  ['cards', 'cards', 'Карточки слов'],
  ['sep', 'Песни'],
  ['songs', 'music', 'Мои песни'],
  ['dictation', 'headphones', 'Диктант'],
  ['sep', 'Ассистент'],
  ['settings', 'bot', 'Настройки ИИ'],
];

const PIN_KEY = 'hangul-ear-menu-pinned';

export default function App() {
  const { page, param } = useRoute();
  const s = useStore();
  const dueCards = queueCounts(s.cards || [], newLeftToday(s)).due;
  const [pinned, setPinned] = useState(() => localStorage.getItem(PIN_KEY) === '1');
  const togglePin = () => {
    localStorage.setItem(PIN_KEY, pinned ? '0' : '1');
    setPinned(!pinned);
  };
  return (
    <>
      <div className={'side-wrap' + (pinned ? ' pinned' : '')}>
        <aside>
          <div className="logo" onClick={() => go('/')} title="На главную">
            <span className="logo-ko">한</span><span className="label">글 <span className="logo-ear">Ear</span></span>
          </div>
          <nav>
            {NAV.map((n, i) =>
              n[0] === 'sep' ? (
                <div key={i} className="sep"><span className="label">{n[1]}</span></div>
              ) : (
                <button key={n[0]} className={page === n[0] ? 'active' : ''} onClick={() => go('/' + n[0])} title={n[2]}>
                  <span className="ico"><Icon name={n[1]} /></span>
                  <span className="label">{n[2]}</span>
                  {n[0] === 'cards' && dueCards > 0 && <span className="badge">{dueCards > 99 ? '99+' : dueCards}</span>}
                </button>
              ),
            )}
          </nav>
          <button className="pin" onClick={togglePin} title={pinned ? 'Меню будет сворачиваться' : 'Меню будет всегда открыто'}>
            <span className="ico"><Icon name={pinned ? 'pin' : 'pinOff'} /></span>
            <span className="label">{pinned ? 'Открепить меню' : 'Закрепить меню'}</span>
          </button>
          <div className="aside-foot"><span className="label">MVP · прогресс хранится в браузере</span></div>
        </aside>
      </div>
      <main>
        {page === 'alphabet' ? <Alphabet />
          : page === 'songs' ? <Songs />
          : page === 'dictation' ? <Dictation songId={param} />
          : page === 'settings' ? <Settings />
          : page === 'cards' ? <Cards />
          : <Home />}
      </main>
    </>
  );
}
