// «Тренировка дня»: готовый маршрут на 10–15 минут из того, что пора сделать именно сегодня.
import { useEffect, useMemo, useRef, useState } from 'react';
import { fillBlank } from '../lib/hangul';
import { useStore, ensureToday, markTodayStep, todayLog, newLeftToday, isLessonDone, logActivity, songStats, fmtDay, textDictDone } from '../lib/storage';
import { TEXTS, textsOfLevel } from '../data/texts';
import { queueCounts } from '../lib/srs';
import { LESSONS, lessonById } from '../data/grammar';
import { SoundDrill, ConjDrill } from './Drills';
import { tripProgress, TRIP_KEY, DICT_LINES } from '../components/TodayBar';
import { speak } from '../lib/tts';
import { confetti } from '../lib/confetti';
import Icon from '../components/Icon';
import { go } from '../router';

const DAY = 864e5;
const CARDS_MAX = 20;

/** Урок на сегодня: давно пройденный (пора повторить) или следующий новый */
function pickLesson(s) {
  const now = Date.now();
  const old = LESSONS
    .map((l) => ({ l, g: s.grammar?.[l.id] }))
    .filter((x) => x.g?.at && isLessonDone(s, x.l.id) && now - x.g.at > 3 * DAY)
    .sort((a, b) => a.g.at - b.g.at)[0];
  if (old) return { id: old.l.id, review: true };
  const lvl = s.level || 1;
  const weak = (s.placement?.weak || []).map(lessonById).filter(Boolean);
  const next = [...weak, ...LESSONS.filter((l) => l.level >= lvl), ...LESSONS].find((l) => !isLessonDone(s, l.id));
  return next ? { id: next.id, review: false } : null;
}

/** Без непройденных песен диктант берётся из текстов вашего уровня */
function pickText(s) {
  const open = (list) => list.find((x) => textDictDone(s.texts?.[x.id], x) < x.lines.length);
  return open(textsOfLevel(s.level || 1)) || open(TEXTS) || null;
}

function makePlan(d) {
  const due = queueCounts(d.cards || [], newLeftToday(d)).due;
  const song = d.songs.find((x) => { const st = songStats(x); return st.done < st.total; });
  return {
    base: { card: todayLog(d, 'card') },
    lines: 0,
    cardsTarget: Math.min(due, CARDS_MAX),
    songId: song?.id || null,
    lesson: pickLesson(d),
    done: {},
  };
}

export default function Today() {
  const s = useStore();
  const fresh = s.today?.day === fmtDay(new Date());
  // план создаётся один раз в день; дальше только отмечаются шаги
  useEffect(() => { if (!fresh) ensureToday(makePlan); }, [fresh]);
  useEffect(() => { sessionStorage.removeItem(TRIP_KEY); }, []);
  return fresh ? <Plan s={s} t={s.today} /> : null;
}

