// Диктант по одному слову: трудная строка разбивается на слова, каждое звучит отдельно (синтез речи) и пишется по очереди.
// Используется в диктанте песен и в диктанте по текстам.
import { useEffect, useRef, useState } from 'react';
import { compareLine } from '../lib/compare';
import { speak } from '../lib/tts';
import DiffView from './DiffView';
import { LayoutHint } from './KoSetup';
import Icon from './Icon';

const clean = (w) => w.replace(/[^가-힣0-9]/g, '');

/** Слова строки, которые надо писать: только те, где есть хангыль или цифры */
export const lineWords = (ko) => ko.split(/\s+/).filter((w) => clean(w));

/**
 * line — строка целиком; onDone(wrong) — все слова записаны (wrong — слова, где были ошибки);
 * playLine — сыграть строку целиком (в песне — кусок клипа).
 */
export default function WordSteps({ line, onDone, playLine }) {
  const words = lineWords(line);
  const [i, setI] = useState(0);
  const [input, setInput] = useState('');
  const [res, setRes] = useState(null);
  const wrong = useRef(new Set());
  const inputRef = useRef(null);
  const w = words[i];

  const say = (r = 0.8) => { if (w) speak(clean(w), { rate: r }); inputRef.current?.focus(); };
  useEffect(() => { setInput(''); setRes(null); if (w) setTimeout(() => say(), 120); }, [i, line]);

  const advance = () => {
    if (i + 1 >= words.length) onDone([...wrong.current]);
    else setI(i + 1);
  };
  const check = () => {
    if (!input.trim()) return say();
    const r = compareLine(clean(w), clean(input));
    setRes(r);
    if (r.perfect) setTimeout(advance, 450);
    else wrong.current.add(clean(w));
  };
  const show = () => { wrong.current.add(clean(w)); setInput(clean(w)); setRes(compareLine(clean(w), clean(w))); setTimeout(advance, 900); };

  if (!w) return null;
  return (
    <div className="wsteps">
      <div className="wsteps-line">
        {words.map((x, k) => (
          <span key={k} className={'wstep' + (k < i ? ' done' : k === i ? ' cur' : '')}>
            {k < i ? x : k === i ? '▶ ' + '•'.repeat(clean(x).length) : '•'.repeat(clean(x).length)}
          </span>
        ))}
      </div>
      <div className="row" style={{ gap: 6 }}>
        <button className="btn sm" onClick={() => say()}><Icon name="speaker" />Слово {i + 1} из {words.length}</button>
        <button className="btn sec sm" onClick={() => say(0.5)}><Icon name="snail" />медленно</button>
        {playLine && <button className="btn sec sm" onClick={playLine}><Icon name="play" />Вся строка</button>}
      </div>
      <input
        ref={inputRef}
        className="big-input"
        lang="ko"
        value={input}
        onChange={(e) => { setInput(e.target.value); setRes(null); }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); check(); }
          if (e.key === 'Escape') { e.preventDefault(); say(); }
        }}
        placeholder="напишите одно слово…"
      />
      <LayoutHint value={input} />
      <div className="row" style={{ marginTop: 8 }}>
        <button className="btn" onClick={check}>Проверить (Enter)</button>
        <button className="btn sec" onClick={show}><Icon name="eye" />Показать слово</button>
        <span className="muted">Esc — послушать ещё раз</span>
      </div>
      {res && !res.perfect && <DiffView result={res} maxNotes={2} />}
      {res?.perfect && <div className="ok-msg"><Icon name="ok" />Верно</div>}
    </div>
  );
}
