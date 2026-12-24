// Тренажёры: похожие звуки, числа на слух и спряжение. Их можно встроить в «Тренировку дня» (count + onDone).
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, recordDrill } from '../lib/storage';
import { SOUND_GROUPS } from '../data/soundPairs';
import { VERBS, FORMS, TYPES, TYPE_NAMES, conjugate, explain, verbType } from '../lib/conjugate';
import { compareLine } from '../lib/compare';
import { NUMBER_KINDS, checkNumber } from '../lib/numbers';
import { speak, hasKoreanVoice } from '../lib/tts';
import RainGame from '../components/RainGame';
import CountDrill from '../components/CountDrill';
import DiffView from '../components/DiffView';
import { LayoutHint } from '../components/KoSetup';
import Icon from '../components/Icon';
import { confetti } from '../lib/confetti';
import { go } from '../router';
import { TEXTS, textsOfLevel } from '../data/texts';

const TABS = [['sounds', 'headphones', 'Похожие звуки'], ['numbers', 'hash', 'Числа на слух'], ['counters', 'cards', 'Счётные слова'], ['conj', 'pen', 'Спряжение'], ['order', 'lyrics', 'Собери строку'], ['rain', 'weather', 'Дождь слов']];

export default function Drills({ param }) {
  const tab = TABS.some((t) => t[0] === param) ? param : 'sounds';
  return (
    <>
      <h1>Тренажёры</h1>
      <p className="sub">Короткие упражнения на то, что труднее всего в диктантах: различать звуки и числа на слух, считать предметы, ставить глагол в нужную форму, собирать строку из слов и быстро печатать.</p>
      <div className="lvl-tabs" role="tablist">
        {TABS.map(([id, icon, name]) => (
          <button key={id} role="tab" className={'lvl-tab' + (tab === id ? ' on' : '')} onClick={() => go('/drills/' + id)}>
            <Icon name={icon} />{name}
          </button>
        ))}
      </div>
      {tab === 'sounds' ? <SoundDrill key="s" /> : tab === 'numbers' ? <NumberDrill key="n" /> : tab === 'counters' ? <CountDrill key="k" /> : tab === 'rain' ? <RainGame key="r" /> : tab === 'order' ? <OrderDrill key="o" /> : <ConjDrill key="c" />}
    </>
  );
}

const acc = (st) => (st && st.ok + st.bad ? Math.round((st.ok / (st.ok + st.bad)) * 100) : null);
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);
/** Случайный элемент с весами: чаще то, в чём больше ошибок (не больше чем вдвое чаще, чтобы задания чередовались) */
function weighted(items, weight) {
  const w = items.map((x) => Math.min(2, weight(x)));
  let r = Math.random() * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < items.length; i++) if ((r -= w[i]) <= 0) return items[i];
  return items.at(-1);
}

/* ---------- Похожие звуки ---------- */

