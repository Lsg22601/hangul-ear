// Тренажёр счётных слов: картинка → число и счётное слово (고양이 세 마리).
import { useEffect, useState } from 'react';
import { useStore, recordDrill } from '../lib/storage';
import { COUNTERS, COUNT_ITEMS, makeCount, whyCount } from '../lib/counters';
import { speak } from '../lib/tts';
import CountPic from './CountPic';
import Icon from './Icon';
import { confetti } from '../lib/confetti';

const COUNT = 10;
const rate = (st) => (st ? Math.round((st.ok / (st.ok + st.bad)) * 100) : null);

export default function CountDrill() {
  const s = useStore();
  const stats = s.drills?.counters || {};
  // на 1급 сначала самые частые, остальные можно включить
  const [on, setOn] = useState(() => new Set(COUNTERS.filter((c) => c.basic || (s.level || 1) > 1).map((c) => c.id)));
  const [q, setQ] = useState(null);
  const [picked, setPicked] = useState(null);
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const finished = n >= COUNT && picked == null;

  const ask = (set = on) => {
    const list = COUNT_ITEMS.filter((x) => set.has(x.c) && x.ko !== q?.item.ko);
    const pool = list.length ? list : COUNT_ITEMS.filter((x) => set.has(x.c));
    const w = pool.map((x) => Math.min(3, 1 + (stats[x.c]?.bad || 0) / ((stats[x.c]?.ok || 0) + 1)));
    let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
    while (i < pool.length - 1 && (r -= w[i]) > 0) i++;
    setQ(makeCount(pool[i], 1 + Math.floor(Math.random() * 6)));
    setPicked(null);
  };
  useEffect(() => { ask(); }, []);

  const pick = (o) => {
    if (picked != null) return;
    const ok = o === q.right;
    setPicked(o);
    if (ok) setScore((x) => x + 1);
    setN((x) => x + 1);
    recordDrill('counters', q.item.c, ok);
    speak(`${q.item.ko} ${q.right}`);
  };
  const next = () => {
    if (n >= COUNT) { setPicked(null); if (score / COUNT >= 0.8) confetti({ count: 50 }); return; }
    ask();
  };
  const restart = () => { setN(0); setScore(0); ask(); };
  const toggle = (id) => {
    const x = new Set(on);
    if (x.has(id) && x.size > 1) x.delete(id); else x.add(id);
    setOn(x);
    if (picked == null && !finished) ask(x);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select, button') && e.key === 'Enter') return;
      if (e.altKey || e.ctrlKey || e.metaKey || !q || finished) return;
      const k = Number(e.key);
      if (picked == null && k >= 1 && k <= q.options.length) { e.preventDefault(); pick(q.options[k - 1]); }
      else if (picked != null && e.key === 'Enter') { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="muted">Предметы в корейском считают так: что, сколько, счётное слово. Посмотрите на картинку и выберите верный счёт.</div>
      <div className="topic-filter">
        {COUNTERS.map((c) => {
          const a = rate(stats[c.id]);
          return (
            <button key={c.id} className={'chip' + (on.has(c.id) ? ' on' : '')} aria-pressed={on.has(c.id)} onClick={() => toggle(c.id)} title={c.ru}>
              <span className="ko-word">{c.id}</span>{a != null && <small className={a >= 80 ? 'c-ok' : a < 60 ? 'c-bad' : ''}> {a}%</small>}
            </button>
          );
        })}
      </div>
      {finished ? (
        <div className="drill-done">
          <Icon name={score / COUNT >= 0.8 ? 'party' : 'target'} size={48} solo />
          <h3>Верно {score} из {COUNT}</h3>
          <button className="btn" onClick={restart}><Icon name="refresh" />Ещё раунд</button>
        </div>
      ) : q && (
        <div className="drill">
          <span className="muted">Вопрос {n + (picked == null ? 1 : 0)} из {COUNT} · верно {score}</span>
          <CountPic name={q.item.pic} n={q.n} />
          <div className="count-q"><b className="ko-word">{q.item.ko} {picked == null ? '___' : q.right}</b><span className="muted">{q.item.ru}: {q.n}</span></div>
          <div className="row drill-opts">
            {q.options.map((o, i) => (
              <button key={o} className={'drill-opt count-opt' + (picked == null ? '' : o === q.right ? ' ok' : o === picked ? ' bad' : '')} onClick={() => pick(o)}>
                <b className="ko-word">{o}</b><kbd>{i + 1}</kbd>
              </button>
            ))}
          </div>
          {picked != null && (
            <div style={{ textAlign: 'center' }} role="status">
              <div className={picked === q.right ? 'ok-msg' : 'bad'}><Icon name={picked === q.right ? 'ok' : 'error'} />{picked === q.right ? 'Верно!' : <>Правильно: <b className="ko-word">{q.right}</b></>}</div>
              <div className="muted">{whyCount(q)}</div>
              <button className="btn" style={{ marginTop: 10 }} onClick={next}>{n >= COUNT ? 'Итог' : 'Дальше'} (Enter)</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
