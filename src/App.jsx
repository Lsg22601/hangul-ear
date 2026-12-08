import { useRoute, go } from './router';
import Home from './pages/Home';
import Alphabet from './pages/Alphabet';
import Songs from './pages/Songs';
import Dictation from './pages/Dictation';
import Settings from './pages/Settings';
import Cards from './pages/Cards';
import { useStore, newLeftToday } from './lib/storage';
import { queueCounts } from './lib/srs';

const NAV = [
  ['home', '🏠', 'Главная'],
  ['sep', 'Учёба'],
  ['alphabet', 'ㄱ', 'Алфавит и раскладка'],
  ['cards', '🃏', 'Карточки слов'],
  ['sep', 'Песни'],
  ['songs', '🎵', 'Мои песни'],
  ['dictation', '🎧', 'Диктант'],
  ['sep', 'Ассистент'],
  ['settings', '🤖', 'Настройки ИИ'],
];

export default function App() {
  const { page, param } = useRoute();
  const s = useStore();
  const dueCards = queueCounts(s.cards || [], newLeftToday(s)).due;
  return (
    <>
      <aside>
        <div className="logo" onClick={() => go('/')}>한글 <span>Ear</span></div>
        <nav>
          {NAV.map((n, i) =>
            n[0] === 'sep' ? (
              <div key={i} className="sep">{n[1]}</div>
            ) : (
              <button key={n[0]} className={page === n[0] ? 'active' : ''} onClick={() => go('/' + n[0])}>
                <span className="ico">{n[1]}</span> {n[2]}
                {n[0] === 'cards' && dueCards > 0 && <span className="badge">{dueCards}</span>}
              </button>
            ),
          )}
        </nav>
        <div className="aside-foot">MVP · прогресс хранится в браузере</div>
      </aside>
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
