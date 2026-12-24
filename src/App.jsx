import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useRoute, go } from './router';
import Popups from './components/Popups';
import TodayBar from './components/TodayBar';
import { OfflineBadge, PageBoundary } from './components/Offline';
import NewVersion from './components/NewVersion';
import Icon, { ICONS } from './components/Icon';
import HotkeyHelp from './components/HotkeyHelp';
import { useStore, newLeftToday, dayPoints, dailyGoal, fmtDay } from './lib/storage';
import { queueCounts } from './lib/srs';
import { currentUser, signOut, useSyncStatus, SYNC_LABELS } from './lib/cloud';

import { NAV, PAGES } from './nav';
import { useTeamSync } from './lib/team';
import { applyLook } from './lib/appearance';
import { confetti } from './lib/confetti';

// Разделы грузятся отдельными файлами: сначала только тот, что открыт, остальные — в фоне после запуска.
// Так первый экран появляется быстрее, а словари и уроки не мешают входу на сайт.
const LOADERS = {
  home: () => import('./pages/Home'),
  today: () => import('./pages/Today'),
  drills: () => import('./pages/Drills'),
  alphabet: () => import('./pages/Alphabet'),
  songs: () => import('./pages/Songs'),
  dictation: () => import('./pages/Dictation'),
  karaoke: () => import('./pages/Karaoke'),
  settings: () => import('./pages/Settings'),
  cards: () => import('./pages/Cards'),
  reading: () => import('./pages/Reading'),
  grammar: () => import('./pages/Grammar'),
  stats: () => import('./pages/Stats'),
  level: () => import('./pages/Level'),
  news: () => import('./pages/News'),
  texts: () => import('./pages/Texts'),
  talk: () => import('./pages/Talk'),
  memory: () => import('./pages/Memory'),
  families: () => import('./pages/Families'),
  team: () => import('./pages/Team'),
};
const PAGE_VIEWS = Object.fromEntries(Object.entries(LOADERS).map(([k, f]) => [k, lazy(f)]));

/** Догрузить все разделы в фоне: переходы мгновенные, и всё попадает в кэш для работы без сети */
function prefetchPages() {
  const run = () => Object.values(LOADERS).forEach((f) => f().catch(() => {}));
  if ('requestIdleCallback' in window) requestIdleCallback(run, { timeout: 4000 });
  else setTimeout(run, 1500);
}

const PIN_KEY = 'hangul-ear-menu-pinned';
const THEME_KEY = 'hangul-ear-theme';

export default function App() {
  const { page, param, sub } = useRoute();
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

  useEffect(prefetchPages, []);
  useTeamSync();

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
          <button className={'pin-top' + (pinned ? ' on' : '')} onClick={togglePin} aria-pressed={pinned}
            title={pinned ? 'Открепить меню' : 'Закрепить меню'} aria-label={pinned ? 'Открепить меню' : 'Закрепить меню'}>
            <Icon name={pinned ? 'pin' : 'pinOff'} plain solo />
          </button>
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
          <button className="pin" onClick={signOut} title={`Выйти из аккаунта ${currentUser()?.email || ''}`}>
            <span className="ico"><Icon name="logout" /></span>
            <span className="label">Выйти</span>
          </button>
          <AccountFoot />
        </aside>
      </div>
      <main>
        <OfflineBadge />
        <TodayBar page={page} />
        <PageBoundary key={page}>
          <Suspense fallback={<div className="page-loading"><span className="spinner" />Загрузка…</div>}>
            <div className="page-anim" key={page + '/' + (param || '') + '/' + (sub || '')}>
              <PageView page={page} param={param} sub={sub} />
            </div>
          </Suspense>
        </PageBoundary>
      </main>
      <Popups page={page} />
      <NewVersion />
      {help && <HotkeyHelp page={page} onClose={() => setHelp(false)} />}
      {toast && <div className="toast" role="status"><Icon name="party" />{toast}</div>}
    </>
  );
}

function PageView({ page, param, sub }) {
  const View = PAGE_VIEWS[page] || PAGE_VIEWS.home;
  const props = {
    dictation: { songId: param }, karaoke: { songId: param }, reading: { rule: param }, grammar: { lesson: param },
    level: { param }, texts: { text: param, mode: sub }, cards: { param }, drills: { param }, talk: { param },
    memory: { songId: param }, families: { param }, alphabet: { param },
  }[page] || {};
  return <View {...props} />;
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
