// Неделя вместе: общая цель тех, кто согласился участвовать.
import { useEffect, useState } from 'react';
import { useStore } from '../lib/storage';
import { loadTeam, joinTeam, leaveTeam, teamError, cleanName, weekGoal } from '../lib/team';
import { weekPoints } from '../lib/week';
import { ask } from '../components/Dialog';
import Icon from '../components/Icon';

const ERR = {
  net: 'Нет связи с сервером. Проверьте интернет и попробуйте ещё раз.',
  other: 'Сервер не ответил как надо. Попробуйте ещё раз чуть позже.',
};

export default function Team() {
  const s = useStore();
  const [t, setT] = useState(null);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [name, setName] = useState(s.team?.name || '');
  const [edit, setEdit] = useState(false);

  const act = async (f) => {
    setBusy(true);
    setErr(null);
    try { await f(); setT(await loadTeam()); setEdit(false); } catch (e) { console.error('Неделя вместе', e); setErr(teamError(e)); } finally { setBusy(false); }
  };
  useEffect(() => { act(async () => {}); }, []);

  const join = (e) => { e.preventDefault(); if (cleanName(name)) act(() => joinTeam(s, name)); };
  const leave = async () => {
    if (await ask({ title: 'Выйти из «Недели вместе»?', text: ['Ваше имя и очки сразу пропадут у других участников. Ваш собственный прогресс останется.', 'Вернуться можно в любой момент.'], ok: 'Выйти', danger: true })) act(leaveTeam);
  };
  const form = (
    <form className="row" onSubmit={join} style={{ marginTop: 12 }}>
      <input type="text" value={name} maxLength={24} onChange={(e) => setName(e.target.value)} placeholder="имя, которое увидят другие" aria-label="Имя, которое увидят другие" style={{ maxWidth: 280, marginTop: 0 }} />
      <button className="btn" disabled={busy || !cleanName(name)}>{t?.joined ? 'Сохранить' : 'Участвовать'}</button>
      {edit && <button type="button" className="btn sec" onClick={() => setEdit(false)}>Отмена</button>}
    </form>
  );
  // свои очки показываем сразу, не дожидаясь отправки
  const mine = weekPoints(s);
  const list = t?.list.map((x) => (x.me ? { ...x, points: mine, goal: weekGoal(s) } : x)) || [];
  const total = list.reduce((a, x) => a + x.points, 0), goal = list.reduce((a, x) => a + x.goal, 0);

  return (
    <>
      <h1>Неделя вместе</h1>
      <p className="sub">Общая цель на неделю с теми, кого пригласили на сайт. Каждый понедельник счёт начинается заново.</p>

      {err === 'setup' && (
        <div className="note">
          <b>Раздел ещё не подключён.</b> Владельцу сайта нужно один раз выполнить файл <code>supabase/setup-team.sql</code> в панели Supabase: SQL Editor → New query → Run.
        </div>
      )}
      {err && err !== 'setup' && <div className="note" role="alert">{ERR[err]}</div>}
      {err && <button className="btn sec" disabled={busy} onClick={() => act(async () => {})}><Icon name="refresh" />Проверить ещё раз</button>}
      {!t && !err && <div className="page-loading"><span className="spinner" />Загрузка…</div>}

      {t && !t.joined && !err && (
        <div className="card">
          <h3><Icon name="party" />Присоединиться</h3>
          <div>Другие участники увидят только имя, которое вы напишете, очки за неделю и вашу цель. Почту, слова и песни они не увидят.</div>
          {form}
        </div>
      )}

      {t?.joined && (
        <div className="card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <h3 style={{ margin: 0 }}>Вместе: {total} из {goal} очков</h3>
            <button className="btn sec sm" disabled={busy} onClick={() => act(async () => {})}><Icon name="refresh" />Обновить</button>
          </div>
          <div className="bar team-bar"><i style={{ width: `${Math.min(100, (total / goal) * 100)}%` }} /></div>
          <div className={total >= goal ? 'ok-msg' : 'muted'}>{total >= goal ? 'Общая цель недели выполнена!' : `Осталось ${goal - total}. Общая цель складывается из личных: пять дневных целей каждого.`}</div>
          <div className="team-list">
            {list.map((x, i) => (
              <div key={i} className={'team-row' + (x.me ? ' me' : '')}>
                <span className="ellipsis">{x.name}{x.me && <span className="tag v2">вы</span>}</span>
                <div className="bar"><i style={{ width: `${Math.min(100, (x.points / x.goal) * 100)}%` }} /></div>
                <b>{x.points}</b>
              </div>
            ))}
          </div>
          {list.length === 1 && <div className="muted">Пока вы здесь одни. Остальные появятся, когда сами нажмут «Участвовать».</div>}
          {edit ? form : (
            <div className="row" style={{ marginTop: 14 }}>
              <button className="btn sec sm" onClick={() => { setName(s.team?.name || list.find((x) => x.me).name); setEdit(true); }}><Icon name="pencil" />Изменить имя</button>
              <button className="btn sec sm danger" disabled={busy} onClick={leave}>Выйти</button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
