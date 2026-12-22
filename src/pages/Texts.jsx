// Тексты и диалоги по уровням: чтение и аудирование с вопросами, как в TOPIK.
import { useEffect, useMemo, useRef, useState } from 'react';
import { textById, textsOfLevel } from '../data/texts';
import { LEVELS } from '../data/levels';
import { useStore, saveTextResult, textDone, logActivity, saveTextLine, textDictDone } from '../lib/storage';
import { compareLine } from '../lib/compare';
import { pronounce } from '../lib/pronounce';
import { wrongWords, handleMistakes, MISTAKE_LIMIT } from '../lib/mistakes';
import DiffView from '../components/DiffView';
import WordSteps from '../components/WordSteps';
import { ReadingLine } from '../components/Pronunciation';
import { speak, stopSpeak, hasKoreanVoice } from '../lib/tts';
import { go } from '../router';
import { LayoutHint } from '../components/KoSetup';
import Icon from '../components/Icon';
import { confetti } from '../lib/confetti';

const LVLS = LEVELS.filter((l) => textsOfLevel(l.n).length > 0);

export default function Texts({ text, mode }) {
  const s = useStore();
  const [tab, setTab] = useState(() => (LVLS.some((l) => l.n === s.level) ? s.level : LVLS[0]?.n || 1));
  const t = text && textById(text);
  if (t && mode === 'dict') return <TextDictation key={t.id + '-d'} text={t} />;
  if (t) return <Reader key={t.id} text={t} />;

  const list = textsOfLevel(tab);
  const done = list.filter((x) => textDone(s.texts?.[x.id])).length;
  return (
    <>
      <h1>Тексты и диалоги</h1>
      <p className="sub">Короткие тексты и разговоры по уровням: прочитайте или послушайте и ответьте на вопросы, как в TOPIK.</p>
      <div className="lvl-tabs" role="tablist">
        {LVLS.map((x) => {
          const ls = textsOfLevel(x.n);
          const d = ls.filter((y) => textDone(s.texts?.[y.id])).length;
          return (
            <button key={x.n} role="tab" aria-selected={tab === x.n} className={'lvl-tab' + (tab === x.n ? ' on' : '')} onClick={() => setTab(x.n)} title={x.name}>
              <b className="ko-word">{x.n}급</b>
              <small>{d}/{ls.length}</small>
              {s.level === x.n && <span className="lvl-me" title="Ваш уровень" />}
            </button>
          );
        })}
      </div>
      {list.length === 0 ? <p className="muted">Тексты этого уровня скоро появятся.</p> : (
        <>
          <div className="row" style={{ margin: '10px 0 14px' }}>
            <div className="bar" style={{ width: 420, maxWidth: '100%' }}><i style={{ width: `${(done / list.length) * 100}%` }} /></div>
            <span className="muted">пройдено {done} из {list.length}</span>
          </div>
          <div className="lesson-grid">
            {list.map((x) => {
              const r = s.texts?.[x.id];
              const ok = textDone(r);
              return (
                <div key={x.id} className={'card lesson-tile' + (ok ? ' done' : '')} onClick={() => go('/texts/' + x.id)}>
                  <div className="lesson-num">{ok ? <Icon name="ok" solo /> : <Icon name={x.kind === 'dialog' ? 'chat' : 'books'} solo />}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <b>{x.title}</b>
                    <div className="muted">{x.about}</div>
                    <div className="lesson-meta">
                      <span className="pill">{x.kind === 'dialog' ? 'диалог' : 'текст'}</span>
                      <span className="muted">{x.questions.length} вопр.</span>
                      {r?.tries > 0 && <span className="muted">результат: {r.best}/{r.total}</span>}
                      {textDictDone(r, x) > 0 && <span className="muted"><Icon name="pen" />диктант {textDictDone(r, x)}/{x.lines.length}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </>
  );
}

function Reader({ text }) {
  const s = useStore();
  const [listen, setListen] = useState(false); // режим аудирования: текст скрыт до ответов
  const [showRu, setShowRu] = useState(false);
  const [playing, setPlaying] = useState(-1);
  const [answers, setAnswers] = useState({});
  const [round, setRound] = useState(0);
  const orders = useMemo(() => text.questions.map((q) => q.options.map((_, k) => k).sort(() => Math.random() - 0.5)), [text.id, round]);
  const total = text.questions.length;
  const answered = Object.keys(answers).length;
  const score = text.questions.filter((q, i) => answers[i] === q.a).length;
  const finished = answered === total;
  const r = s.texts?.[text.id];
  const list = textsOfLevel(text.level);
  const next = list[list.findIndex((x) => x.id === text.id) + 1];

  useEffect(() => () => stopSpeak(), []);
  useEffect(() => {
    if (finished) {
      saveTextResult(text.id, score, total);
      if (score / total >= 0.8) confetti({ count: 60 });
    }
  }, [finished]);

  const playFrom = (i) => {
    if (i >= text.lines.length) { setPlaying(-1); return; }
    setPlaying(i);
    speak(text.lines[i].ko, { rate: 0.95, onend: () => playFrom(i + 1) });
  };
  const playAll = () => {
    if (playing >= 0) { stopSpeak(); setPlaying(-1); return; }
    playFrom(0);
  };
  const pick = (i, k) => {
    if (answers[i] != null) return;
    setAnswers((prev) => (prev[i] != null ? prev : { ...prev, [i]: k }));
    logActivity('text');
  };
  const hidden = listen && !finished;

  return (
    <>
      <button className="btn sec sm" onClick={() => go('/texts')}>← Все тексты</button>
      <h1 style={{ marginTop: 10 }}>{text.title} <span className={'pill ko-word lvl-pill l' + text.level}>{text.level}급</span></h1>
      <p className="sub">{text.about}</p>

      <div className="card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 10 }}>
          <div className="row" style={{ gap: 6 }}>
            <button className="btn sm" onClick={playAll}><Icon name={playing >= 0 ? 'close' : 'play'} />{playing >= 0 ? 'Стоп' : 'Слушать'}</button>
            <button className={'btn sec sm' + (listen ? ' on' : '')} onClick={() => setListen((v) => !v)} title="Текст скрыт, пока вы не ответите на вопросы">
              <Icon name={listen ? 'eyeOff' : 'headphones'} />{listen ? 'Аудирование: вкл' : 'Только на слух'}
            </button>
            <button className="btn sec sm" onClick={() => setShowRu((v) => !v)} disabled={hidden}><Icon name="globe" />{showRu ? 'Скрыть перевод' : 'Перевод'}</button>
            <button className="btn sec sm" onClick={() => { stopSpeak(); go('/texts/' + text.id + '/dict'); }} title="Записать текст на слух строка за строкой"><Icon name="pen" />Диктант{textDictDone(r, text) > 0 ? ` ${textDictDone(r, text)}/${text.lines.length}` : ''}</button>
          </div>
          <span className="muted">{text.kind === 'dialog' ? 'диалог' : 'текст'} · {text.lines.length} строк</span>
        </div>
        {hidden ? (
          <p className="muted">Текст скрыт. Нажмите «Слушать» и ответьте на вопросы — потом текст откроется.</p>
        ) : (
          <div className="text-lines">
            {text.lines.map((l, i) => (
              <div key={i} className={'text-line' + (playing === i ? ' on' : '')}>
                <button className="btn sec sm text-say" onClick={() => { stopSpeak(); setPlaying(-1); speak(l.ko); }} title="Послушать строку"><Icon name="speaker" /></button>
                <div>
                  <div className="ko-word">{l.who && <b className="text-who">{l.who}:</b>} {l.ko}</div>
                  {showRu && <div className="muted">{l.ru}</div>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}><Icon name="target2" />Вопросы</h3>
          <span className="muted">{answered ? `${score} из ${answered}` : `${total} вопросов`}{r ? ` · лучший результат ${r.best}/${r.total}` : ''}</span>
        </div>
        {text.questions.map((q, i) => {
          const a = answers[i];
          return (
            <div key={i} className="gq">
              <div className="gq-q">{q.q}</div>
              <div className="row" style={{ gap: 6 }}>
                {orders[i].map((k) => (
                  <button key={k} className={'chip' + (a == null ? '' : k === q.a ? ' ok' : k === a ? ' bad' : '')} onClick={() => pick(i, k)} disabled={a != null && k !== a && k !== q.a}>
                    {q.options[k]}
                  </button>
                ))}
              </div>
              {a != null && q.why && <div className="muted" style={{ marginTop: 4 }}>{a === q.a ? '✓ ' : '✗ '}{q.why}</div>}
            </div>
          );
        })}
        {finished && (
          <div className="row" style={{ marginTop: 10 }}>
            <b>{score / total >= 0.8 ? 'Текст пройден!' : 'Попробуйте ещё раз'} {score} из {total}</b>
            <button className="btn sec sm" onClick={() => { setAnswers({}); setRound((x) => x + 1); }}><Icon name="refresh" />Пройти заново</button>
          </div>
        )}
      </div>

      {next && (
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn sec" onClick={() => go('/texts/' + next.id)}>Следующий текст: {next.title} →</button>
        </div>
      )}
    </>
  );
}

/* ---------- Диктант по тексту: строка звучит (синтез речи), её надо записать хангылем ---------- */

const RATES = [0.95, 0.75, 0.5];
const firstOpen = (r, text) => { const i = text.lines.findIndex((_, k) => !r?.dict?.[k]?.solved && !r?.dict?.[k]?.revealed); return i < 0 ? 0 : i; };

function TextDictation({ text }) {
  const s = useStore();
  const r = s.texts?.[text.id];
  const [idx, setIdx] = useState(() => firstOpen(r, text));
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [rate, setRate] = useState(0.95);
  const [byWords, setByWords] = useState(false);
  const [phonetic, setPhonetic] = useState(false);
  const [caught, setCaught] = useState([]);
  const counted = useRef(new Set());
  const inputRef = useRef(null);
  const started = useRef(false);
  const line = text.lines[idx];
  const prog = r?.dict?.[idx] || {};
  const finished = !!(prog.solved || prog.revealed);
  const done = textDictDone(r, text);
  // для «Моих ошибок»: текст выглядит как песня (id, title, lines)
  const asSong = useMemo(() => ({ id: 'text:' + text.id, title: text.title, lines: text.lines }), [text.id]);

  const play = (rt = rate) => { started.current = true; speak(line.ko, { rate: rt }); inputRef.current?.focus(); };
  useEffect(() => {
    const p = r?.dict?.[idx] || {};
    const open = p.solved || p.revealed;
    setInput(open ? line.ko : '');
    setResult(open ? compareLine(line.ko, line.ko) : null);
    setByWords(false); setPhonetic(false); setCaught([]);
    counted.current = new Set();
    if (started.current && !open) setTimeout(() => speak(line.ko, { rate }), 150);
    inputRef.current?.focus();
  }, [idx]);
  useEffect(() => () => stopSpeak(), []);

  const noteMistakes = (words) => {
    const fresh = words.filter((w) => !counted.current.has(w));
    fresh.forEach((w) => counted.current.add(w));
    handleMistakes(fresh, asSong, idx).then((got) => got.length && setCaught((c) => [...c, ...got]));
  };
  const next = () => { if (idx < text.lines.length - 1) setIdx(idx + 1); };
  const check = () => {
    started.current = true;
    if (finished) return next();
    if (!input.trim()) return play();
    const res = compareLine(line.ko, input);
    setResult(res);
    setPhonetic(!res.perfect && compareLine(pronounce(line.ko).said, input).accuracy > res.accuracy + 0.05);
    saveTextLine(text.id, idx, { best: Math.max(prog.best ?? 0, res.accuracy), attempts: (prog.attempts || 0) + 1, ...(res.perfect ? { solved: true } : {}) });
    if (res.perfect) confetti({ el: inputRef.current });
    noteMistakes(wrongWords(res));
  };
  const reveal = () => {
    setInput(line.ko);
    setResult(compareLine(line.ko, line.ko));
    saveTextLine(text.id, idx, { revealed: true, best: prog.best ?? 0, attempts: (prog.attempts || 0) + 1 });
  };
  const wordsDone = (wrong) => {
    setInput(line.ko);
    setResult(compareLine(line.ko, line.ko));
    saveTextLine(text.id, idx, { solved: true, words: true, best: Math.max(prog.best ?? 0, wrong.length ? 0.8 : 1), attempts: (prog.attempts || 0) + 1 });
    confetti({ el: inputRef.current });
    noteMistakes(wrong);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !byWords) { e.preventDefault(); play(); }
      if (e.key === 'Enter' && finished && !e.target.closest?.('textarea, input, button')) { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      <button className="btn sec sm" onClick={() => go('/texts/' + text.id)}>← К тексту и вопросам</button>
      <h1 style={{ marginTop: 10 }}>Диктант: {text.title} <span className={'pill ko-word lvl-pill l' + text.level}>{text.level}급</span></h1>
      <p className="sub">Строка {idx + 1} из {text.lines.length} · записано {done}. Слушайте и пишите хангылем — как в диктанте по песням, только голос ровный и без музыки.</p>
      {!hasKoreanVoice() && <div className="note warn"><Icon name="speaker" />В браузере нет корейского голоса — звук может не играть.</div>}
      {done === text.lines.length && <div className="note ok"><Icon name="party" />Весь текст записан на слух! Теперь можно ответить на вопросы — <a href={'#/texts/' + text.id}>к тексту</a>.</div>}

      <div className="timeline" style={{ marginTop: 12 }}>
        {text.lines.map((_, i) => {
          const p = r?.dict?.[i] || {};
          return <button key={i} className={i === idx ? 'cur' : p.solved ? 'done' : p.revealed ? 'shown' : ''} onClick={() => setIdx(i)}>{i + 1}</button>;
        })}
      </div>

      <div className="row">
        <button className="btn" onClick={() => play()}><Icon name="play" />Слушать строку</button>
        {RATES.map((x) => (
          <button key={x} className={'btn sec' + (rate === x ? ' on' : '')} onClick={() => { setRate(x); play(x); }}>
            {x === 0.95 ? '1x' : x === 0.75 ? <><Icon name="turtle" />0.75x</> : <><Icon name="snail" />0.5x</>}
          </button>
        ))}
        <span className="muted">Esc — повторить</span>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        {line.who && <div className="muted" style={{ marginBottom: 6 }}>Говорит: <b className="ko-word">{line.who}</b></div>}
        {byWords && !finished ? (
          <>
            <WordSteps line={line.ko} onDone={wordsDone} playLine={() => play()} />
            <div className="row" style={{ marginTop: 8 }}><button className="btn sec sm" onClick={() => setByWords(false)}>← Писать строку целиком</button></div>
          </>
        ) : (
          <>
            <input
              ref={inputRef}
              className="big-input"
              lang="ko"
              value={input}
              disabled={finished}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); check(); } }}
              placeholder="переключите раскладку (Win + Пробел) и печатайте…"
            />
            <LayoutHint value={input} />
            <div className="row" style={{ marginTop: 10 }}>
              {!finished ? (
                <>
                  <button className="btn" onClick={check}>Проверить (Enter)</button>
                  <button className="btn sec" onClick={reveal}><Icon name="eye" />Показать ответ</button>
                  <button className="btn sec" onClick={() => setByWords(true)} title="Записать строку по одному слову"><Icon name="lyrics" />По словам</button>
                </>
              ) : (
                <>
                  <span className={prog.solved ? 'ok-msg' : 'muted'}><Icon name={prog.solved ? 'ok' : 'eye'} />{prog.solved ? (prog.words ? 'Записано по словам' : 'Записано верно') : 'Ответ показан'}</span>
                  {idx < text.lines.length - 1 && <button className="btn" onClick={next}>Следующая строка →</button>}
                </>
              )}
            </div>
          </>
        )}
        {result && !finished && !byWords && (
          <>
            <div className="acc">Точность: <b>{Math.round(result.accuracy * 100)}%</b></div>
            {phonetic && <div className="note info" style={{ margin: '8px 0' }}><Icon name="reading" />Вы записали так, как строка <b>звучит</b>, а пишется она иначе. <a href="#/reading">Правила чтения</a></div>}
            <DiffView result={result} />
          </>
        )}
        {caught.length > 0 && (
          <div className="note info mistakes-note">
            <Icon name="target" />
            <span>{caught.map((c, i) => <span key={c.word}>{i > 0 && ', '}<b className="ko-word">{c.ko}</b></span>)} — ошибка уже {MISTAKE_LIMIT}-й раз, слово в колоде <a href="#/cards/mistakes">«Мои ошибки»</a>.</span>
          </div>
        )}
        {finished && (
          <div style={{ marginTop: 10 }}>
            <div className="muted">{line.ru}</div>
            <ReadingLine text={line.ko} />
          </div>
        )}
      </div>
    </>
  );
}
