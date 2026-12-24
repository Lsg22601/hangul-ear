// Статистика: цель дня, календарь занятий за год, рост словаря, трудные слова и итоги.
import { useEffect, useMemo, useRef } from 'react';
import { useStore, fmtDay, dayPoints, dailyGoal, setGoal, streak, POINTS, LOG_LABELS, lettersLearned, songStats, lessonDone } from '../lib/storage';
import { MATURE_DAYS } from '../lib/srs';
import { LESSONS } from '../data/grammar';
import { speak } from '../lib/tts';
import Icon from '../components/Icon';
import WeekCard from '../components/WeekCard';

const MONTHS = ['янв', 'фев', 'мар', 'апр', 'май', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const DAY = 864e5;

export function GoalRing({ value, goal, size = 92 }) {
  const r = size / 2 - 7, c = 2 * Math.PI * r;
  const p = Math.min(1, value / goal);
  return (
    <svg width={size} height={size} className="goal-ring" viewBox={`0 0 ${size} ${size}`}>
      <circle cx={size / 2} cy={size / 2} r={r} className="gr-bg" />
      <circle cx={size / 2} cy={size / 2} r={r} className={'gr-fg' + (p >= 1 ? ' full' : '')}
        strokeDasharray={c} strokeDashoffset={c * (1 - p)} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="47%" textAnchor="middle" className="gr-num">{value}</text>
      <text x="50%" y="66%" textAnchor="middle" className="gr-sub">из {goal}</text>
    </svg>
  );
}

function bestStreak(days) {
  const set = [...new Set(days)].sort();
  let best = 0, cur = 0, prev = null;
  for (const k of set) {
    const t = new Date(k + 'T00:00:00').getTime();
    cur = prev != null && Math.round((t - prev) / DAY) === 1 ? cur + 1 : 1;
    best = Math.max(best, cur);
    prev = t;
  }
  return best;
}

export default function Stats() {
  const s = useStore();
  const goal = dailyGoal(s);
  const todayKey = fmtDay(new Date());
  const today = dayPoints(s, todayKey);
  const todayLog = s.log?.[todayKey] || {};
  const cards = s.cards || [];

  // календарь: 53 недели, столбец — неделя (пн..вс)
  const cal = useMemo(() => {
    const end = new Date(); end.setHours(0, 0, 0, 0);
    const start = new Date(end); start.setDate(start.getDate() - 7 * 52 - ((end.getDay() + 6) % 7));
    const weeks = [];
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const wi = Math.floor((d - start) / DAY / 7);
      (weeks[wi] ??= []).push({ key: fmtDay(d), month: d.getMonth(), date: d.getDate() });
    }
    return weeks;
  }, [todayKey]);
  const level = (pts) => (pts <= 0 ? 0 : pts < goal * 0.34 ? 1 : pts < goal * 0.67 ? 2 : pts < goal ? 3 : 4);
  const yearDays = cal.flat().filter((d) => dayPoints(s, d.key) > 0).length;
  // календарь сразу показывает последние недели
  const heatRef = useRef(null);
  useEffect(() => { if (heatRef.current) heatRef.current.scrollLeft = heatRef.current.scrollWidth; }, []);

  // словарь: сколько слов было в карточках на каждый из последних 60 дней
  const growth = useMemo(() => {
    const pts = [];
    for (let i = 59; i >= 0; i--) {
      const d = new Date(); d.setHours(23, 59, 59, 999); d.setDate(d.getDate() - i);
      pts.push({ key: fmtDay(d), n: cards.filter((c) => c.created <= d.getTime()).length });
    }
    return pts;
  }, [cards]);
  const gMax = Math.max(10, ...growth.map((p) => p.n));
  const W = 560, H = 140;
  const path = growth.map((p, i) => `${i ? 'L' : 'M'}${(i / (growth.length - 1)) * W},${H - (p.n / gMax) * (H - 10)}`).join(' ');

  const status = {
    new: cards.filter((c) => c.srs.state === 'new').length,
    learning: cards.filter((c) => c.srs.state === 'learning' || c.srs.state === 'relearning').length,
    young: cards.filter((c) => c.srs.state === 'review' && c.srs.interval < MATURE_DAYS).length,
    mature: cards.filter((c) => c.srs.state === 'review' && c.srs.interval >= MATURE_DAYS).length,
  };
  const hard = cards
    .filter((c) => (c.fails || 0) + c.srs.lapses > 0 || c.srs.ease < 2.3)
    .sort((a, b) => ((b.fails || 0) + b.srs.lapses * 2) - ((a.fails || 0) + a.srs.lapses * 2) || a.srs.ease - b.srs.ease)
    .slice(0, 12);

  // итоги за всё время по журналу
  const totals = {};
  for (const day of Object.values(s.log || {})) for (const [k, v] of Object.entries(day)) totals[k] = (totals[k] || 0) + v;
  const lines = s.songs.reduce((a, song) => a + songStats(song).done, 0);
  const lessons = LESSONS.filter((l) => lessonDone(s.grammar?.[l.id])).length;

  // последние 8 недель — очки
  const weeks8 = cal.slice(-8).map((w) => ({ label: `${w[0].date} ${MONTHS[w[0].month]}`, pts: w.reduce((a, d) => a + dayPoints(s, d.key), 0) }));
  const wMax = Math.max(goal * 7 * 0.5, ...weeks8.map((w) => w.pts));

  return (
    <>
      <h1>Статистика</h1>
      <p className="sub">Очки за занятия: {Object.entries(POINTS).map(([k, v]) => `${LOG_LABELS[k]} — ${v}`).join(', ')} (за ответ).</p>

      <div className="grid stats-top">
        <div className="card goal-card">
          <GoalRing value={today} goal={goal} />
          <div>
            <h3 style={{ marginBottom: 4 }}>Цель на сегодня</h3>
            <div className="muted">{today >= goal ? 'Цель выполнена — отлично!' : `Осталось ${goal - today} очков`}</div>
            <div className="row" style={{ gap: 6, marginTop: 8 }}>
              {[15, 30, 50, 80].map((n) => (
                <button key={n} className={'chip' + (goal === n ? ' on' : '')} onClick={() => setGoal(n)}>{n}</button>
              ))}
            </div>
            <div className="muted" style={{ marginTop: 8 }}>
              {Object.keys(todayLog).length
                ? Object.entries(todayLog).map(([k, v]) => `${LOG_LABELS[k] || k}: ${v}`).join(' · ')
                : 'Сегодня занятий ещё не было'}
            </div>
          </div>
        </div>
        <div className="card">
          <div className="muted">Дней подряд</div>
          <div className="big"><Icon name="flame" />{streak(s)}</div>
          <div className="muted">рекорд: {bestStreak(s.days)} · за год: {yearDays} дн.</div>
        </div>
        <div className="card">
          <div className="muted">Всего</div>
          <div className="stat-list">
            <span>слов <b>{cards.length}</b></span>
            <span>выучено <b>{status.mature}</b></span>
            <span>строк <b>{lines}</b></span>
            <span>уроков <b>{lessons}/{LESSONS.length}</b></span>
            <span>букв <b>{lettersLearned(s)}/24</b></span>
            <span>произнесено <b>{totals.speech || 0}</b></span>
          </div>
        </div>
      </div>

      <WeekCard />

      <div className="card" style={{ marginTop: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0 }}><Icon name="calendar" />Год занятий</h3>
          <span className="heat-legend muted">меньше <i className="l0" /><i className="l1" /><i className="l2" /><i className="l3" /><i className="l4" /> цель</span>
        </div>
        <div className="heat-wrap" ref={heatRef}>
          <div className="heat">
            {cal.map((w, wi) => (
              <div key={wi} className="heat-col">
                <span className="heat-m">{w[0].date <= 7 ? MONTHS[w[0].month] : ''}</span>
                {w.map((d) => {
                  const p = dayPoints(s, d.key);
                  return <i key={d.key} className={'l' + level(p) + (d.key === todayKey ? ' today' : '')} title={`${d.key}: ${p} очк.`} />;
                })}
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid g2" style={{ marginTop: 16 }}>
        <div className="card">
          <h3><Icon name="stats" />Словарь за 60 дней</h3>
          <svg viewBox={`0 0 ${W} ${H + 18}`} className="growth">
            {[0.5, 1].map((f) => <line key={f} x1="0" x2={W} y1={H - f * (H - 10)} y2={H - f * (H - 10)} className="grid-l" />)}
            <path d={`${path} L${W},${H} L0,${H} Z`} className="growth-area" />
            <path d={path} className="growth-line" />
            <text x="0" y={H + 15} className="ax">{growth[0].key.slice(5)}</text>
            <text x={W} y={H + 15} textAnchor="end" className="ax">сегодня · {growth[growth.length - 1].n} сл.</text>
          </svg>
          <div className="status-bar">
            {[['new', 'новые'], ['learning', 'изучаются'], ['young', 'повторяются'], ['mature', 'выучены']].map(([k, label]) => (
              status[k] > 0 && <i key={k} className={'sb-' + k} style={{ flex: status[k] }} title={`${label}: ${status[k]}`} />
            ))}
          </div>
          <div className="muted status-legend">
            <span><i className="sb-new" />новые {status.new}</span>
            <span><i className="sb-learning" />изучаются {status.learning}</span>
            <span><i className="sb-young" />повторяются {status.young}</span>
            <span><i className="sb-mature" />выучены {status.mature}</span>
          </div>
        </div>

        <div className="card">
          <h3><Icon name="flame" />Очки по неделям</h3>
          <div className="weeks">
            {weeks8.map((w, i) => (
              <div key={i} className="week">
                <div className="week-bar"><i style={{ height: `${Math.max(2, (w.pts / wMax) * 100)}%` }} /></div>
                <b>{w.pts}</b>
                <small className="muted">{w.label}</small>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <h3><Icon name="error" />Трудные слова</h3>
        {hard.length ? (
          <div className="hard-list">
            {hard.map((c) => (
              <div key={c.id} className="hard-word" onClick={() => speak(c.ko)} title="Послушать">
                <b className="ko-word">{c.ko}</b>
                <span className="muted">{c.ru || c.en}</span>
                <small className="bad">ошибок: {(c.fails || 0) || c.srs.lapses}</small>
              </div>
            ))}
          </div>
        ) : <div className="muted">Пока трудных слов нет. Они появятся, когда вы будете нажимать «Забыл» в карточках.</div>}
      </div>
    </>
  );
}
