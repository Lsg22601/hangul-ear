// «Неделя вместе»: общая цель участников. Таблица team в Supabase (supabase/setup-team.sql).
// Человек виден другим, только пока сам участвует: имя, очки за неделю и цель, без почты.
import { useEffect } from 'react';
import { supabase, currentUser } from './cloud';
import { fmtDay, dailyGoal, setTeam, useStore } from './storage';
import { monday, weekPoints } from './week';
import { cleanName, teamView } from './teamView';
export { cleanName, teamError } from './teamView';

/** Цель на неделю: пять дней с выполненной дневной целью */
export const weekGoal = (s) => dailyGoal(s) * 5;
const row = (s) => ({ week: fmtDay(monday()), points: Math.min(100000, weekPoints(s)), goal: weekGoal(s), updated_at: new Date().toISOString() });

const run = async (q) => { const { data, error } = await q; if (error) throw error; return data; };
const table = () => supabase.from('team');
const myId = () => currentUser()?.id;

export async function loadTeam() {
  return teamView(await run(table().select('user_id, name, week, points, goal')), myId(), fmtDay(monday()));
}
export async function joinTeam(s, name) {
  const n = cleanName(name);
  await run(table().upsert({ user_id: myId(), name: n, ...row(s) }));
  setTeam({ name: n });
}
export async function leaveTeam() {
  await run(table().delete().eq('user_id', myId()));
  setTeam(null);
}

/** Пока человек участвует, его очки за неделю обновляются сами (через 4 с после последнего изменения) */
export function useTeamSync() {
  const s = useStore();
  const r = s.team ? row(s) : null;
  const key = r && `${r.week}/${r.points}/${r.goal}`;
  useEffect(() => {
    if (!key || !supabase || !myId()) return;
    const send = () => run(table().update(row(s)).eq('user_id', myId())).catch((e) => console.warn('Неделя вместе: очки не отправлены', e?.message));
    const t = setTimeout(send, 4000);
    window.addEventListener('online', send);
    return () => { clearTimeout(t); window.removeEventListener('online', send); };
  }, [key]);
}
