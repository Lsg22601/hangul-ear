// Уроки грамматики: список и урок (объяснение, формы, примеры, строки из ваших песен, тест).
import { useEffect, useMemo, useState } from 'react';
import { lessonById, lessonsOfLevel, findInSongs } from '../data/grammar';
import { LEVELS, levelInfo } from '../data/levels';
import { useStore, saveGrammarResult, lessonDone, isLessonDone, logActivity } from '../lib/storage';
import { speak } from '../lib/tts';
import { go } from '../router';
import Icon from '../components/Icon';
import { confetti } from '../lib/confetti';
import SpeakCheck from '../components/SpeakCheck';
import { SaidText } from '../components/Pronunciation';
import { pronounce } from '../lib/pronounce';
import { fillBlank } from '../lib/hangul';

export default function Grammar({ lesson }) {
  const s = useStore();
  const [tab, setTab] = useState(() => s.level || 1);
  const l = lesson && lessonById(lesson);
  if (l) return <Lesson key={l.id} lesson={l} />;

  const list = lessonsOfLevel(tab);
  const info = levelInfo(tab);
  const done = list.filter((x) => isLessonDone(s, x.id)).length;
  const weak = new Set(s.placement?.weak || []);
  const nextId = list.find((x) => !isLessonDone(s, x.id))?.id;
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>Уроки грамматики</h1>
          <p className="sub">Короткие уроки по самым нужным для песен конструкциям, по уровням TOPIK.</p>
        </div>
        <button className="btn sec sm" onClick={() => go('/level')}><Icon name="target2" />{s.level ? `Мой уровень: ${s.level}급` : 'Определить уровень'}</button>
      </div>
      <div className="lvl-tabs" role="tablist">
        {LEVELS.map((x) => {
          const ls = lessonsOfLevel(x.n);
          const d = ls.filter((y) => isLessonDone(s, y.id)).length;
          return (
            <button key={x.n} role="tab" aria-selected={tab === x.n} className={'lvl-tab' + (tab === x.n ? ' on' : '') + (ls.length ? '' : ' empty')} onClick={() => setTab(x.n)} title={`${x.name}: ${x.about}`}>
              <b className="ko-word">{x.n}급</b>
              <small>{ls.length ? `${d}/${ls.length}` : 'скоро'}</small>
              {s.level === x.n && <span className="lvl-me" title="Ваш уровень" />}
            </button>
          );
        })}
      </div>
      <p className="muted" style={{ margin: '4px 0 10px' }}><b>{info.name}.</b> {info.about}</p>
      {list.length > 0 && (
        <>
          <div className="row" style={{ marginBottom: 14 }}>
            <div className="bar" style={{ width: 420, maxWidth: '100%' }}><i style={{ width: `${(done / list.length) * 100}%` }} /></div>
            <span className="muted">пройдено {done} из {list.length}</span>
          </div>
          <div className="lesson-grid">
            {list.map((x, i) => {
              const g = s.grammar?.[x.id];
              const ok = lessonDone(g);
              const byTest = !ok && s.placement?.known?.includes(x.id);
              const isWeak = !ok && weak.has(x.id);
              const isNext = x.id === nextId && s.level === tab;
              return (
                <div key={x.id} className={'card lesson-tile' + (ok || byTest ? ' done' : '') + (isWeak ? ' weak' : '') + (isNext ? ' next' : '')} onClick={() => go('/grammar/' + x.id)}>
                  <div className="lesson-num">{ok || byTest ? <Icon name="ok" solo /> : i + 1}</div>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <b>{x.title}</b>
                    <div className="muted">{x.summary}</div>
                    <div className="lesson-meta">
                      <code>{x.pattern}</code>
                      {g && <span className="muted">тест: {g.best}/{g.total}</span>}
                      {byTest && <span className="pill pill-ok">знаю по тесту</span>}
                      {isWeak && <span className="pill pill-warn">повторить</span>}
                      {isNext && <span className="pill pill-accent">следующий</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
      {info.soon?.length > 0 && (
        <div className="card" style={{ marginTop: list.length ? 16 : 0 }}>
          <h3><Icon name="hourglass" />{list.length ? `Скоро ещё в ${tab}급` : `Уроки ${tab}급 готовятся`}</h3>
          <div className="muted" style={{ marginBottom: 8 }}>Какие темы здесь появятся:</div>
          <div className="lvl-links">{info.soon.map((t) => <span key={t} className="chip ko-word">{t}</span>)}</div>
        </div>
      )}
      <p className="muted src-note">
        Уровни сверены со списком 국립국어원 «문법표현 등급» (<a href="https://www.data.go.kr/data/15175098/fileData.do" target="_blank" rel="noreferrer">data.go.kr</a>):
        там начальный уровень (초급) — это 1–2급, средний (중급) — 3–4급. Порядок внутри этих пар — как в учебниках.
      </p>
    </>
  );
}

function Lesson({ lesson }) {
  const s = useStore();
  const same = lessonsOfLevel(lesson.level);
  const idx = same.indexOf(lesson);
  const next = same[idx + 1] || lessonsOfLevel(lesson.level + 1)[0];
  const inSongs = useMemo(() => findInSongs(lesson, s.songs), [lesson, s.songs]);
  const [speakIdx, setSpeakIdx] = useState(null);

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>{lesson.title}</h1>
          <p className="sub"><span className="pill pill-blue ko-word">{lesson.level}급</span> Урок {idx + 1} из {same.length} · <code>{lesson.pattern}</code>{s.placement?.known?.includes(lesson.id) && !lessonDone(s.grammar?.[lesson.id]) ? ' · вы знаете эту тему по тесту' : ''}</p>
        </div>
        <button className="btn sec sm" onClick={() => go('/grammar')}>← Все уроки</button>
      </div>

      <div className="grid lesson-grid2">
        <div className="card">
          <h3><Icon name="grammar" />Объяснение</h3>
          {lesson.explain.map((p, i) => <p key={i} className="lesson-p">{p}</p>)}
          <table className="forms">
            <tbody>
              {lesson.forms.map(([when, form, ex], i) => (
                <tr key={i}><td className="muted">{when}</td><td><b className="ko-word">{form}</b></td><td>{ex}</td></tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="card">
          <h3><Icon name="speaker" />Примеры</h3>
          {lesson.examples.map((e, i) => (
            <div key={i} className="g-ex">
              <div className="g-ex-ko" onClick={() => speak(e.ko)} title="Послушать">
                <Icon name="speaker" />{e.ko}
              </div>
              <div className="muted">
                {e.ru}
                {pronounce(e.ko).said !== e.ko.normalize('NFC') && <> · читается <SaidText text={e.ko} /></>}
              </div>
              {speakIdx === i
                ? <SpeakCheck target={e.ko} compact />
                : <button className="btn sec xs" onClick={() => setSpeakIdx(i)}><Icon name="mic" />Произнести</button>}
            </div>
          ))}
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3><Icon name="music" />В ваших песнях</h3>
        {inSongs.length ? inSongs.map((x, i) => (
          <div key={i} className="g-song">
            <span className="ko-word link" onClick={() => speak(x.ko)}>{highlight(x.ko, x.match)}</span>
            <span className="muted"> — {x.ru || x.song.title}</span>
          </div>
        )) : <div className="muted">В ваших песнях эта конструкция пока не встретилась. Добавьте песни — примеры появятся здесь сами.</div>}
      </div>

      <Quiz key={lesson.id} lesson={lesson} />

      {next && (
        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn sec" onClick={() => go('/grammar/' + next.id)}>Следующий урок: {next.title} →</button>
        </div>
      )}
    </>
  );
}

function highlight(text, part) {
  const i = text.indexOf(part);
  if (!part || i < 0) return text;
  return <>{text.slice(0, i)}<mark>{part}</mark>{text.slice(i + part.length)}</>;
}

function Quiz({ lesson }) {
  const s = useStore();
  const [answers, setAnswers] = useState({});
  const [round, setRound] = useState(0);
  // варианты показываем в случайном порядке, чтобы верный не стоял всегда на одном месте
  const orders = useMemo(() => lesson.quiz.map((q) => q.options.map((_, k) => k).sort(() => Math.random() - 0.5)), [lesson.id, round]);
  const total = lesson.quiz.length;
  const answered = Object.keys(answers).length;
  const score = lesson.quiz.filter((q, i) => answers[i] === q.a).length;
  const g = s.grammar?.[lesson.id];

  // тест решён целиком — сохраняем результат один раз
  useEffect(() => {
    if (answered === total) {
      saveGrammarResult(lesson.id, score, total);
      if (score / total >= 0.8) confetti({ count: 60 });
    }
  }, [answered === total]);

  const pick = (i, k) => {
    if (answers[i] != null) return;
    setAnswers((prev) => (prev[i] != null ? prev : { ...prev, [i]: k }));
    logActivity('grammar');
    // озвучиваем правильный вариант: для «먹다 → ___» — только то, что после стрелки
    const q = lesson.quiz[i];
    const filled = fillBlank(q.q.includes('→') ? q.q.split('→')[1] : q.q, q.options[q.a]).replace(/\(.*?\)/g, '');
    speak(filled.trim());
  };

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}><Icon name="target2" />Проверьте себя</h3>
        <span className="muted">{answered ? `${score} из ${answered}` : `${total} вопросов`}{g ? ` · лучший результат ${g.best}/${g.total}` : ''}</span>
      </div>
      {lesson.quiz.map((q, i) => {
        const a = answers[i];
        return (
          <div key={i} className="gq">
            <div className="gq-q"><span className="ko-word">{q.q}</span> <span className="muted">— {q.ru}</span></div>
            <div className="row" style={{ gap: 6 }}>
              {orders[i].map((k) => { const o = q.options[k]; return (
                <button key={k} className={'chip' + (a == null ? '' : k === q.a ? ' ok' : k === a ? ' bad' : '')} onClick={() => pick(i, k)} disabled={a != null && k !== a && k !== q.a}>
                  {o}
                </button>
              ); })}
              {a != null && <span className={a === q.a ? 'ok-msg' : 'bad'} style={{ fontSize: 13 }}><Icon name={a === q.a ? 'ok' : 'error'} />{q.why}</span>}
            </div>
          </div>
        );
      })}
      {answered === total && (
        <div className="row" style={{ marginTop: 12 }}>
          <span className={score / total >= 0.8 ? 'ok-msg' : 'warn'}>
            {score / total >= 0.8 ? <><Icon name="party" />Урок пройден: {score} из {total}</> : `Результат ${score} из ${total}. Для зачёта нужно 80% — попробуйте ещё раз.`}
          </span>
          <button className="btn sec sm" onClick={() => { setAnswers({}); setRound((r) => r + 1); }}><Icon name="refresh" />Пройти заново</button>
        </div>
      )}
    </div>
  );
}