export function SoundDrill({ count = 10, onDone, embedded }) {
  const s = useStore();
  const stats = s.drills?.sounds || {};
  const [on, setOn] = useState(() => new Set(SOUND_GROUPS.map((g) => g.id)));
  const groups = SOUND_GROUPS.filter((g) => on.has(g.id));
  const [q, setQ] = useState(null);
  const [picked, setPicked] = useState(null);
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const finished = n >= count && picked == null;

  const ask = () => {
    const st = stats;
    const g = weighted(groups.length ? groups : SOUND_GROUPS, (x) => 0.5 + ((st[x.id]?.bad || 0) + 1) / ((st[x.id]?.ok || 0) + 1));
    const set = g.sets[Math.floor(Math.random() * g.sets.length)];
    const options = shuffle(set);
    const answer = options[Math.floor(Math.random() * options.length)];
    setQ({ g, options, answer });
    setPicked(null);
    setTimeout(() => speak(answer, { rate: 0.85 }), 120);
  };
  useEffect(() => { ask(); }, []);

  const pick = (o) => {
    if (picked != null || !q) return;
    setPicked(o);
    const ok = o === q.answer;
    if (ok) setScore((x) => x + 1);
    recordDrill('sounds', q.g.id, ok);
    setN((x) => x + 1);
  };
  const next = () => {
    if (n >= count) { setPicked(null); if (score / count >= 0.8) confetti({ count: 50 }); onDone?.(score, count); return; }
    ask();
  };
  const restart = () => { setN(0); setScore(0); ask(); };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea, select') || !q) return;
      const k = Number(e.key);
      if (picked == null && k >= 1 && k <= q.options.length) { e.preventDefault(); pick(q.options[k - 1]); }
      else if (e.key === 'r' || e.key === 'к' || e.key === 'Escape') { e.preventDefault(); speak(q.answer, { rate: 0.85 }); }
      else if (picked != null && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggle = (id) => setOn((prev) => {
    const x = new Set(prev);
    if (x.has(id) && x.size > 1) x.delete(id); else x.add(id);
    return x;
  });

  return (
    <div className={embedded ? '' : 'card'} style={embedded ? null : { marginTop: 16 }}>
      {!embedded && (
        <>
          <div className="muted">Звучит один из похожих слогов. Выберите, какой вы услышали. Чаще попадаются пары, в которых вы ошибаетесь.</div>
          <div className="topic-filter">
            {SOUND_GROUPS.map((g) => {
              const a = acc(stats[g.id]);
              return (
                <button key={g.id} className={'chip' + (on.has(g.id) ? ' on' : '')} onClick={() => toggle(g.id)} title={g.tip}>
                  <span className="ko-word">{g.name}</span>{a != null && <small className={a >= 80 ? 'c-ok' : a < 60 ? 'c-bad' : ''}> {a}%</small>}
                </button>
              );
            })}
          </div>
          {!hasKoreanVoice() && <div className="note warn"><Icon name="speaker" />В браузере нет корейского голоса — звук может не играть.</div>}
        </>
      )}

      {finished ? (
        <div className="drill-done">
          <Icon name={score / count >= 0.8 ? 'party' : 'target'} size={48} solo />
          <h3>Верно {score} из {count}</h3>
          {!embedded && <button className="btn" onClick={restart}><Icon name="refresh" />Ещё раунд</button>}
        </div>
      ) : q && (
        <div className="drill">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted">Вопрос {Math.min(n + (picked == null ? 1 : 0), count)} из {count} · верно {score}</span>
            <span className="muted ko-word">{q.g.name}</span>
          </div>
          <button className="speak-btn drill-speak" onClick={() => speak(q.answer, { rate: 0.85 })} title="Послушать ещё раз (R)"><Icon name="speaker" plain solo /></button>
          <div className="row drill-opts">
            {q.options.map((o, i) => (
              <button key={o} className={'drill-opt' + (picked == null ? '' : o === q.answer ? ' ok' : o === picked ? ' bad' : '')} onClick={() => (picked == null ? pick(o) : speak(o, { rate: 0.85 }))}>
                <b className="ko-word">{o}</b><kbd>{i + 1}</kbd>
              </button>
            ))}
          </div>
          {picked != null && (
            <>
              <div className={picked === q.answer ? 'ok-msg' : 'bad'} style={{ textAlign: 'center' }}>
                <Icon name={picked === q.answer ? 'ok' : 'error'} />{picked === q.answer ? 'Верно!' : <>Звучало <b className="ko-word">{q.answer}</b></>}
              </div>
              <div className="muted" style={{ textAlign: 'center' }}>{q.g.tip}. Нажмите на вариант, чтобы сравнить звучание.</div>
              <div className="row" style={{ justifyContent: 'center', marginTop: 10 }}>
                <button className="btn" onClick={next}>{n >= count ? 'Итог' : 'Дальше'} (Enter)</button>
              </div>
            </>
          )}
          {picked == null && <div className="muted" style={{ textAlign: 'center' }}>Клавиши 1–{q.options.length} — ответ, R — послушать ещё раз</div>}
        </div>
      )}
    </div>
  );
}

/* ---------- Числа на слух ---------- */

export function NumberDrill({ count = 10, onDone, embedded }) {
  const s = useStore();
  const stats = s.drills?.numbers || {};
  const [on, setOn] = useState(() => new Set(NUMBER_KINDS.map((k) => k.id)));
  const [slow, setSlow] = useState(false);
  const [q, setQ] = useState(null);
  const [input, setInput] = useState('');
  const [res, setRes] = useState(null); // true | false
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const inputRef = useRef(null);
  const finished = n >= count && res == null;
  const say = (text, r = slow ? 0.6 : 0.9) => speak(text, { rate: r });

  const ask = (kinds = on) => {
    const list = NUMBER_KINDS.filter((k) => kinds.has(k.id));
    const k = weighted(list.length ? list : NUMBER_KINDS, (x) => 0.5 + ((stats[x.id]?.bad || 0) + 1) / ((stats[x.id]?.ok || 0) + 1));
    const t = k.make(s.level || 1);
    setQ({ k, ...t });
    setInput('');
    setRes(null);
    setTimeout(() => { say(t.ko); inputRef.current?.focus(); }, 120);
  };
  useEffect(() => { ask(); }, []);

  const check = () => {
    if (res != null) return next();
    if (!q || !input.trim()) return say(q.ko);
    const ok = checkNumber(q.k.id, input, q.answer);
    setRes(ok);
    if (ok) setScore((x) => x + 1);
    recordDrill('numbers', q.k.id, ok);
    setN((x) => x + 1);
  };
  const next = () => {
    if (n >= count) { setRes(null); if (score / count >= 0.8) confetti({ count: 50 }); onDone?.(score, count); return; }
    ask();
  };
  const restart = () => { setN(0); setScore(0); ask(); };

  useEffect(() => {
    const onKey = (e) => {
      if (res != null && e.key === 'Enter' && !e.target.closest?.('input, textarea')) { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggle = (id) => {
    const x = new Set(on);
    if (x.has(id) && x.size > 1) x.delete(id); else x.add(id);
    setOn(x);
    ask(x);
  };

  return (
    <div className={embedded ? '' : 'card'} style={embedded ? null : { marginTop: 16 }}>
      {!embedded && (
        <>
          <div className="muted">Послушайте и запишите цифрами. В корейском две системы счёта: 일, 이, 삼 — для денег, минут, дат и телефонов; 하나, 둘, 셋 — для штук, людей, возраста и часов.</div>
          <div className="topic-filter">
            {NUMBER_KINDS.map((k) => {
              const a = acc(stats[k.id]);
              return (
                <button key={k.id} className={'chip' + (on.has(k.id) ? ' on' : '')} onClick={() => toggle(k.id)}>
                  {k.name}{a != null && <small className={a >= 80 ? 'c-ok' : a < 60 ? 'c-bad' : ''}> {a}%</small>}
                </button>
              );
            })}
            <label className="chip"><input type="checkbox" checked={slow} onChange={(e) => setSlow(e.target.checked)} /> <Icon name="turtle" />медленно</label>
          </div>
          {!hasKoreanVoice() && <div className="note warn"><Icon name="speaker" />В браузере нет корейского голоса — звук может не играть.</div>}
        </>
      )}

      {finished ? (
        <div className="drill-done">
          <Icon name={score / count >= 0.8 ? 'party' : 'target'} size={48} solo />
          <h3>Верно {score} из {count}</h3>
          {!embedded && <button className="btn" onClick={restart}><Icon name="refresh" />Ещё раунд</button>}
        </div>
      ) : q && (
        <div className="drill">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted">Вопрос {Math.min(n + (res == null ? 1 : 0), count)} из {count} · верно {score}</span>
            <span className="tag">{q.k.name}</span>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="speak-btn" onClick={() => { say(q.ko); inputRef.current?.focus(); }} title="Послушать ещё раз (Esc)"><Icon name="speaker" plain solo /></button>
            <button className="btn sec sm" onClick={() => { say(q.ko, 0.55); inputRef.current?.focus(); }}><Icon name="snail" />Ещё медленнее</button>
          </div>
          {q.q && <div className="muted" style={{ textAlign: 'center' }}>{q.q}</div>}
          <input
            ref={inputRef}
            className="big-input"
            inputMode={q.k.id === 'time' || q.k.id === 'date' ? 'decimal' : 'numeric'}
            value={input}
            disabled={res != null}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') { e.preventDefault(); check(); }
              if (e.key === 'Escape') { e.preventDefault(); say(q.ko); }
            }}
            placeholder={q.k.hint}
          />
          {res != null ? (
            <>
              <div className={res ? 'ok-msg' : 'bad'}>
                <Icon name={res ? 'ok' : 'error'} />{res ? 'Верно: ' : 'Правильно: '}<b>{q.show}</b>
              </div>
              <div className="num-ko"><span className="ko-word">{q.ko}</span> <button className="btn sec xs" onClick={() => say(q.ko)}><Icon name="speaker" solo /></button></div>
              <div className="row" style={{ marginTop: 6 }}>
                <button className="btn" onClick={next}>{n >= count ? 'Итог' : 'Дальше'} (Enter)</button>
              </div>
            </>
          ) : (
            <div className="row">
              <button className="btn" onClick={check}>Проверить (Enter)</button>
              <span className="muted">Esc — послушать ещё раз</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ---------- Спряжение ---------- */

const norm = (x) => x.normalize('NFC').replace(/[\s.!?,~]/g, '');

export function ConjDrill({ count = 8, onDone, embedded, forms: onlyForms }) {
  const s = useStore();
  const stats = s.drills?.conj || {};
  const [forms, setForms] = useState(() => new Set(onlyForms || FORMS.map((f) => f.id)));
  const [types, setTypes] = useState(() => new Set(TYPES));
  const [q, setQ] = useState(null);
  const [input, setInput] = useState('');
  const [res, setRes] = useState(null); // {ok, cmp}
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const inputRef = useRef(null);
  const finished = n >= count && !res;

  const pool = useMemo(() => VERBS.filter((v) => types.has(verbType(v))), [types]);

  const ask = () => {
    const fs = FORMS.filter((f) => forms.has(f.id));
    for (let tries = 0; tries < 30; tries++) {
      const f = weighted(fs, (x) => 0.5 + ((stats[x.id]?.bad || 0) + 1) / ((stats[x.id]?.ok || 0) + 1));
      const list = pool.filter((v) => !(f.verbOnly && v.a));
      if (!list.length) continue;
      const v = list[Math.floor(Math.random() * list.length)];
      if (q && q.v === v && q.f === f) continue;
      setQ({ v, f, answer: conjugate(v, f.id) });
      setInput('');
      setRes(null);
      setTimeout(() => inputRef.current?.focus(), 30);
      return;
    }
    setQ(null);
  };
  useEffect(() => { ask(); }, [forms, types]);

  const check = () => {
    if (res) return next();
    if (!q || !input.trim()) return;
    const ok = norm(input) === norm(q.answer);
    setRes({ ok, cmp: compareLine(q.answer, input) });
    if (ok) setScore((x) => x + 1);
    recordDrill('conj', q.f.id, ok);
    setN((x) => x + 1);
    speak(q.answer);
  };
  const next = () => {
    if (n >= count) { setRes(null); if (score / count >= 0.8) confetti({ count: 50 }); onDone?.(score, count); return; }
    ask();
  };
  const restart = () => { setN(0); setScore(0); ask(); };

  useEffect(() => {
    const onKey = (e) => { if (res && e.key === 'Enter' && !e.target.closest?.('input, textarea')) { e.preventDefault(); next(); } };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const toggle = (set, setter, id) => setter(() => {
    const x = new Set(set);
    if (x.has(id) && x.size > 1) x.delete(id); else x.add(id);
    return x;
  });

  return (
    <div className={embedded ? '' : 'card'} style={embedded ? null : { marginTop: 16 }}>
      {!embedded && (
        <>
          <div className="muted">Поставьте слово в нужную форму и напишите хангылем. Пробелы можно не ставить.</div>
          <div className="topic-filter">
            <span className="muted">Формы:</span>
            {FORMS.map((f) => {
              const a = acc(stats[f.id]);
              return (
                <button key={f.id} className={'chip' + (forms.has(f.id) ? ' on' : '')} onClick={() => toggle(forms, setForms, f.id)} title={f.ex}>
                  {f.name}{a != null && <small className={a >= 80 ? 'c-ok' : a < 60 ? 'c-bad' : ''}> {a}%</small>}
                </button>
              );
            })}
          </div>
          <div className="topic-filter">
            <span className="muted">Глаголы:</span>
            {TYPES.map((t) => (
              <button key={t || 'reg'} className={'chip' + (types.has(t) ? ' on' : '')} onClick={() => toggle(types, setTypes, t)}>
                <span className="ko-word">{TYPE_NAMES[t]}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {finished ? (
        <div className="drill-done">
          <Icon name={score / count >= 0.8 ? 'party' : 'target'} size={48} solo />
          <h3>Верно {score} из {count}</h3>
          {!embedded && <button className="btn" onClick={restart}><Icon name="refresh" />Ещё раунд</button>}
        </div>
      ) : q ? (
        <div className="drill">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted">Вопрос {Math.min(n + (res ? 0 : 1), count)} из {count} · верно {score}</span>
            {verbType(q.v) && <span className="tag">{TYPE_NAMES[verbType(q.v)]}-неправильный</span>}
          </div>
          <div className="conj-q">
            <b className="ko-word">{q.v.v}</b> <span className="muted">— {q.v.ru}</span>
            <div className="conj-form">→ {q.f.name} <span className="muted">({q.f.ru})</span></div>
          </div>
          <input
            ref={inputRef}
            className="big-input"
            lang="ko"
            value={input}
            disabled={!!res}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); check(); } }}
            placeholder="напишите форму…"
          />
          <LayoutHint value={input} />
          {res ? (
            <>
              {res.ok
                ? <div className="ok-msg"><Icon name="ok" />Верно: <b className="ko-word">{q.answer}</b></div>
                : <><div className="bad"><Icon name="error" />Правильно: <b className="ko-word">{q.answer}</b></div><DiffView result={res.cmp} maxNotes={2} /></>}
              <div className="muted">{explain(q.v, q.f.id)}</div>
              <div className="row" style={{ marginTop: 10 }}>
                <button className="btn" onClick={next}>{n >= count ? 'Итог' : 'Дальше'} (Enter)</button>
                <button className="btn sec sm" onClick={() => speak(q.answer)}><Icon name="speaker" />Послушать</button>
              </div>
            </>
          ) : (
            <div className="row" style={{ marginTop: 10 }}>
              <button className="btn" onClick={check}>Проверить (Enter)</button>
              <button className="btn sec" onClick={() => { setInput(q.answer); setRes({ ok: false, cmp: compareLine(q.answer, '') }); recordDrill('conj', q.f.id, false); setN((x) => x + 1); speak(q.answer); }}>
                <Icon name="eye" />Показать
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="muted">Для выбранных форм и глаголов нет заданий — выберите другие.</div>
      )}
    </div>
  );
}

/* ---------- Собери строку: строки с ошибками из диктантов, слова перемешаны ---------- */

const MAX_WORDS = 12;
const splitWords = (ko) => ko.split(/\s+/).filter(Boolean);
// Группы слов, которые можно переставлять: группа кончается словом с частицей (저는 | 우리 가족을 | 정말 사랑해요)
const PARTICLE = /(은|는|이|가|을|를|에|에서|에게|한테|께|께서|도|만|와|과|하고|랑|이랑|으로|로|부터|까지|보다|처럼|의)$/;
export function phrases(words) {
  const out = [];
  let cur = [];
  words.forEach((w, i) => {
    cur.push(w);
    if (i < words.length - 1 && PARTICLE.test(w.replace(/[^가-힣]/g, ''))) { out.push(cur.join(' ')); cur = []; }
  });
  if (cur.length) out.push(cur.join(' '));
  return out;
}
/** Другой порядок засчитывается, только если переставлены целые группы и сказуемое (последняя группа) осталось в конце */
export function sameByPhrases(got, words) {
  const a = phrases(got), b = phrases(words);
  return a.length === b.length && a.at(-1) === b.at(-1) && [...a].sort().join('|') === [...b].sort().join('|');
}
const LEARNED = (st) => st && st.ok >= 2 && st.bad === 0; // собрана дважды без ошибок — больше не попадается

/** Строки, где в диктанте были ошибки: несколько попыток, подсказка «по словам», показанный ответ */
export function orderPool(s) {
  const out = [];
  const add = (key, l, from, p) => {
    const hard = p.revealed || p.words || (p.attempts || 0) > 1 || (p.best ?? 1) < 1;
    const n = splitWords(l.ko).length;
    if (hard && n >= 2 && n <= MAX_WORDS) out.push({ key, ko: l.ko, ru: l.ru || '', from });
  };
  for (const song of s.songs || []) for (const [i, p] of Object.entries(song.progress || {})) if (song.lines[i]) add('s:' + song.id + ':' + i, song.lines[i], song.title, p);
  for (const t of TEXTS) for (const [i, p] of Object.entries(s.texts?.[t.id]?.dict || {})) if (t.lines[i]) add('t:' + t.id + ':' + i, t.lines[i], t.title, p);
  return out;
}

export function OrderDrill({ count = 8, onDone, embedded }) {
  const s = useStore();
  const stats = s.drills?.order || {};
  const mine = useMemo(() => orderPool(s).filter((x) => !LEARNED(stats[x.key])), [s.songs, s.texts]);
  // своих строк мало — добавляем строки из текстов вашего уровня
  const extra = useMemo(() => textsOfLevel(s.level || 1).flatMap((t) => t.lines.map((l, i) => ({ key: 't:' + t.id + ':' + i, ko: l.ko, ru: l.ru, from: t.title, extra: true })))
    .filter((x) => { const n = splitWords(x.ko).length; return n >= 3 && n <= 9; }), [s.level]);
  const pool = mine.length >= 3 ? mine : [...mine, ...extra];
  const [q, setQ] = useState(null);
  const [picked, setPicked] = useState([]); // индексы из q.shuffled
  const [res, setRes] = useState(null);
  const [n, setN] = useState(0);
  const [score, setScore] = useState(0);
  const finished = n >= count && res == null;

  const ask = () => {
    let x = null;
    for (let t = 0; t < 10; t++) { x = weighted(pool, (y) => (mine.includes(y) ? 1 : 0.4) + (stats[y.key]?.bad || 0) * 0.5); if (!q || x.key !== q.key) break; }
    if (!x) return setQ(null);
    const words = splitWords(x.ko);
    let sh = words;
    for (let t = 0; t < 8 && sh.join(' ') === words.join(' '); t++) sh = shuffle(words);
    setQ({ ...x, words, shuffled: sh });
    setPicked([]);
    setRes(null);
    setTimeout(() => speak(x.ko, { rate: 0.9 }), 120);
  };
  useEffect(() => { if (pool.length) ask(); }, []);

  const tap = (k) => { if (res == null && !picked.includes(k)) setPicked([...picked, k]); };
  const untap = (j) => { if (res == null) setPicked(picked.filter((_, i) => i !== j)); };
  const check = () => {
    if (res != null) return next();
    if (!q || picked.length < q.words.length) return;
    const got = picked.map((k) => q.shuffled[k]);
    const exact = got.join(' ') === q.words.join(' ');
    // в корейском роль слова задаёт частица, и порядок до сказуемого довольно свободный:
    // другой порядок при том же последнем слове тоже засчитываем, но с пометкой
    const alt = !exact && sameByPhrases(got, q.words);
    const ok = exact || alt;
    setRes(exact ? 'ok' : alt ? 'alt' : 'bad');
    if (ok) setScore((x) => x + 1);
    recordDrill('order', q.key, exact);
    setN((x) => x + 1);
    speak(q.ko, { rate: 0.9 });
  };
  const next = () => {
    if (n >= count) { setRes(null); if (score / count >= 0.8) confetti({ count: 50 }); onDone?.(score, count); return; }
    ask();
  };
  const restart = () => { setN(0); setScore(0); ask(); };

  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea') || !q) return;
      if (e.key === 'Enter') { e.preventDefault(); check(); }
      else if (e.key === 'Backspace' && res == null && picked.length) { e.preventDefault(); setPicked(picked.slice(0, -1)); }
      else if (e.key === 'Escape') { e.preventDefault(); speak(q.ko, { rate: 0.9 }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!pool.length) return <div className="card" style={{ marginTop: 16 }}><div className="muted">Пока нет строк для сборки: пройдите диктант по песне или по тексту.</div></div>;

  return (
    <div className={embedded ? '' : 'card'} style={embedded ? null : { marginTop: 16 }}>
      {!embedded && (
        <div className="muted">
          Строка звучит, а её слова перемешаны — расставьте их по порядку. Сюда попадают строки, где в диктанте были ошибки
          ({mine.length ? <b>{mine.length}</b> : 'пока ни одной'}); строка, собранная дважды без ошибок, уходит из списка.
          {mine.length < 3 && ' Пока своих строк мало, добавлены строки из текстов вашего уровня.'}
        </div>
      )}
      {finished ? (
        <div className="drill-done">
          <Icon name={score / count >= 0.8 ? 'party' : 'target'} size={48} solo />
          <h3>Верно {score} из {count}</h3>
          {!embedded && <button className="btn" onClick={restart}><Icon name="refresh" />Ещё раунд</button>}
        </div>
      ) : q && (
        <div className="drill">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="muted">Строка {Math.min(n + (res == null ? 1 : 0), count)} из {count} · верно {score}</span>
            <span className="tag" title="Откуда строка">{q.extra ? 'текст' : 'ваша ошибка'} · {q.from}</span>
          </div>
          <div className="row" style={{ justifyContent: 'center' }}>
            <button className="speak-btn" onClick={() => speak(q.ko, { rate: 0.9 })} title="Послушать ещё раз (Esc)"><Icon name="speaker" plain solo /></button>
            <button className="btn sec sm" onClick={() => speak(q.ko, { rate: 0.55 })}><Icon name="snail" />медленно</button>
          </div>
          {q.ru && <div className="muted" style={{ textAlign: 'center' }}>{q.ru}</div>}
          <div className={'order-answer' + (res == null ? '' : res === 'bad' ? ' bad' : ' ok')}>
            {picked.length === 0 && <span className="muted">нажимайте на слова по порядку…</span>}
            {picked.map((k, j) => <button key={j} className="chip ko-word" onClick={() => untap(j)}>{q.shuffled[k]}</button>)}
          </div>
          <div className="order-bank">
            {q.shuffled.map((w, k) => <button key={k} className={'chip ko-word' + (picked.includes(k) ? ' used' : '')} disabled={picked.includes(k) || res != null} onClick={() => tap(k)}>{w}</button>)}
          </div>
          {res != null ? (
            <>
              {res === 'ok' && <div className="ok-msg"><Icon name="ok" />Верно!</div>}
              {res === 'alt' && (
                <div className="ok-msg">
                  <Icon name="ok" />Засчитано: части предложения можно переставлять — роли слов задают частицы, а сказуемое остаётся в конце.
                  <div className="muted">В строке было так: <b className="ko-word">{q.ko}</b></div>
                </div>
              )}
              {res === 'bad' && <div className="bad"><Icon name="error" />Правильно: <b className="ko-word">{q.ko}</b></div>}
              <div className="row" style={{ marginTop: 8 }}><button className="btn" onClick={next}>{n >= count ? 'Итог' : 'Дальше'} (Enter)</button></div>
            </>
          ) : (
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn" onClick={check} disabled={picked.length < q.words.length}>Проверить (Enter)</button>
              <button className="btn sec sm" onClick={() => setPicked([])} disabled={!picked.length}><Icon name="undo" />Сначала</button>
              <span className="muted">Backspace — убрать последнее слово</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
