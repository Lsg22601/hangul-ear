// Закрытый доступ: без входа в аккаунт сайт показывает только экран входа.
// Регистрации нет — владелец приглашает людей по почте из панели Supabase.
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon';
import { supabase, cloudConfigured, authLinkType, authLinkError, startSync, siteUrl, lastUser } from '../lib/cloud';

const ERRORS = {
  'Invalid login credentials': 'Неверная почта или пароль.',
  'Email not confirmed': 'Почта ещё не подтверждена — откройте ссылку из письма.',
  'Email link is invalid or has expired': 'Ссылка из письма устарела. Попросите новое приглашение или восстановите пароль.',
  'New password should be different from the old password.': 'Новый пароль должен отличаться от старого.',
};
const ruError = (e) => {
  const m = e?.message || String(e);
  if (ERRORS[m]) return ERRORS[m];
  if (/rate limit|security purposes/i.test(m)) return 'Слишком много попыток. Подождите минуту и попробуйте снова.';
  if (/fetch|network/i.test(m)) return 'Нет связи с сервером. Проверьте интернет.';
  if (/at least \d+ characters|weak/i.test(m)) return 'Пароль слишком простой: нужно не меньше 8 символов.';
  return m;
};

export default function AuthGate({ children }) {
  const [phase, setPhase] = useState(cloudConfigured ? 'loading' : 'noconfig');
  const [needPw, setNeedPw] = useState(authLinkType === 'invite' || authLinkType === 'recovery');

  useEffect(() => {
    if (!supabase) return;
    let started = null;
    const onUser = async (u) => {
      // без сети Supabase не может проверить вход (например, истёк токен) — открываем прогресс
      // последнего вошедшего на этом устройстве; когда сеть появится, вход проверится снова
      if (!u && !navigator.onLine && lastUser()) u = lastUser();
      if (!u) { started = null; setPhase('login'); return; }
      if (started === u.id) return;
      started = u.id;
      setPhase('loading');
      // облако не ответило за 8 с — открываем сайт, прогресс досохранится позже
      await Promise.race([startSync(u), new Promise((r) => setTimeout(r, 8000))]);
      setPhase('app');
    };
    let heard = false;
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      heard = true;
      if (event === 'PASSWORD_RECOVERY') setNeedPw(true);
      // вызовы Supabase внутри обработчика могут зависнуть — выносим их из него
      setTimeout(() => onUser(session?.user ?? null), 0);
    });
    // плохая сеть: Supabase долго не отвечает о входе — не держим человека на заставке
    const slow = setTimeout(() => { if (!heard && lastUser()) onUser(lastUser()); }, 6000);
    // сайт открыли без сети по сохранённому входу: когда сеть появится, проверяем вход по-настоящему
    const recheck = async () => {
      const { data: d } = await supabase.auth.getSession();
      if (!d.session) { started = null; setPhase('login'); }
    };
    window.addEventListener('online', recheck);
    return () => { data.subscription.unsubscribe(); clearTimeout(slow); window.removeEventListener('online', recheck); };
  }, []);

  if (phase === 'noconfig') {
    return (
      <AuthShell title="Облако не настроено">
        <p className="muted">Впишите адрес проекта Supabase и публичный ключ в <code>src/lib/cloudConfig.js</code> — инструкция в <code>supabase/README.md</code>.</p>
      </AuthShell>
    );
  }
  if (phase === 'loading') {
    return <LoadingSkeleton />;
  }
  if (phase === 'login') return <Login />;
  if (needPw) return <SetPassword invite={authLinkType === 'invite'} onDone={() => setNeedPw(false)} />;
  return children;
}

function AuthShell({ title, sub, rain = 0, children }) {
  const card = useRef(null);
  // форма коротко «мотает головой», когда ввод неверный
  useEffect(() => {
    if (rain && card.current?.animate && !reduceMotion()) {
      card.current.animate(
        [0, -10, 9, -7, 5, -2, 0].map((x) => ({ transform: `translateX(${x}px)` })),
        { duration: 420, easing: 'ease-out' },
      );
    }
  }, [rain]);
  return (
    <div className="auth-wrap">
      <FloatingSyllables />
      {rain > 0 && <ErrorRain key={rain} />}
      <div className="card auth-card" ref={card}>
        <div className="auth-logo">한글 <b>Ear</b></div>
        <h2>{title}</h2>
        {sub && <p className="muted auth-sub">{sub}</p>}
        {children}
      </div>
    </div>
  );
}

