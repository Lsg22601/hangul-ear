import { useEffect, useMemo, useRef, useState } from 'react';
import Keyboard from '../components/Keyboard';
import LiveKeyboard from '../components/LiveKeyboard';
import DiffView from '../components/DiffView';
import { LayoutHint } from '../components/KoSetup';
import { openSetup } from '../lib/koSetup';
import Icon from '../components/Icon';
import Writing from '../components/Writing';
import {
  LETTERS, GROUPS, KEY_OF, SHIFT_KEY_OF, keyFor, keysFor, sampleSyllable, compose, isVowel,
} from '../lib/hangul';
import { compareLine } from '../lib/compare';
import { speak, hasKoreanVoice } from '../lib/tts';
import { useStore, recordLetter, isLearned, lettersLearned, setTypingBest } from '../lib/storage';

const rand = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => [...arr].sort(() => Math.random() - 0.5);
const plainKey = (k) => k?.replace('Shift+', '');

export default function Alphabet({ param }) {
  const s = useStore();
  const [hoverKey, setHoverKey] = useState(null);
  const [tab, setTab] = useState(param === 'write' ? 'write' : 'sound');
  const tabs = useRef(null);
  // #/alphabet/write — сразу к прописям
  useEffect(() => { if (param === 'write') tabs.current?.scrollIntoView({ block: 'start' }); }, [param]);
  const [voiceOk, setVoiceOk] = useState(hasKoreanVoice());

  useEffect(() => {
    const t = setTimeout(() => setVoiceOk(hasKoreanVoice()), 800);
    return () => clearTimeout(t);
  }, []);

  return (
    <>
      <h1>Алфавит хангыль</h1>
      <p className="sub">
        Выучено {lettersLearned(s)} из 24 базовых букв. Буква считается выученной после 5 верных ответов с точностью от 80%.
      </p>
      {!voiceOk && (
        <div className="note">
          Браузер не нашёл корейский голос, поэтому озвучки не будет.{' '}
          <button className="btn sec sm" onClick={openSetup}>Как установить</button>
        </div>
      )}

      <div className="card">
        {GROUPS.map(([g, title]) => (
          <div key={g} style={{ marginBottom: 14 }}>
            <h3>{title}</h3>
            <div className="letters">
              {LETTERS.filter((l) => l.group === g).map((l) => {
                const k = keyFor(l.ch);
                const st = s.letters[l.ch];
                return (
                  <button
                    key={l.ch}
                    className={'letter' + (isLearned(st) ? ' learned' : '') + (hoverKey && plainKey(k) === hoverKey ? ' hl' : '')}
                    onMouseEnter={() => setHoverKey(plainKey(k) || null)}
                    onMouseLeave={() => setHoverKey(null)}
                    onClick={() => speak(sampleSyllable(l.ch))}
                    title={`${l.name} · звучит как ${sampleSyllable(l.ch)} · нажмите, чтобы послушать`}
                  >
                    <b>{l.ch}</b>
                    <small>{l.ru}</small>
                    <kbd>{k ? k.replace('Shift+', '⇧') : keysFor(l.ch).join('+')}</kbd>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3>
          Корейская раскладка (дубольсик) <span className="muted">· наведите на букву или на клавишу</span>
        </h3>
        <Keyboard highlight={hoverKey ? [hoverKey] : []} onHoverKey={setHoverKey} />
        <div className="kb-legend">
          <span><b style={{ color: '#ff8fae' }}>ㄱ</b> согласные: левая рука</span>
          <span><b style={{ color: '#8fa8ff' }}>ㅏ</b> гласные: правая рука</span>
          <span><b style={{ color: 'var(--warn)' }}>ㄲ</b> с зажатым Shift</span>
        </div>
        <div className="note info">
          <b>Переключение языка:</b> Win + Пробел. Внутри корейской раскладки переключение 한/A: <b>правый Alt</b>.
          <br />
          <b>Слоги набираются по буквам</b>, Windows сама собирает их в блок: <kbd>Q</kbd> ㅂ + <kbd>L</kbd> ㅣ + <kbd>C</kbd> ㅊ = <b>빛</b>.
          Сложная гласная набирается двумя клавишами: ㅘ = <kbd>H</kbd>+<kbd>K</kbd>.
        </div>
      </div>

      <div className="tabs" ref={tabs} style={{ marginTop: 24 }}>
        <button className={tab === 'sound' ? 'active' : ''} onClick={() => setTab('sound')}><Icon name="speaker" />Звук → буква</button>
        <button className={tab === 'keys' ? 'active' : ''} onClick={() => setTab('keys')}><Icon name="keyboard" />Буква → клавиша</button>
        <button className={tab === 'syll' ? 'active' : ''} onClick={() => setTab('syll')}><Icon name="pen" />Диктант слогов</button>
        <button className={tab === 'write' ? 'active' : ''} onClick={() => setTab('write')}><Icon name="pencil" />Прописи</button>
      </div>
      {tab === 'sound' && <SoundQuiz />}
      {tab === 'keys' && <TypingTrainer best={s.typingBest || 0} />}
      {tab === 'syll' && <SyllableTrainer />}
      {tab === 'write' && <Writing />}
    </>
  );
}

/* ---------- Тренажёр 1: слышу слог → выбираю букву ---------- */
function SoundQuiz() {
  const [group, setGroup] = useState('basic');
  const pool = useMemo(
    () =>
      LETTERS.filter((l) =>
        group === 'basic' ? l.basic : group === 'cons' ? l.group === 'cons' : group === 'vowel' ? l.group === 'vowel' : true,
      ),
    [group],
  );
  const [q, setQ] = useState(null);
  const [picked, setPicked] = useState(null);
  const [score, setScore] = useState({ ok: 0, bad: 0 });
  const timer = useRef(null);

  const next = (play = true) => {
    clearTimeout(timer.current);
    const a = rand(pool);
    const same = LETTERS.filter((l) => l.ch !== a.ch && isVowel(l.ch) === isVowel(a.ch) && (l.basic || !a.basic));
    const opts = shuffle([a, ...shuffle(same).slice(0, 3)]);
    setQ({ a, opts });
    setPicked(null);
    if (play) speak(sampleSyllable(a.ch));
  };

  useEffect(() => {
    next(false);
    return () => clearTimeout(timer.current);
  }, [pool]);

  if (!q) return null;
  const answer = (l) => {
    if (picked) return;
    const ok = l.ch === q.a.ch;
    setPicked(l.ch);
    recordLetter(q.a.ch, ok);
    setScore((s) => ({ ok: s.ok + (ok ? 1 : 0), bad: s.bad + (ok ? 0 : 1) }));
    if (!ok) speak(sampleSyllable(q.a.ch));
    timer.current = setTimeout(next, ok ? 800 : 1800);
  };

  return (
    <div className="card quiz">
      <div className="row" style={{ justifyContent: 'center' }}>
        {[['basic', 'Базовые 24'], ['cons', 'Согласные'], ['vowel', 'Гласные'], ['all', 'Все 40']].map(([v, t]) => (
          <button key={v} className={'chip' + (group === v ? ' on' : '')} onClick={() => setGroup(v)}>{t}</button>
        ))}
      </div>
      <button className="speak-btn" onClick={() => speak(sampleSyllable(q.a.ch))}><Icon name="speaker" plain solo /></button>
      <div className="muted">Нажмите на динамик и выберите букву, которую слышите (согласные звучат со слогом «а»)</div>
      <div className="opts">
        {q.opts.map((l) => (
          <button
            key={l.ch}
            className={picked ? (l.ch === q.a.ch ? 'ok' : l.ch === picked ? 'bad' : '') : ''}
            onClick={() => answer(l)}
          >
            <span className="opt-ch">{l.ch}</span>
            {picked && <small>{l.ru}</small>}
          </button>
        ))}
      </div>
      <div className="stats"><Icon name="ok" />{score.ok} · <Icon name="error" />{score.bad}</div>
    </div>
  );
}

/* ---------- Тренажёр 2: вижу букву → жму клавишу ---------- */
function TypingTrainer({ best }) {
  const [withShift, setWithShift] = useState(false);
  const pick = (prev) => {
    const pool = Object.entries(KEY_OF).map(([ch, k]) => [ch, k, false]);
    if (withShift) Object.entries(SHIFT_KEY_OF).forEach(([ch, k]) => pool.push([ch, k, true]));
    let n;
    do n = rand(pool); while (prev && n[0] === prev[0]);
    return n;
  };
  const [cur, setCur] = useState(() => pick(null));
  const [msg, setMsg] = useState('Просто нажмите клавишу. Раскладку переключать не нужно.');
  const [stats, setStats] = useState({ ok: 0, bad: 0, streak: 0 });
  const [flash, setFlash] = useState({});
  const [hint, setHint] = useState(null);

  useEffect(() => setCur(pick(null)), [withShift]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      if (!/^Key[A-Z]$/.test(e.code) || e.ctrlKey || e.altKey || e.metaKey) return;
      e.preventDefault();
      const k = e.code.slice(3);
      const [ch, need, sh] = cur;
      if (k === need && e.shiftKey === sh) {
        setFlash({ [k]: 'press' });
        setMsg(`Верно: ${sh ? 'Shift + ' : ''}${k} → ${ch}`);
        setStats((s) => {
          const streak = s.streak + 1;
          setTypingBest(streak);
          return { ...s, ok: s.ok + 1, streak };
        });
        recordLetter(ch, true);
        setHint(null);
        setCur(pick(cur));
      } else {
        setFlash({ [k]: 'miss' });
        setMsg(`Нет. ${ch} = ${sh ? 'Shift + ' : ''}${need}`);
        setStats((s) => ({ ...s, bad: s.bad + 1, streak: 0 }));
        recordLetter(ch, false);
        setHint(need);
      }
      setTimeout(() => setFlash({}), 220);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [cur]);

  return (
    <div className="card typer">
      <div className="q">{cur[0]}</div>
      <div className="muted">{msg}</div>
      <div className="row" style={{ justifyContent: 'center', margin: '10px 0' }}>
        <label className="chip">
          <input type="checkbox" checked={withShift} onChange={(e) => setWithShift(e.target.checked)} /> + двойные (Shift)
        </label>
      </div>
      <Keyboard small highlight={hint ? [hint] : []} flash={flash} />
      <div className="stats">
        <Icon name="ok" />{stats.ok} · <Icon name="error" />{stats.bad} · Серия: <b>{stats.streak}</b> · Рекорд: <b>{best}</b>
      </div>
    </div>
  );
}

/* ---------- Тренажёр 3: слышу слог → печатаю его хангылем ---------- */
const S_CHO = [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'];
const S_JUNG = [...'ㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ'];
const S_JONG = [...'ㄱㄴㄹㅁㅂㅇ'];

function SyllableTrainer() {
  const [withFinal, setWithFinal] = useState(false);
  const gen = () => compose(rand(S_CHO), rand(S_JUNG), withFinal && Math.random() < 0.7 ? rand(S_JONG) : '');
  const [target, setTarget] = useState(gen);
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [score, setScore] = useState({ ok: 0, bad: 0 });
  const inputRef = useRef(null);

  const next = () => {
    const t = gen();
    setTarget(t);
    setInput('');
    setResult(null);
    speak(t);
    inputRef.current?.focus();
  };
  useEffect(() => { setTarget(gen()); setResult(null); setInput(''); }, [withFinal]);

  const check = () => {
    if (!input.trim()) return;
    if (result?.perfect) return next();
    const r = compareLine(target, input);
    setResult(r);
    setScore((s) => ({ ok: s.ok + (r.perfect ? 1 : 0), bad: s.bad + (r.perfect ? 0 : 1) }));
  };

  return (
    <div className="card typer">
      <div className="row" style={{ justifyContent: 'center' }}>
        <label className="chip">
          <input type="checkbox" checked={withFinal} onChange={(e) => setWithFinal(e.target.checked)} /> со слогами с патчимом (밥, 강)
        </label>
      </div>
      <button className="speak-btn" onClick={() => { speak(target); inputRef.current?.focus(); }}><Icon name="speaker" plain solo /></button>
      <div className="muted">Послушайте слог и напечатайте его на корейской раскладке, затем нажмите Enter</div>
      <div style={{ maxWidth: 260, margin: '14px auto' }}>
        <input
          ref={inputRef}
          className="big-input"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.nativeEvent.isComposing) check();
            if (e.key === 'Escape') speak(target);
          }}
          placeholder="한"
          lang="ko"
        />
        <LayoutHint value={input} />
      </div>
      {!result?.perfect && <LiveKeyboard target={target} input={input} inputRef={inputRef} />}
      {result && (
        result.perfect ? (
          <div className={result.shown ? 'muted' : 'ok-msg'}>
            <Icon name={result.shown ? 'eye' : 'ok'} />{result.shown ? 'Ответ: ' : 'Верно: '}<b>{target}</b> = {keysFor(target).join(' ')} · Enter, чтобы продолжить
          </div>
        ) : (
          <div>
            <DiffView result={result} />
            <div className="row" style={{ justifyContent: 'center', marginTop: 8 }}>
              <button className="btn sec sm" onClick={() => { setInput(target); setResult({ ...compareLine(target, target), shown: true }); }}>Показать ответ</button>
              <button className="btn sec sm" onClick={next}>Следующий слог</button>
            </div>
          </div>
        )
      )}
      <div className="stats"><Icon name="ok" />{score.ok} · <Icon name="error" />{score.bad} · Esc повторяет звук</div>
    </div>
  );
}