function Plan({ s, t }) {
  const [open, setOpen] = useState(null);
  const celebrated = useRef(false);

  const song = s.songs.find((x) => x.id === t.songId);
  const dText = !song ? pickText(s) : null;
  const lesson = t.lesson && lessonById(t.lesson.id);
  const cardsP = tripProgress(s, 'cards');
  const dictP = tripProgress(s, 'dictation');
  const conjForms = (s.level || 1) <= 1 ? ['present', 'past', 'formal', 'want', 'please'] : null;

  const steps = [
    {
      id: 'cards', icon: 'cards', title: 'Карточки',
      sub: t.cardsTarget ? `${Math.min(cardsP.got, t.cardsTarget)} из ${t.cardsTarget} ответов` : 'повторять нечего',
      done: !t.cardsTarget || cardsP.got >= t.cardsTarget, skip: !t.cardsTarget, min: Math.max(2, Math.round(t.cardsTarget / 4)),
    },
    { id: 'sounds', icon: 'headphones', title: 'Похожие звуки на слух', sub: '8 вопросов', done: !!t.done?.sounds, min: 2 },
    {
      id: 'dictation', icon: song ? 'music' : 'books', title: song ? `Диктант «${song.title}»` : dText ? `Диктант по тексту «${dText.title}»` : 'Диктант',
      sub: song || dText ? `${Math.min(dictP.got, DICT_LINES)} из ${DICT_LINES} строк` : 'все песни и тексты пройдены',
      done: !(song || dText) || dictP.got >= DICT_LINES, skip: !(song || dText), min: 4,
    },
    {
      id: 'grammar', icon: 'grammar', title: lesson ? `${t.lesson.review ? 'Повторить' : 'Новый урок'}: ${lesson.title}` : 'Грамматика',
      sub: lesson ? (t.lesson.review ? '3 вопроса из теста урока' : 'прочитать урок и ответить на 3 вопроса') : 'все уроки пройдены',
      done: !lesson || !!t.done?.grammar, skip: !lesson, min: t.lesson?.review ? 1 : 6,
    },
    { id: 'conj', icon: 'pen', title: 'Спряжение', sub: '6 форм хангылем', done: !!t.done?.conj, min: 3 },
  ];
  const left = steps.filter((x) => !x.done);
  const cur = open || left[0]?.id;
  const allDone = left.length === 0;
  const minutes = left.reduce((a, x) => a + x.min, 0);
  const real = steps.filter((x) => !x.skip);
  const doneReal = real.filter((x) => x.done).length;

  // салют, только если план закончили на глазах (а не открыли уже выполненным)
  useEffect(() => {
    if (allDone && !t.done?.all) markTodayStep('all');
    if (celebrated.current === false) { celebrated.current = allDone ? 'was' : 'open'; return; }
    if (allDone && celebrated.current === 'open') { celebrated.current = 'was'; confetti({ count: 90 }); }
  }, [allDone]);

  const leave = (step, path) => { sessionStorage.setItem(TRIP_KEY, step); go(path); };
  const finish = (id) => { markTodayStep(id); setOpen(null); };

  return (
    <>
      <h1>Тренировка дня</h1>
      <p className="sub">Пять коротких шагов из того, что пора сделать сегодня. План собирается заново каждый день.</p>

      <div className="card today-head">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <b>{allDone ? 'Всё сделано!' : `Сделано шагов: ${doneReal} из ${real.length}`}</b>
          <span className="muted">{allDone ? 'приходите завтра за новым планом' : `осталось ~${minutes} мин`}</span>
        </div>
        <div className="bar" style={{ marginTop: 8 }}><i style={{ width: `${(doneReal / Math.max(1, real.length)) * 100}%` }} /></div>
      </div>

      {allDone && (
        <div className="note ok" style={{ marginTop: 16 }}>
          <Icon name="party" />Тренировка дня выполнена. Можно продолжить в любом разделе: <a href="#/cards">карточки</a>, <a href="#/drills">тренажёры</a>, <a href="#/songs">песни</a>.
        </div>
      )}

      <div className="today-steps">
        {steps.map((st, i) => {
          const active = st.id === cur && !st.done;
          return (
            <div key={st.id} className={'card today-step' + (st.done ? ' done' : '') + (active ? ' active' : '') + (st.skip ? ' skip' : '')}>
              <div className="ts-head" onClick={() => !st.done && setOpen(st.id)}>
                <span className="ts-num">{st.done ? <Icon name="check" solo /> : i + 1}</span>
                <Icon name={st.icon} />
                <div className="ts-text"><b>{st.title}</b><small className="muted">{st.sub}</small></div>
                {!st.done && !active && <span className="muted">~{st.min} мин</span>}
              </div>
              {active && (
                <div className="ts-body">
                  {st.id === 'cards' && (
                    <div className="row">
                      <button className="btn" onClick={() => leave('cards', '/cards/review')}><Icon name="play" />Повторить карточки</button>
                      <span className="muted">После {t.cardsTarget} ответов вернитесь сюда кнопкой «Закончить» или с плашки сверху.</span>
                    </div>
                  )}
                  {st.id === 'sounds' && <SoundDrill embedded count={8} onDone={() => finish('sounds')} />}
                  {st.id === 'dictation' && (
                    <div className="row">
                      <button className="btn" onClick={() => leave('dictation', song ? '/dictation/' + encodeURIComponent(song.id) : '/texts/' + dText.id + '/dict')}><Icon name="headphones" />К диктанту</button>
                      <span className="muted">Запишите {DICT_LINES} строки, затем вернитесь с плашки сверху.</span>
                    </div>
                  )}
                  {st.id === 'grammar' && <MiniQuiz lesson={lesson} review={t.lesson.review} onDone={() => finish('grammar')} />}
                  {st.id === 'conj' && <ConjDrill embedded count={6} forms={conjForms} onDone={() => finish('conj')} />}                </div>
              )}
            </div>
          );
        })}
      </div>
    </>
  );
}

/** 3 вопроса из теста урока; для нового урока — сначала ссылка на сам урок */
function MiniQuiz({ lesson, review, onDone }) {
  const qs = useMemo(() => [...lesson.quiz].sort(() => Math.random() - 0.5).slice(0, 3)
    .map((q) => ({ ...q, order: q.options.map((_, k) => k).sort(() => Math.random() - 0.5) })), [lesson.id]);
  const [ans, setAns] = useState({});
  const answered = Object.keys(ans).length;
  const score = qs.filter((q, i) => ans[i] === q.a).length;
  const pick = (i, k) => {
    if (ans[i] != null) return;
    setAns((p) => ({ ...p, [i]: k }));
    logActivity('grammar');
    const q = qs[i];
    speak(fillBlank(q.q.includes('→') ? q.q.split('→')[1] : q.q, q.options[q.a]).replace(/\(.*?\)/g, '').trim());
  };
  return (
    <>
      <div className="row" style={{ marginBottom: 6 }}>
        <span className="muted"><span className="ko-word">{lesson.pattern}</span> — {lesson.summary}</span>
        <button className="btn sec sm" onClick={() => { sessionStorage.removeItem(TRIP_KEY); go('/grammar/' + lesson.id); }}>
          <Icon name="grammar" />{review ? 'Перечитать урок' : 'Открыть урок'}
        </button>
      </div>
      {qs.map((q, i) => {
        const a = ans[i];
        return (
          <div key={i} className="gq">
            <div className="gq-q"><span className="ko-word">{q.q}</span> <span className="muted">— {q.ru}</span></div>
            <div className="row" style={{ gap: 6 }}>
              {q.order.map((k) => (
                <button key={k} className={'chip' + (a == null ? '' : k === q.a ? ' ok' : k === a ? ' bad' : '')} onClick={() => pick(i, k)} disabled={a != null && k !== a && k !== q.a}>{q.options[k]}</button>
              ))}
              {a != null && <span className={a === q.a ? 'ok-msg' : 'bad'} style={{ fontSize: 13 }}><Icon name={a === q.a ? 'ok' : 'error'} />{q.why}</span>}
            </div>
          </div>
        );
      })}
      {answered === qs.length && (
        <div className="row" style={{ marginTop: 10 }}>
          <span className={score === qs.length ? 'ok-msg' : 'warn'}>Верно {score} из {qs.length}{score < qs.length ? ' — загляните в урок ещё раз' : ''}</span>
          <button className="btn" onClick={onDone}>Дальше →</button>
        </div>
      )}
    </>
  );
}
