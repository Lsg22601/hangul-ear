// Тексты и диалоги по уровням: чтение и аудирование с вопросами, как в TOPIK.
import { useEffect, useMemo, useState } from 'react';
import { textById, textsOfLevel } from '../data/texts';
import { LEVELS } from '../data/levels';
import { useStore, saveTextResult, textDone, logActivity } from '../lib/storage';
import { speak, stopSpeak } from '../lib/tts';
import { go } from '../router';
import Icon from '../components/Icon';
import { confetti } from '../lib/confetti';

const LVLS = LEVELS.filter((l) => textsOfLevel(l.n).length > 0);

export default function Texts({ text }) {
  const s = useStore();
  const [tab, setTab] = useState(() => (LVLS.some((l) => l.n === s.level) ? s.level : LVLS[0]?.n || 1));
  const t = text && textById(text);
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
                      {r && <span className="muted">результат: {r.best}/{r.total}</span>}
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
