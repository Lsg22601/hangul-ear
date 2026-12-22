// Правила чтения: как пишется → как звучит. Проверка любого слова, правила с примерами и тренажёр.
import { useEffect, useMemo, useRef, useState } from 'react';
import { RULES, pronounce, cyrillic } from '../lib/pronounce';
import { compareLine } from '../lib/compare';
import { speak } from '../lib/tts';
import { useStore, logActivity } from '../lib/storage';
import { LayoutHint } from '../components/KoSetup';
import Icon from '../components/Icon';
import DiffView from '../components/DiffView';
import SpeakCheck from '../components/SpeakCheck';
import { SaidText, RuleChips } from '../components/Pronunciation';

// Дополнительные слова для тренажёра (кроме примеров к правилам)
const EXTRA = ['먹어요', '읽다', '없어요', '맛있어요', '앉으세요', '젊은', '국물', '박물관', '십만', '못 먹어요', '꽃잎',
  '밥물', '입니다', '싶어요', '좋네요', '넣다', '옳다', '부엌에', '밖에', '깎다', '숙제', '책상', '어젯밤', '받침', '닫다',
  '물냉면', '칼날', '한라산', '맏이', '끝이', '밭이', '독립', '정류장', '협력', '백년', '앞문', '걷는', '듣는'];

export default function Reading({ rule }) {
  const s = useStore();
  const [probe, setProbe] = useState('');
  const [casual, setCasual] = useState(false);
  const focusRef = useRef(null);

  useEffect(() => {
    if (rule && RULES[rule]) setTimeout(() => document.getElementById('rule-' + rule)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  }, [rule]);

  // слова из песен пользователя, которые читаются не так, как пишутся
  const songWords = useMemo(() => {
    const set = new Set();
    for (const song of s.songs) for (const l of song.lines) for (const w of l.ko.split(/\s+/)) {
      const word = w.replace(/[^가-힣]/g, '');
      if (word.length >= 2 && pronounce(word).said !== word) set.add(word);
    }
    return [...set];
  }, [s.songs]);

  const p = probe.trim() ? pronounce(probe.trim(), { casual }) : null;

  return (
    <>
      <h1>Правила чтения</h1>
      <p className="sub">По-корейски слова часто звучат не так, как пишутся: 합니다 слышится как [함니다]. Эти правила помогают в диктантах.</p>

      <div className="card">
        <h3><Icon name="search" />Как читается слово?</h3>
        <div className="row">
          <input ref={focusRef} type="text" lang="ko" value={probe} onChange={(e) => setProbe(e.target.value)} placeholder="например: 감사합니다, 같이, 별이 빛나요"
            style={{ flex: 1, minWidth: 220, marginTop: 0 }} />
          <label className="chip"><input type="checkbox" checked={casual} onChange={(e) => setCasual(e.target.checked)} /> живая речь</label>
        </div>
        {p && (
          <div className="probe-res">
            <div className="probe-said" onClick={() => speak(probe.trim())} title="Послушать">
              <Icon name="speaker" /><SaidText text={probe.trim()} casual={casual} />
            </div>
            <div className="muted cyr">{cyrillic(probe.trim())}</div>
            {p.rules.length ? <RuleChips text={probe.trim()} casual={casual} /> : <div className="muted">Читается так же, как пишется.</div>}
          </div>
        )}
      </div>

      <ReadingQuiz songWords={songWords} />

      <h2 className="section-h">Правила</h2>
      <div className="rules-grid">
        {Object.entries(RULES).map(([id, r]) => (
          <div key={id} id={'rule-' + id} className={'card rule-card' + (rule === id ? ' on' : '')}>
            <h3>{r.name}</h3>
            <div className="rule-short">{r.short}</div>
            <div className="muted" style={{ margin: '6px 0 10px', lineHeight: 1.6 }}>{r.text}</div>
            <div className="rule-ex">
              {r.examples.map((w) => (
                <button key={w} className="ex-chip" onClick={() => speak(w)} title="Послушать">
                  <span className="ko-word">{w}</span> → <SaidText text={w} casual={!!r.casual} />
                </button>
              ))}
            </div>
            {songWords.length > 0 && <SongExamples rule={id} words={songWords} />}
          </div>
        ))}
      </div>
    </>
  );
}

function SongExamples({ rule, words }) {
  const hits = words.filter((w) => pronounce(w).rules.includes(rule)).slice(0, 6);
  if (!hits.length) return null;
  return (
    <div className="muted" style={{ marginTop: 8 }}>
      В ваших песнях: {hits.map((w, i) => (
        <span key={w}>{i > 0 && ', '}<span className="ko-word link" onClick={() => speak(w)}>{w}</span> <SaidText text={w} /></span>
      ))}
    </div>
  );
}

/* ---------- Тренажёр «Как это читается?» ---------- */

function ReadingQuiz({ songWords }) {
  const pool = useMemo(() => {
    const all = [...Object.values(RULES).filter((r) => !r.casual).flatMap((r) => r.examples), ...EXTRA, ...songWords];
    return [...new Set(all)].filter((w) => pronounce(w).said !== w);
  }, [songWords]);
  const [word, setWord] = useState(() => pool[Math.floor(Math.random() * pool.length)]);
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [score, setScore] = useState({ ok: 0, bad: 0 });
  const inputRef = useRef(null);
  const said = pronounce(word).said;

  const next = () => {
    let w = word;
    while (pool.length > 1 && w === word) w = pool[Math.floor(Math.random() * pool.length)];
    setWord(w); setInput(''); setResult(null);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const check = () => {
    if (result) return next();
    if (!input.trim()) return;
    const r = compareLine(said, input);
    setResult(r);
    setScore((x) => (r.perfect ? { ...x, ok: x.ok + 1 } : { ...x, bad: x.bad + 1 }));
    logActivity('reading');
    speak(word);
  };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}><Icon name="reading" />Тренажёр: как это читается?</h3>
        <span className="muted"><Icon name="ok" />{score.ok} · <Icon name="error" />{score.bad}</span>
      </div>
      <div className="muted" style={{ marginTop: 4 }}>Напишите хангылем, как слово звучит на самом деле. Потом можно послушать и произнести самому.</div>
      <div className="rq">
        <div className="rq-word">{word}</div>
        <input ref={inputRef} className="big-input" lang="ko" value={input} disabled={!!result} placeholder="как звучит…"
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); check(); } }} />
        <LayoutHint value={input} />
        <div className="row" style={{ justifyContent: 'center', marginTop: 10 }}>
          {!result ? (
            <>
              <button className="btn" onClick={check}>Проверить (Enter)</button>
              <button className="btn sec" onClick={() => { setInput(said); setResult({ ...compareLine(said, said), shown: true }); logActivity('reading'); setScore((x) => ({ ...x, bad: x.bad + 1 })); speak(word); }}>
                <Icon name="eye" />Показать
              </button>
            </>
          ) : <button className="btn" onClick={next}>Следующее слово (Enter)</button>}
        </div>
        {result && (
          <div className="rq-res">
            {result.shown ? <div className="muted"><Icon name="eye" />Ответ показан</div> : result.perfect ? <div className="ok-msg"><Icon name="ok" />Верно!</div> : <DiffView result={result} maxNotes={0} />}
            <div className="probe-said" onClick={() => speak(word)}><Icon name="speaker" />{word} → <SaidText text={word} /></div>
            <div className="muted cyr">{cyrillic(word)}</div>
            <RuleChips text={word} />
            <SpeakCheck target={word} compact />
          </div>
        )}
      </div>
    </div>
  );
}
