// Прописи: обвести букву или слог пальцем либо мышью, с номерами черт по порядку.
import { useEffect, useMemo, useRef, useState } from 'react';
import { LETTERS, isSyllable, sampleSyllable } from '../lib/hangul';
import { strokePaths, strokeLabel } from '../lib/writing';
import { useStore, logActivity } from '../lib/storage';
import { speak } from '../lib/tts';
import Icon from './Icon';

const SYLLABLES = [...'가나다라마바사아자차카타파하고노도로모보소오조호구누두우주한글밥물집꽃별'];
const FIRST_WORDS = ['한국', '사랑', '친구', '노래', '하늘', '안녕'];
const syl = (t) => [...(t || '')].filter(isSyllable);

export default function Writing() {
  const s = useStore();
  const [set, setSet] = useState('letters'); // letters | syllables | word
  const [text, setText] = useState('');
  const words = useMemo(() => {
    const mine = (s.cards || []).map((c) => c.ko).filter((w) => /^[가-힣]{1,4}$/.test(w)).slice(-12).reverse();
    return mine.length >= 4 ? mine : FIRST_WORDS;
  }, [s.cards?.length]);
  const word = syl(text).length ? syl(text) : [...words[0]];
  const items = set === 'letters' ? LETTERS.map((l) => l.ch) : set === 'syllables' ? SYLLABLES : word;
  const [i, setI] = useState(0);
  const [ink, setInk] = useState([]);
  const [blind, setBlind] = useState(false); // без образца
  const [checked, setChecked] = useState(false); // образец показан после письма по памяти
  const [demo, setDemo] = useState(0);
  const [done, setDone] = useState(() => new Set());
  const pad = useRef(null);
  const pen = useRef(false);
  const cur = items[Math.min(i, items.length - 1)];
  const paths = useMemo(() => strokePaths(cur), [cur]);
  const guide = !blind || checked;

  const clear = () => { setInk([]); setDemo(0); setChecked(false); };
  const open = (n) => { setI(n); clear(); };
  const choose = (x) => { setSet(x); open(0); setDone(new Set()); };
  const say = () => speak(isSyllable(cur) ? cur : sampleSyllable(cur));

  const at = (e) => {
    const r = pad.current.getBoundingClientRect();
    return `${(((e.clientX - r.left) / r.width) * 300).toFixed(1)} ${(((e.clientY - r.top) / r.height) * 300).toFixed(1)}`;
  };
  const down = (e) => {
    if (e.button) return;
    try { pad.current.setPointerCapture(e.pointerId); } catch { /* указатель уже отпущен */ }
    pen.current = true;
    const p = at(e);
    setDemo(0);
    setInk((x) => [...x, `M${p} L${p}`]);
  };
  const move = (e) => { if (pen.current) { const p = at(e); setInk((x) => [...x.slice(0, -1), x.at(-1) + ' L' + p]); } };
  const up = () => { pen.current = false; };

  // показать порядок: черты появляются одна за другой
  useEffect(() => {
    if (!demo || !pad.current || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const run = [...pad.current.querySelectorAll('.wr-demo')].map((p, n) => {
      const len = p.getTotalLength();
      p.style.strokeDasharray = `${len} ${len + 40}`;
      return p.animate([{ strokeDashoffset: len + 20 }, { strokeDashoffset: 0 }], { duration: 600, delay: n * 700, fill: 'both' });
    });
    return () => run.forEach((a) => a.cancel());
  }, [demo]);

  const enough = ink.length >= paths.length;
  const next = () => {
    if (!done.has(set + i)) { logActivity('letter'); setDone(new Set(done).add(set + i)); }
    open((i + 1) % items.length);
  };

  return (
    <div className="card wr">
      <div className="row" style={{ justifyContent: 'center' }}>
        {[['letters', 'Буквы'], ['syllables', 'Слоги'], ['word', 'Слова']].map(([v, t]) => <button key={v} className={'chip' + (set === v ? ' on' : '')} aria-pressed={set === v} onClick={() => choose(v)}>{t}</button>)}
        <label className={'chip' + (blind ? ' on' : '')}><input type="checkbox" checked={blind} onChange={() => { setBlind(!blind); clear(); }} /> без образца</label>
      </div>
      {set === 'word' && (
        <div className="wr-word">
          <div className="row" style={{ justifyContent: 'center' }}>
            {words.map((w) => <button key={w} className={'chip ko-word' + (word.join('') === w ? ' on' : '')} onClick={() => { setText(w); open(0); setDone(new Set()); }}>{w}</button>)}
          </div>
          <input type="text" lang="ko" value={text} maxLength={12} onChange={(e) => { setText(e.target.value); open(0); setDone(new Set()); }} placeholder="или своё слово по-корейски" aria-label="Своё слово по-корейски" />
        </div>
      )}
      <div className="wr-strip">
        {items.map((x, n) => <button key={n} className={'wr-item ko-word' + (n === i ? ' on' : '') + (done.has(set + n) ? ' done' : '')} aria-pressed={n === i} onClick={() => open(n)}>{x}</button>)}
      </div>

      <svg ref={pad} className="wr-pad" viewBox="0 0 300 300" role="img" aria-label={`Поле для письма: ${cur}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <path d="M150 0 L150 300 M0 150 L300 150" className="wr-grid" />
        {guide && paths.map((d, n) => <path key={n} d={d} className="wr-guide" />)}
        {demo > 0 && paths.map((d, n) => <path key={demo + '-' + n} d={d} className="wr-demo" />)}
        {ink.map((d, n) => <path key={n} d={d} className="wr-ink" />)}
        {guide && paths.map((d, n) => {
          const [x, y] = strokeLabel(d);
          return <g key={n} className="wr-num"><circle cx={x} cy={y} r="9.5" /><text x={x} y={y + 4} textAnchor="middle">{n + 1}</text></g>;
        })}
      </svg>
      <div className="muted" role="status">
        {blind && !checked ? <>Напишите <b className="ko-word">{cur}</b> по памяти, черт: {paths.length}</> : <>Обведите по порядку номеров. Черт: {Math.min(ink.length, paths.length)} из {paths.length}</>}
      </div>

      <div className="row" style={{ justifyContent: 'center' }}>
        <button className="btn sec" onClick={say}><Icon name="speaker" />Послушать</button>
        {guide && <button className="btn sec" onClick={() => { setInk([]); setDemo((x) => x + 1); }}><Icon name="play" />Показать порядок</button>}
        <button className="btn sec" onClick={() => setInk(ink.slice(0, -1))} disabled={!ink.length} title="Убрать последнюю черту" aria-label="Убрать последнюю черту"><Icon name="undo" solo /></button>
        <button className="btn sec" onClick={clear} disabled={!ink.length && !checked}>Стереть</button>
        {blind && !checked
          ? <button className="btn" onClick={() => setChecked(true)} disabled={!ink.length}>Сравнить с образцом</button>
          : <button className="btn" onClick={next} disabled={!enough}>Готово, дальше</button>}
      </div>
      <div className="muted">Сайт не оценивает почерк: сравнивайте с образцом сами.</div>
    </div>
  );
}
