// «Дождь слов»: падает перевод, нужно успеть набрать слово по-корейски (по образцу игры 산성비).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, recordDrill, setRainBest, cardKey } from '../lib/storage';
import { rainPool, shortRu, fallTime, gapTime, syllableBank, sameMeaning } from '../lib/rain';
import { TOPICS } from '../data/topicDecks';
import { speak } from '../lib/tts';
import { LayoutHint } from './KoSetup';
import Icon from './Icon';
import { confetti } from '../lib/confetti';

const LIVES = 3;
const LANES = [4, 52, 28, 70, 14, 42];
const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

export default function RainGame() {
  const s = useStore();
  const pool = useMemo(() => rainPool(s.cards || [], TOPICS.filter((t) => t.level <= (s.level || 1)).flatMap((t) => t.words)), [s.cards, s.level]);
  const same = useMemo(() => sameMeaning([...TOPICS.flatMap((t) => t.words), ...pool.words]), [pool]);
  const [phase, setPhase] = useState('ready'); // ready | play | done
  const [paused, setPaused] = useState(false);
  const [byTap, setByTap] = useState(touch); // набор слогами вместо клавиатуры
  const [input, setInput] = useState('');
  const [inputKey, setInputKey] = useState(0);
  const [, frame] = useState(0);
  const g = useRef(null); // { drops, caught, lives, missed, wait, n, bag }
  const inputRef = useRef(null);
  const best = s.rainBest || 0;

  const start = () => {
    g.current = { drops: [], caught: 0, lives: LIVES, missed: [], wait: 0, n: 0, bag: [] };
    setInput('');
    setPaused(false);
    setPhase('play');
  };

  const spawn = (st) => {
    if (!st.bag.length) st.bag = pool.words.map((w) => [Math.random(), w]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    // одновременно не падают слова с одинаковым переводом: иначе непонятно, какое писать
    const i = st.bag.findIndex((w) => !st.drops.some((d) => d.ko === cardKey(w.ko) || d.ru === shortRu(w.ru)));
    if (i < 0) return;
    const [w] = st.bag.splice(i, 1);
    st.drops.push({ id: st.n, ko: cardKey(w.ko), ru: shortRu(w.ru), x: LANES[st.n % LANES.length], y: 0, t: fallTime(st.caught) });
    st.n++;
  };

  useEffect(() => {
    if (phase !== 'play' || paused) return;
    let raf, last = performance.now();
    const tick = (now) => {
      const st = g.current, dt = Math.min(60, now - last);
      last = now;
      st.wait -= dt;
      if (st.wait <= 0 || !st.drops.length) { spawn(st); st.wait = gapTime(st.caught); }
      for (const d of st.drops) d.y += dt / d.t;
      const down = st.drops.filter((d) => d.y >= 1);
      if (down.length) {
        st.drops = st.drops.filter((d) => d.y < 1);
        st.lives -= down.length;
        st.missed.push(...down);
        down.forEach(() => recordDrill('rain', 'all', false));
        setInput('');
        if (st.lives <= 0) {
          if (st.caught > best) { setRainBest(st.caught); if (st.caught >= 5) confetti({ count: 60 }); st.record = true; }
          setPhase('done');
          return;
        }
      }
      frame((x) => x + 1);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, paused, pool]);

  // ушли на другую вкладку — игра ждёт
  useEffect(() => {
    const f = () => { if (document.hidden) setPaused(true); };
    document.addEventListener('visibilitychange', f);
    return () => document.removeEventListener('visibilitychange', f);
  }, []);
  useEffect(() => { if (phase === 'play' && !paused && !byTap) inputRef.current?.focus(); }, [phase, paused, byTap, inputKey]);

  const type = (v) => {
    setInput(v);
    const st = g.current;
    const w = v.trim().normalize('NFC');
    const hit = st.drops.filter((d) => d.ko === w || same.get(d.ru.toLowerCase())?.has(w)).sort((a, b) => b.y - a.y)[0];
    if (!hit) return;
    st.drops = st.drops.filter((d) => d !== hit);
    st.caught++;
    recordDrill('rain', 'all', true);
    speak(hit.ko);
    setInput('');
    if (!byTap) setInputKey((k) => k + 1); // новое поле: иначе Windows дописывает в него последний слог
  };

  const st = g.current;
  const low = phase === 'play' ? [...st.drops].sort((a, b) => b.y - a.y)[0] : null;
  const bank = useMemo(() => (low ? syllableBank(low.ko, pool.words.map((w) => cardKey(w.ko))) : []), [low?.id]);
  useEffect(() => { if (byTap) setInput(''); }, [low?.id]);

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div className="muted" style={{ maxWidth: 620 }}>Падает перевод. Напишите слово по-корейски, пока капля не коснулась земли. Чем больше поймано, тем быстрее дождь.</div>
        <label className={'chip' + (byTap ? ' on' : '')}><input type="checkbox" checked={byTap} onChange={() => { setByTap(!byTap); setInput(''); }} /> без клавиатуры</label>
      </div>
      <div className="row rain-top">
        <span>Поймано: <b>{st?.caught || 0}</b></span>
        <span aria-label={`Жизни: ${st ? Math.max(0, st.lives) : LIVES}`}>{Array.from({ length: LIVES }, (_, i) => <Icon key={i} name="heart" solo className={i < (st?.lives ?? LIVES) ? '' : 'off'} />)}</span>
        <span className="muted">Рекорд: {best}</span>
        {phase === 'play' && <button className="btn sec sm" onClick={() => setPaused(!paused)}>{paused ? 'Продолжить' : 'Пауза'}</button>}
      </div>

      <div className="rain-sky">
        {phase === 'play' && st.drops.map((d) => <div key={d.id} className={'rain-drop' + (d === low ? ' low' : '')} style={{ left: d.x + '%', top: `calc(${d.y} * (100% - 40px))` }}>{d.ru}</div>)}
        {phase === 'ready' && (
          <div className="rain-mid">
            <Icon name="weather" size={56} solo />
            <div className="muted">{pool.extra ? `Слов из ваших карточек: ${pool.words.length - pool.extra}, остальные из тем вашего уровня.` : `Слова из ваших карточек: ${pool.words.length}.`}</div>
            <button className="btn" onClick={start}><Icon name="play" plain />Начать</button>
          </div>
        )}
        {phase === 'play' && paused && <div className="rain-mid"><b>Пауза</b><button className="btn" onClick={() => setPaused(false)}>Продолжить</button></div>}
        {phase === 'done' && (
          <div className="rain-mid" role="status">
            <h3>{st.record ? 'Новый рекорд!' : 'Игра окончена'} Поймано: {st.caught}</h3>
            <div>Упали: {st.missed.map((d) => <button key={d.id} className="chip" onClick={() => speak(d.ko)} title="Послушать"><b className="ko-word">{d.ko}</b> {d.ru}</button>)}</div>
            <button className="btn" onClick={start}><Icon name="refresh" />Ещё раз</button>
          </div>
        )}
      </div>

      {phase === 'play' && !paused && (byTap ? (
        <div className="rain-tap">
          <div className="rain-typed ko-word" aria-live="polite">{input || <span className="muted">соберите слово из слогов</span>}</div>
          <div className="row" style={{ justifyContent: 'center' }}>
            {bank.map((x, i) => <button key={i} className="drill-opt rain-syl" onClick={() => type(input + x)}><b className="ko-word">{x}</b></button>)}
            <button className="btn sec" onClick={() => setInput(input.slice(0, -1))} aria-label="Стереть слог"><Icon name="undo" solo /></button>
          </div>
        </div>
      ) : (
        <>
          <input key={inputKey} ref={inputRef} className="big-input" lang="ko" autoComplete="off" autoCapitalize="off" spellCheck={false} value={input} aria-label="Слово по-корейски"
            onChange={(e) => type(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { setInput(''); setInputKey((k) => k + 1); } if (e.key === 'Escape') setPaused(true); }}
            placeholder="напишите слово по-корейски" />
          <LayoutHint value={input} />
          <div className="muted" style={{ marginTop: 6 }}>Enter — очистить поле, Esc — пауза</div>
        </>
      ))}
    </div>
  );
}
