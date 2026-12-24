// Карточка «Итоги недели»: на главной — пока её не закроют, в статистике — всегда.
import { LESSONS } from '../data/grammar';
import { useStore, hideWeek } from '../lib/storage';
import { weekSummary } from '../lib/week';
import Icon from './Icon';
import { go } from '../router';

const WD = ['пн', 'вт', 'ср', 'чт', 'пт', 'сб', 'вс'];
const range = (a, b) => {
  const f = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long' });
  return a.getMonth() === b.getMonth() ? `${a.getDate()}–${f.format(b)}` : `${f.format(a)} – ${f.format(b)}`;
};

export default function WeekCard({ home = false }) {
  const s = useStore();
  const lvl = s.level || 1;
  const w = weekSummary(s, [...LESSONS.filter((l) => l.level >= lvl), ...LESSONS]);
  if (home && (!w.total || s.weekSeen === w.key)) return null;
  const max = Math.max(...w.points, 1);
  return (
    <div className="card week-card" style={{ marginTop: 16 }}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}><Icon name="calendar" />Итоги недели <span className="muted">{range(w.days[0], w.days[6])}</span></h3>
        {home && <button className="btn sec sm" onClick={() => hideWeek(w.key)}><Icon name="close" />Закрыть</button>}
      </div>
      {!w.total ? <div className="muted" style={{ marginTop: 8 }}>На прошлой неделе занятий не было. Итог появится после первой недели с занятиями.</div> : (
        <div className="week-grid">
          <div>
            <div className="week-nums">
              <div><b>{w.total}</b><span>очков{w.had && w.diff !== 0 ? `, на ${Math.abs(w.diff)} ${w.diff > 0 ? 'больше' : 'меньше'}, чем до этого` : ''}</span></div>
              <div><b>{w.active}/7</b><span>дней с занятиями</span></div>
              <div><b>{w.newWords}</b><span>слов добавлено</span></div>
              <div><b>{w.lines}</b><span>проверок в диктанте</span></div>
            </div>
            <div className="week-days">
              {w.points.map((p, i) => <div key={i}><small>{p}</small><i style={{ height: `${(p / max) * 70}px` }} /><small className="muted">{WD[i]}</small></div>)}
            </div>
          </div>
          <div>
            <b>С чего начать новую неделю</b>
            {w.todo.map((t) => <button key={t.to} className="week-todo" onClick={() => go(t.to)}><Icon name={t.icon} /><span>{t.text}{t.ko && <>: <b className="ko-word">{t.ko}</b></>}</span><span className="path-act">→</span></button>)}
          </div>
        </div>
      )}
    </div>
  );
}
