import { useEffect, useRef, useState } from 'react';
import { useRoute, go } from './router';
import Home from './pages/Home';
import Alphabet from './pages/Alphabet';
import Songs from './pages/Songs';
import Dictation from './pages/Dictation';
import Settings from './pages/Settings';
import Cards from './pages/Cards';
import Reading from './pages/Reading';
import Grammar from './pages/Grammar';
import Karaoke from './pages/Karaoke';
import Stats from './pages/Stats';
import Level from './pages/Level';
import News from './pages/News';
import WhatsNew from './components/WhatsNew';
import Icon, { ICONS } from './components/Icon';
import HotkeyHelp from './components/HotkeyHelp';
import { useStore, newLeftToday, dayPoints, dailyGoal, fmtDay } from './lib/storage';
import { queueCounts } from './lib/srs';
import { currentUser, signOut, useSyncStatus, SYNC_LABELS } from './lib/cloud';

import { NAV, PAGES } from './nav';
import { applyLook } from './lib/appearance';
import { confetti } from './lib/confetti';

const PIN_KEY = 'hangul-ear-menu-pinned';
const THEME_KEY = 'hangul-ear-theme';

export default function App() {
  const { page, param } = useRoute();
  const s = useStore();
  const dueCards = queueCounts(s.cards || [], newLeftToday(s)).due;
  const [pinned, setPinned] = useState(() => localStorage.getItem(PIN_KEY) === '1');
  const [theme, setTheme] = useState(() => localStorage.getItem(THEME_KEY) || 'dark');
  const [help, setHelp] = useState(false);

  // цель дня выполнена прямо сейчас — салют и короткое поздравление
  const pts = dayPoints(s, fmtDay(new Date()));
  const goal = dailyGoal(s);
  const prevPts = useRef(pts);
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (prevPts.current < goal && pts >= goal) {
      confetti({ count: 70 });
      setToast(`Цель дня выполнена: ${pts} из ${goal} очков`);
      const t = setTimeout(() => setToast(null), 3500);
      prevPts.current = pts;
      return () => clearTimeout(t);
    }
    prevPts.current = pts;
  }, [pts, goal]);
  const togglePin = () => {
    localStorage.setItem(PIN_KEY, pinned ? '0' : '1');
    setPinned(!pinned);
  };

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    applyLook(theme);
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  // общие горячие клавиши: ? — подсказка, Alt+1…9 — разделы
  useEffect(() => {
    const onKey = (e) => {
      const typing = e.target.closest?.('input, textarea, select, [contenteditable]');
      if (e.key === 'Escape' && help) { setHelp(false); return; }
      if (typing) return;
      if (e.key === '?' || (e.key === '/' && e.shiftKey) || (e.code === 'Slash' && e.shiftKey)) { e.preventDefault(); setHelp((h) => !h); return; }
      if (e.altKey && /^Digit[1-9]$/.test(e.code)) {
        const p = PAGES[Number(e.code.slice(5)) - 1];
        if (p) { e.preventDefault(); go('/' + p[0]); }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [help]);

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
                <button key={n[0]} className={page === n[0] ? 'active' : ''} onClick={() => go('/' + n[0])} title={n[2]} style={{ '--t': ICONS[n[1]]?.[0] }}>
                  <span className="ico"><Icon name={n[1]} /></span>
                  <span className="label">{n[2]}</span>
                  {n[0] === 'cards' && dueCards > 0 && <span className="badge">{dueCards > 99 ? '99+' : dueCards}</span>}
                </button>
              ),
            )}
          </nav>
          <button className="pin theme-btn" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} title="Сменить тему">
            <span className="ico"><Icon name={theme === 'dark' ? 'sun' : 'moon'} /></span>
            <span className="label">{theme === 'dark' ? 'Светлая тема' : 'Тёмная тема'}</span>
          </button>
          <button className="pin" onClick={() => setHelp(true)} title="Горячие клавиши (?)">
            <span className="ico"><Icon name="help" /></span>
            <span className="label">Горячие клавиши <kbd>?</kbd></span>
          </button>
          <button className={'pin' + (page === 'news' ? ' active' : '')} onClick={() => go('/news')} title="Все обновления сайта">
            <span className="ico"><Icon name="sparkles" /></span>
            <span className="label">Что нового</span>
          </button>
          <button className="pin" onClick={togglePin} title={pinned ? 'Меню будет сворачиваться' : 'Меню будет всегда открыто'}>
            <span className="ico"><Icon name={pinned ? 'pin' : 'pinOff'} /></span>
            <span className="label">{pinned ? 'Открепить меню' : 'Закрепить меню'}</span>
          </button>
          <button className="pin" onClick={signOut} title={`Выйти из аккаунта ${currentUser()?.email || ''}`}>
            <span className="ico"><Icon name="logout" /></span>
            <span className="label">Выйти</span>
          </button>
          <AccountFoot />
        </aside>
      </div>
      <main>
        <div className="page-anim" key={page + '/' + (param || '')}>
        {page === 'alphabet' ? <Alphabet />
          : page === 'songs' ? <Songs />
          : page === 'dictation' ? <Dictation songId={param} />
          : page === 'karaoke' ? <Karaoke songId={param} />
          : page === 'settings' ? <Settings />
          : page === 'cards' ? <Cards />
          : page === 'reading' ? <Reading rule={param} />
          : page === 'grammar' ? <Grammar lesson={param} />
          : page === 'stats' ? <Stats />
          : page === 'level' ? <Level param={param} />
          : page === 'news' ? <News />
          : <Home />}
        </div>
      </main>
      <WhatsNew />
      {help && <HotkeyHelp page={page} onClose={() => setHelp(false)} />}
      {toast && <div className="toast" role="status"><Icon name="party" />{toast}</div>}
    </>
  );
}

/** Почта аккаунта и состояние сохранения в облако внизу меню */
function AccountFoot() {
  const sync = useSyncStatus();
  return (
    <div className="aside-foot" title={SYNC_LABELS[sync]}>
      <span className="label">
        <span className="acc-mail">{currentUser()?.email}</span>
        <span className={'sync-st ' + sync}>{SYNC_LABELS[sync]}</span>
      </span>
    </div>
  );
}
