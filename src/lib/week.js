// Итоги недели: что сделано за прошлую неделю (понедельник — воскресенье) и с чего начать новую.
import { fmtDay, dayPoints, cardKey, songStats, isLessonDone } from './storage';

/** Понедельник недели, в которую попадает день; back — на сколько недель раньше */
export function monday(date = new Date(), back = 0) {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) - back * 7);
  return d;
}
export function weekDays(date, back = 0) {
  const m = monday(date, back);
  return Array.from({ length: 7 }, (_, i) => new Date(m.getFullYear(), m.getMonth(), m.getDate() + i));
}
export const weekPoints = (s, date = new Date(), back = 0) => weekDays(date, back).reduce((a, d) => a + dayPoints(s, fmtDay(d)), 0);

/** Итог прошлой недели; lessons — уроки по порядку, чтобы предложить следующий */
export function weekSummary(s, lessons = [], now = new Date()) {
  const days = weekDays(now, 1);
  const from = days[0].getTime(), to = monday(now).getTime();
  const inside = (t) => t >= from && t < to;
  const sum = (kind) => days.reduce((a, d) => a + (s.log?.[fmtDay(d)]?.[kind] || 0), 0);
  const points = days.map((d) => dayPoints(s, fmtDay(d)));
  const total = points.reduce((a, b) => a + b, 0);

  // трудные слова: ошибки диктанта за неделю, затем карточки, которые чаще забываются
  const dict = Object.entries(s.mistakes || {}).filter(([, m]) => inside(m.last)).sort((a, b) => b[1].n - a[1].n).map(([ko, m]) => ({ ko, n: m.n }));
  const cards = (s.cards || []).filter((c) => (c.fails || 0) >= 2).sort((a, b) => b.fails - a.fails).map((c) => ({ ko: cardKey(c.ko), n: c.fails }));
  const hard = [...dict, ...cards].filter((x, i, all) => all.findIndex((y) => y.ko === x.ko) === i).slice(0, 3);

  const songs = (s.songs || []).map((song) => ({ song, ...songStats(song) })).filter((x) => x.done > 0 && x.done < x.total).sort((a, b) => (a.total - a.done) - (b.total - b.done));
  const lesson = lessons.find((l) => !isLessonDone(s, l.id));
  const todo = [];
  if (hard.length) todo.push({ icon: 'cards', text: 'Повторить трудные слова', ko: hard.map((x) => x.ko).join(', '), to: '/cards' });
  if (songs[0]) todo.push({ icon: 'headphones', text: `Закончить диктант «${songs[0].song.title}», осталось строк: ${songs[0].total - songs[0].done}`, to: '/dictation/' + encodeURIComponent(songs[0].song.id) });
  if (lesson) todo.push({ icon: 'grammar', text: `Пройти урок «${lesson.title}»`, to: '/grammar/' + lesson.id });
  if (!todo.length) todo.push({ icon: 'flame', text: 'Начать с тренировки дня', to: '/today' });

  return {
    key: fmtDay(monday(now)), days, points, total, diff: total - weekPoints(s, now, 2), had: weekPoints(s, now, 2) > 0,
    active: points.filter((p) => p > 0).length,
    newWords: (s.cards || []).filter((c) => inside(c.created)).length,
    lines: sum('line'), reviews: sum('card'), hard, todo,
  };
}
