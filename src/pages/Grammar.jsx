// Уроки грамматики: список и урок (объяснение, формы, примеры, строки из ваших песен, тест).
import { useEffect, useMemo, useState } from 'react';
import { LESSONS, lessonById, findInSongs } from '../data/grammar';
import { useStore, saveGrammarResult, lessonDone, logActivity } from '../lib/storage';
import { speak } from '../lib/tts';
import { go } from '../router';
import Icon from '../components/Icon';
import { confetti } from '../lib/confetti';
import SpeakCheck from '../components/SpeakCheck';
import { SaidText } from '../components/Pronunciation';
import { pronounce } from '../lib/pronounce';

export default function Grammar({ lesson }) {
  const s = useStore();
  const l = lesson && lessonById(lesson);
  if (l) return <Lesson key={l.id} lesson={l} />;

  const done = LESSONS.filter((x) => lessonDone(s.grammar?.[x.id])).length;
  return (
    <>
      <h1>Уроки грамматики</h1>
      <p className="sub">Короткие уроки по самым нужным для песен конструкциям. Пройдено {done} из {LESSONS.length}.</p>
      <div className="bar" style={{ maxWidth: 420, marginBottom: 18 }}><i style={{ width: `${(done / LESSONS.length) * 100}%` }} /></div>
      <div className="lesson-grid">
        {LESSONS.map((x, i) => {
          const g = s.grammar?.[x.id];
          const ok = lessonDone(g);
          return (
            <div key={x.id} className={'card lesson-tile' + (ok ? ' done' : '')} onClick={() => go('/grammar/' + x.id)}>
              <div className="lesson-num">{ok ? <Icon name="ok" solo /> : i + 1}</div>
              <div style={{ minWidth: 0 }}>
                <b>{x.title}</b>
                <div className="muted">{x.summary}</div>
                <div className="lesson-meta">
                  <code>{x.pattern}</code>
                  {g && <span className="muted">тест: {g.best}/{g.total}</span>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function Lesson({ lesson }) {
  const s = useStore();
  const idx = LESSONS.indexOf(lesson);
  const next = LESSONS[idx + 1];
  const inSongs = useMemo(() => findInSongs(lesson, s.songs), [lesson, s.songs]);
  const [speakIdx, setSpeakIdx] = useState(null);

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>{lesson.title}</h1>
          <p className="sub">Урок {idx + 1} из {LESSONS.length} · <code>{lesson.pattern}</code></p>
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
    const filled = (q.q.includes('→') ? q.q.split('→')[1] : q.q).replace('___', q.options[q.a]).replace(/\(.*?\)/g, '');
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
              {q.options.map((o, k) => (
                <button key={k} className={'chip' + (a == null ? '' : k === q.a ? ' ok' : k === a ? ' bad' : '')} onClick={() => pick(i, k)} disabled={a != null && k !== a && k !== q.a}>
                  {o}
                </button>
              ))}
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
          <button className="btn sec sm" onClick={() => setAnswers({})}><Icon name="refresh" />Пройти заново</button>
        </div>
      )}
    </div>
  );
}