function Login() {
  const [mode, setMode] = useState('login'); // login | forgot
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(authLinkError ? ruError({ message: authLinkError }) : '');
  const [sent, setSent] = useState(false);
  const [rain, setRain] = useState(0);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) throw error;
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: siteUrl() });
        if (error) throw error;
        setSent(true);
      }
    } catch (err) {
      setError(ruError(err));
      setRain((r) => r + 1);
    } finally {
      setBusy(false);
    }
  };

  if (mode === 'forgot') {
    return (
      <AuthShell rain={rain} title="Восстановить пароль" sub="Пришлём на почту ссылку, по которой можно задать новый пароль.">
        {sent ? (
          <div className="note ok">Если такой аккаунт есть, письмо уже в пути. Откройте ссылку из него в этом браузере.</div>
        ) : (
          <form onSubmit={submit} className="auth-form">
            <label>Почта<input type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            {error && <div className="note bad">{error}</div>}
            <button className="btn" disabled={busy}>{busy ? 'Отправляю…' : 'Прислать ссылку'}</button>
          </form>
        )}
        <button className="btn sec auth-switch" onClick={() => { setMode('login'); setSent(false); setError(''); }}>← Ко входу</button>
      </AuthShell>
    );
  }

  return (
    <AuthShell rain={rain} title="Вход" sub="Сайт открыт только для приглашённых. Ваш прогресс хранится в аккаунте и доступен на любом устройстве.">
      <form onSubmit={submit} className="auth-form">
        <label>Почта<input type="email" required autoComplete="email" autoFocus value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Пароль<input type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <div className="note bad">{error}</div>}
        <button className="btn" disabled={busy}><Icon name="lock" plain />{busy ? 'Вхожу…' : 'Войти'}</button>
      </form>
      <div className="auth-foot">
        <button className="link-btn" onClick={() => { setMode('forgot'); setError(''); }}>Забыли пароль?</button>
        <span className="muted">Нет аккаунта? Попросите приглашение у владельца сайта.</span>
      </div>
    </AuthShell>
  );
}

function SetPassword({ invite, onDone }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setErr] = useState('');
  const [rain, setRain] = useState(0);
  const setError = (m) => { setErr(m); if (m) setRain((r) => r + 1); };

  const submit = async (e) => {
    e.preventDefault();
    if (pw.length < 8) return setError('Пароль должен быть не короче 8 символов.');
    if (pw !== pw2) return setError('Пароли не совпадают.');
    setBusy(true);
    setError('');
    const { error } = await supabase.auth.updateUser({ password: pw });
    setBusy(false);
    if (error) setError(ruError(error));
    else onDone();
  };

  return (
    <AuthShell
      rain={rain}
      title={invite ? 'Добро пожаловать!' : 'Новый пароль'}
      sub={invite ? 'Вас пригласили в 한글 Ear. Придумайте пароль — с ним вы будете входить на сайт.' : 'Придумайте новый пароль для входа.'}
    >
      <form onSubmit={submit} className="auth-form">
        <label>Пароль<input type="password" required autoComplete="new-password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} /></label>
        <label>Ещё раз<input type="password" required autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} /></label>
        {error && <div className="note bad">{error}</div>}
        <button className="btn" disabled={busy}>{busy ? 'Сохраняю…' : 'Сохранить пароль'}</button>
      </form>
    </AuthShell>
  );
}

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** Дождь из красных «Error» на фоне после неверного ввода (≈3 с) */
function ErrorRain() {
  const drops = useMemo(
    () => Array.from({ length: reduceMotion() ? 0 : 46 }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      delay: Math.random() * 1.1,
      dur: 1.3 + Math.random() * 1.4,
      size: 11 + Math.random() * 15,
      tilt: -12 + Math.random() * 24,
      fade: 0.35 + Math.random() * 0.6,
    })),
    [],
  );
  return (
    <div className="error-rain" aria-hidden="true">
      {drops.map((d) => (
        <span
          key={d.id}
          style={{
            left: `${d.left}%`, fontSize: d.size, animationDelay: `${d.delay}s`, animationDuration: `${d.dur}s`,
            '--tilt': `${d.tilt}deg`, '--o': d.fade,
          }}
        >
          Error
        </span>
      ))}
    </div>
  );
}

/** Пока грузится аккаунт и облако — серые мерцающие блоки в форме сайта */
function LoadingSkeleton() {
  return (
    <div className="skel-app" aria-busy="true" aria-label="Загрузка">
      <div className="skel-side">
        <div className="auth-logo" style={{ fontSize: 20, margin: '0 0 12px 6px' }}>한글 <b>Ear</b></div>
        {Array.from({ length: 9 }, (_, i) => <div key={i} className="skel" style={{ height: 30, width: `${60 + ((i * 17) % 35)}%` }} />)}
      </div>
      <div className="skel-main">
        <div className="skel" style={{ height: 34, width: 260 }} />
        <div className="skel" style={{ height: 16, width: 380, maxWidth: '80%' }} />
        <div className="skel" style={{ height: 170 }} />
        <div className="skel-row"><div className="skel" style={{ height: 220 }} /><div className="skel" style={{ height: 220 }} /></div>
      </div>
    </div>
  );
}

// крупные полупрозрачные слоги медленно поднимаются за карточкой входа
const FLOAT = ['한', '글', '귀', '소', '리', '노', '래', '말', '별', '꿈', '봄', '눈'];
function FloatingSyllables() {
  const items = useMemo(
    () => FLOAT.map((ch, i) => ({
      ch, left: 4 + ((i * 37) % 92), size: 46 + ((i * 29) % 70), dur: 16 + ((i * 7) % 12), delay: -((i * 3.7) % 20), sway: (i % 2 ? 1 : -1) * (10 + (i % 4) * 8),
    })),
    [],
  );
  return (
    <div className="float-syl" aria-hidden="true">
      {items.map((it) => (
        <span key={it.ch} style={{ left: `${it.left}%`, fontSize: it.size, animationDuration: `${it.dur}s`, animationDelay: `${it.delay}s`, '--sway': `${it.sway}px` }}>{it.ch}</span>
      ))}
    </div>
  );
}
