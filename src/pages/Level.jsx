// Мой уровень: выбор старта, вступительный тест по уровням 1–4급 и его итог.
import { useEffect, useMemo, useState } from 'react';
import { useStore, setLevel, savePlacement, isLessonDone } from '../lib/storage';
import { LESSONS, lessonById, lessonsOfLevel } from '../data/grammar';
import { LEVELS, levelInfo, levelQuestions, PASS, TEST_TOP } from '../data/levels';
import { TOPICS } from '../data/topicDecks';
import { go } from '../router';
import Icon from '../components/Icon';
import { confetti } from '../lib/confetti';

export default function Level({ param }) {
  const s = useStore();
  const [testing, setTesting] = useState(param === 'test');
  const stop = () => { setTesting(false); if (param) go('/level'); };
  if (testing) return <PlacementTest onDone={stop} onCancel={stop} />;
  return (
    <>
      <h1>Мой уровень</h1>
      <p className="sub">Уровни по шкале TOPIK: от 1급 (с нуля) до 6급 (свободно), сверены со списком грамматики 국립국어원. Ничего не закрывается — уровень только подсказывает, куда идти дальше.</p>
      {s.placement && <PlacementResult s={s} />}
      <StartChoice s={s} onTest={() => setTesting(true)} />
    </>
  );
}

/* ---------- С чего начать ---------- */

const plural = (n, a, b, c) => n + ' ' + (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? b : c);

/** Тест первым, под ним шкала 1–6급 и описание уровня, на который нажали */
export function StartChoice({ s, onTest, compact }) {
  const [n, setN] = useState(s.level || 1);
  useEffect(() => { if (s.level) setN(s.level); }, [s.level]);
  const l = levelInfo(n);
  const mine = s.level === n;
  const choose = () => {
    const first = !s.level;
    setLevel(n);
    if (first) go(n === 1 ? '/alphabet' : '/');
  };
  return (
    <div className={'card' + (compact ? ' start-card' : '')} style={compact ? undefined : { marginTop: 16 }}>
      <h3><Icon name="target2" />{s.level ? 'Сменить уровень' : 'С чего начнём?'}</h3>
      <button className="start-opt main" onClick={onTest}>
        <Icon name="target2" size={40} solo />
        <span className="start-text">
          <b>{s.placement ? 'Проверить уровень заново' : 'Не знаю свой уровень'}</b>
          <span className="muted">Тест на 10–15 минут найдёт уровень и пробелы</span>
        </span>
        <span className="btn sm">{s.placement ? 'Пройти ещё раз' : 'Пройти тест'}</span>
      </button>
      <div className="start-or">Или выберите уровень сами</div>
      <div className="muted">Нажмите на уровень, чтобы увидеть, что в нём. Проще слева, сложнее справа. Уровень ничего не закрывает, сменить его можно в любой момент.</div>
      <div className="lvl-scale">
        {LEVELS.map((x) => (
          <button key={x.n} className={x.n === n ? 'on' : ''} aria-pressed={x.n === n} onClick={() => setN(x.n)}>
            <b className="ko-word">{x.n}급</b><small>{x.name}</small>
            {s.level === x.n && <i className="lvl-me" title="Ваш уровень" />}
          </button>
        ))}
      </div>
      <div className="lvl-about">
        <div>
          <small>Подойдёт, если вы</small>{l.fit}
          <small>Чему научитесь</small>{l.learn}
        </div>
        <div><small>Что есть на сайте</small><LevelContent n={n} /></div>
        <button className="btn" onClick={choose} disabled={mine}>{mine ? 'Ваш уровень' : n === 1 && !s.level ? 'Начать с нуля' : `Выбрать ${n}급`}</button>
      </div>
    </div>
  );
}

/** Сколько уроков, слов и текстов у уровня. Тексты догружаются отдельно, чтобы не утяжелять главную */
function LevelContent({ n }) {
  const [texts, setTexts] = useState(null);
  useEffect(() => {
    let on = true;
    import('../data/texts').then((m) => on && setTexts(m.TEXTS)).catch(() => {});
    return () => { on = false; };
  }, []);
  const lessons = lessonsOfLevel(n).length;
  const words = TOPICS.filter((t) => t.level === n).reduce((a, t) => a + t.words.length, 0);
  if (!lessons && !words) return <span><Icon name="hourglass" />Уроки готовятся</span>;
  return (
    <>
      <span><Icon name="grammar" />{plural(lessons, 'урок', 'урока', 'уроков')} грамматики</span>
      <span><Icon name="cards" />{plural(words, 'слово', 'слова', 'слов')} для карточек</span>
      <span><Icon name="books" />{texts ? plural(texts.filter((t) => t.level === n).length, 'текст', 'текста', 'текстов') : 'тексты'}</span>
    </>
  );
}

/* ---------- Тест ---------- */

