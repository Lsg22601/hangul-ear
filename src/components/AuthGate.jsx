// Закрытый доступ: без входа в аккаунт сайт показывает только экран входа.
// Регистрации нет — владелец приглашает людей по почте из панели Supabase.
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon';
import { supabase, cloudConfigured, authLinkType, authLinkError, startSync, siteUrl } from '../lib/cloud';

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
      if (!u) { started = null; setPhase('login'); return; }
      if (started === u.id) return;
      started = u.id;
      setPhase('loading');
      // облако не ответило за 8 с — открываем сайт, прогресс досохранится позже
      await Promise.race([startSync(u), new Promise((r) => setTimeout(r, 8000))]);
      setPhase('app');
    };
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') setNeedPw(true);
      // вызовы Supabase внутри обработчика могут зависнуть — выносим их из него
      setTimeout(() => onUser(session?.user ?? null), 0);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  if (phase === 'noconfig') {
    return (
      <AuthShell title="Облако не настроено">
        <p className="muted">Впишите адрес проекта Supabase и публичный ключ в <code>src/lib/cloudConfig.js</code> — инструкция в <code>supabase/README.md</code>.</p>
      </AuthShell>
    );
  }
  if (phase === 'loading') {
    return <div className="auth-wrap"><div className="auth-loading">한글 <b>Ear</b><span>загрузка…</span></div></div>;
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
