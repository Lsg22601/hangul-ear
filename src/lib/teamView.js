// «Неделя вместе»: расчёты без обращения к серверу.
export const cleanName = (x) => (x || '').replace(/\s+/g, ' ').trim().slice(0, 24).trim();

/** Очки за другую неделю не считаются. Участники по очкам, сумма и общая цель */
export function teamView(rows, me, week) {
  const list = rows.map((r) => ({ name: r.name, me: r.user_id === me, goal: r.goal, points: r.week === week ? r.points : 0 }))
    .sort((a, b) => b.points - a.points || a.name.localeCompare(b.name, 'ru'));
  return { list, joined: list.some((x) => x.me), total: list.reduce((a, x) => a + x.points, 0), goal: list.reduce((a, x) => a + x.goal, 0) };
}

/** Понятная причина ошибки: setup — таблицу ещё не создали, net — нет связи */
export function teamError(e) {
  if (['42P01', 'PGRST205'].includes(e?.code)) return 'setup';
  if (/fetch|network/i.test(e?.message || '') || (typeof navigator !== 'undefined' && navigator.onLine === false)) return 'net';
  return 'other';
}