function PlacementTest({ onDone, onCancel }) {
  const [lvl, setLvl] = useState(1);
  const [qs, setQs] = useState(() => levelQuestions(1));
  const [i, setI] = useState(0);
  const [pick, setPick] = useState(null); // выбранный ответ текущего вопроса; -1 — «не знаю»
  const [answers, setAnswers] = useState([]); // {q, ok}
  const q = qs[i];
  const asked = answers.length + (pick != null ? 0 : 0);
  const estTotal = Math.max(lvl * qs.length, 25);

  const choose = (k) => {
    if (pick != null) return;
    setPick(k);
    setAnswers((a) => [...a, { q, ok: k === q.a }]);
  };

  const next = () => {
    if (pick == null) return;
    setPick(null);
    if (i + 1 < qs.length) { setI(i + 1); return; }
    // уровень закончился: идём дальше, только если он сдан
    const mine = answers.filter((x) => x.q.level === lvl);
    const pct = mine.filter((x) => x.ok).length / mine.length;
    if (pct >= PASS && lvl < TEST_TOP) {
      setLvl(lvl + 1);
      setQs(levelQuestions(lvl + 1));
      setI(0);
      return;
    }
    finish(answers);
  };

  const finish = (all) => {
    const res = scorePlacement(all);
    savePlacement(res);
    if (res.level >= 2) confetti({ count: 70 });
    onDone();
  };

  // клавиши: 1–4 — ответ, 0 — «не знаю», Enter — дальше
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.closest?.('input, textarea')) return;
      if (/^[1-4]$/.test(e.key)) choose(Number(e.key) - 1);
      else if (e.key === '0') choose(-1);
      else if (e.key === 'Enter') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const ok = pick != null && pick === q.a;
  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>Тест на уровень</h1>
          <p className="sub">Отвечайте честно: «Не знаю» лучше угадывания — так тест точнее найдёт пробелы.</p>
        </div>
        <button className="btn sec sm" onClick={onCancel}>Прервать</button>
      </div>
      <div className="card pt-card">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <span className="muted">Вопрос {asked + (pick == null ? 1 : 0)} из ~{estTotal} · сейчас проверяем <b className="c-blue">{lvl}급</b></span>
          <span className={'pill ' + (q.kind === 'vocab' ? 'pill-pink' : 'pill-blue')}>{q.kind === 'vocab' ? 'Слова' : 'Грамматика'}</span>
        </div>
        <div className="bar" style={{ margin: '8px 0 18px' }}><i style={{ width: `${Math.min(100, (answers.length / estTotal) * 100)}%` }} /></div>
        <div className="muted">{q.kind === 'vocab' ? 'Выберите перевод' : 'Вставьте пропущенное'}</div>
        <div className="pt-q ko-word">{q.q}</div>
        <div className="muted" style={{ marginBottom: 14 }}>{q.kind === 'vocab' ? '' : q.ru}</div>
        <div className="pt-opts">
          {q.options.map((o, k) => (
            <button key={k} className={'pt-opt' + (q.kind === 'grammar' ? ' ko-word' : '') + (pick == null ? '' : k === q.a ? ' ok' : k === pick ? ' bad' : ' off')} onClick={() => choose(k)}>
              <kbd>{k + 1}</kbd>{o}
            </button>
          ))}
        </div>
        <div className="row" style={{ marginTop: 12, justifyContent: 'space-between', minHeight: 34 }}>
          {pick == null
            ? <button className="btn sec sm" onClick={() => choose(-1)}><kbd>0</kbd> Не знаю</button>
            : <span className={ok ? 'ok-msg' : 'bad'} style={{ fontSize: 13.5 }}><Icon name={ok ? 'ok' : 'error'} />{ok ? 'Верно' : `Верно: ${q.options[q.a]}`}{q.why ? ` — ${q.why}` : ''}</span>}
          {pick != null && <button className="btn sm" onClick={next} autoFocus>Дальше <kbd>Enter</kbd></button>}
        </div>
      </div>
    </>
  );
}

/** Итог теста: уровень = первый несданный уровень; знакомые уроки засчитываются */
function scorePlacement(all) {
  const perLevel = {};
  for (const { q, ok } of all) {
    const p = (perLevel[q.level] ??= { ok: 0, n: 0, vOk: 0, vN: 0 });
    p.n++; if (ok) p.ok++;
    if (q.kind === 'vocab') { p.vN++; if (ok) p.vOk++; }
  }
  const tested = Object.keys(perLevel).map(Number).sort((a, b) => a - b);
  const failed = tested.find((n) => perLevel[n].ok / perLevel[n].n < PASS);
  const level = failed ?? Math.min(6, TEST_TOP + 1);

  const wrongLessons = new Set(all.filter((x) => !x.ok && x.q.lesson).map((x) => x.q.lesson));
  const rightLessons = new Set(all.filter((x) => x.ok && x.q.lesson).map((x) => x.q.lesson));
  const known = LESSONS.filter((l) => (l.level < level ? !wrongLessons.has(l.id) : l.level === level && rightLessons.has(l.id) && !wrongLessons.has(l.id))).map((l) => l.id);
  const weak = LESSONS.filter((l) => l.level < level && wrongLessons.has(l.id)).map((l) => l.id);
  const weakTopics = all.filter((x) => !x.ok && x.q.kind === 'grammar' && !x.q.lesson && x.q.level < level).map((x) => x.q.topic);
  return { level, perLevel, known, weak, weakTopics, asked: all.length, right: all.filter((x) => x.ok).length };
}

/* ---------- Итог ---------- */

const LEVEL_LINE = {
  1: 'Начнём с основ: связки, частицы и простые времена',
  2: 'Базу вы знаете, дальше переходим к связным предложениям',
  3: 'Хорошая база: дальше живая речь и обороты из песен',
  4: 'Уверенный средний уровень: дальше нюансы и оттенки',
  5: 'Продвинутый уровень: тест выше 4급 пока не проверяет',
  6: 'Свободный уровень',
};

export function PlacementResult({ s }) {
  const p = s.placement;
  const lvl = s.level || p.level;
  const tone = (pct) => (pct >= PASS ? 'var(--ok)' : pct >= 0.4 ? 'var(--warn)' : 'var(--bad)');
  const nextLessons = useMemo(() => lessonsOfLevel(lvl).filter((l) => !isLessonDone(s, l.id)).slice(0, 3), [s, lvl]);
  const knownHere = lessonsOfLevel(lvl).filter((l) => p.known.includes(l.id));
  const lowerKnown = LESSONS.filter((l) => l.level < lvl && p.known.includes(l.id)).length;
  const vocab = Object.values(p.perLevel).reduce((a, x) => ({ ok: a.ok + x.vOk, n: a.n + x.vN }), { ok: 0, n: 0 });

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <div className="row" style={{ gap: 16, flexWrap: 'nowrap', alignItems: 'center' }}>
        <div className="lvl-badge big"><b className="ko-word">{lvl}급</b><small>ваш уровень</small></div>
        <div>
          <b style={{ fontSize: 17 }}>{LEVEL_LINE[lvl]}</b>
          <div className="muted">Тест {new Date(p.at).toLocaleDateString('ru-RU')}: {p.asked} ответов, верно {p.right}{p.level !== lvl ? ` · по тесту ${p.level}급, уровень выбран вручную` : ''}</div>
        </div>
      </div>
      <div className="lvl-bars">
        {[1, 2, 3, 4].map((n) => {
          const x = p.perLevel[n];
          const pct = x ? x.ok / x.n : 0;
          return (
            <div key={n} className="lvl-bar-row">
              <span className="ko-word">{n}급</span>
              <div className="bar"><i style={{ width: `${pct * 100}%`, background: x ? tone(pct) : 'transparent' }} /></div>
              <span className="muted">{x ? `${Math.round(pct * 100)}%` : 'не дошли'}</span>
            </div>
          );
        })}
      </div>
      <div className="grid g2" style={{ gap: 12 }}>
        <div className="note-box warn-box">
          <b>Повторить с уровней ниже</b>
          {p.weak.length || p.weakTopics.length ? (
            <div className="lvl-links">
              {p.weak.map((id) => <button key={id} className="chip" onClick={() => go('/grammar/' + id)}>{lessonById(id)?.title}</button>)}
              {p.weakTopics.map((t) => <span key={t} className="chip ko-word">{t}</span>)}
            </div>
          ) : <div className="muted">Пробелов не нашлось.</div>}
          {lowerKnown > 0 && <div className="muted">Остальные уроки ниже {lvl}급 ({lowerKnown}) отмечены пройденными.</div>}
        </div>
        <div className="note-box info-box">
          <b>Начать в {lvl}급 с</b>
          {nextLessons.length ? (
            <div className="lvl-links">
              {nextLessons.map((l) => <button key={l.id} className="chip" onClick={() => go('/grammar/' + l.id)}>{l.title}</button>)}
            </div>
          ) : <div className="muted">Уроки {lvl}급 готовятся: {(levelInfo(lvl).soon || []).slice(0, 4).join(', ')}.</div>}
          {knownHere.length > 0 && <div className="muted">Уже знаете: {knownHere.map((l) => l.pattern).join(', ')}.</div>}
        </div>
      </div>
      {vocab.n > 0 && <div className="muted" style={{ marginTop: 10 }}>Слова: узнали {vocab.ok} из {vocab.n}. Наборы слов вашего уровня — в разделе «Карточки».</div>}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" onClick={() => go('/grammar')}>К урокам {lvl}급 →</button>
        <button className="btn sec" onClick={() => go('/cards')}>Слова по темам</button>
      </div>
    </div>
  );
}
