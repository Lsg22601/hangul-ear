// Песня по памяти: слова песни исчезают шаг за шагом, пока вы не споёте её сами.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, finishMemory } from '../lib/storage';
import { useSongPlayer } from '../lib/useSongPlayer';
import { MEMORY_STEPS, MEMORY_POINTS, isHidden, memoryLines } from '../lib/memory';
import SongPlayer from '../components/SongPlayer';
import Icon from '../components/Icon';
import { confetti } from '../lib/confetti';
import { go } from '../router';

export default function Memory({ songId }) {
  const s = useStore();
  const song = s.songs.find((x) => x.id === songId) || (!songId && s.songs[0]);
  if (!song) {
    return (
      <>
        <h1>Песня по памяти</h1>
        <p className="sub">Сначала добавьте песню.</p>
        <button className="btn" onClick={() => go('/songs')}>К моим песням</button>
      </>
    );
  }
  return <MemoryInner key={song.id} s={s} song={song} />;
}

const LAST = MEMORY_STEPS.length - 1;

function MemoryInner({ s, song }) {
  const saved = s.memory?.[song.id];
  const p = useSongPlayer(song);
  const [step, setStep] = useState(() => Math.min(LAST, (saved?.step ?? -1) + 1));
  const [open, setOpen] = useState(() => new Set()); // подсмотренные слова
  const [showRu, setShowRu] = useState(true);
  const [msg, setMsg] = useState('');
  const list = useRef(null);
  const lines = useMemo(() => memoryLines(song), [song.lines]);

  // текущая строка держится посередине списка
  useEffect(() => {
    const box = list.current, el = box?.querySelector(`[data-i="${p.active}"]`);
    if (el) box.scrollTo({ top: el.offsetTop - box.offsetTop - box.clientHeight / 2 + el.offsetHeight / 2, behavior: 'smooth' });
  }, [p.active]);

  const pick = (n) => { setStep(n); setOpen(new Set()); setMsg(''); };
  const peek = (n) => setOpen((o) => { const x = new Set(o); if (x.has(n)) x.delete(n); else x.add(n); return x; });
  const done = () => {
    finishMemory(song.id, step);
    if (step === LAST) { confetti({ count: 90 }); setOpen(new Set()); setMsg('Вы спели песню по памяти! Повторите её через пару дней, чтобы не забыть.'); return; }
    pick(step + 1);
    list.current?.scrollTo({ top: 0 });
    setMsg(`Шаг «${MEMORY_STEPS[step].name}» пройден.`);
  };
  const transOf = (l, i) => l.ru || song.progress?.[i]?.userRu || song.progress?.[i]?.ai?.translation_ru || '';

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>Песня по памяти</h1>
          <p className="sub">Слова исчезают шаг за шагом, пока вы не споёте песню сами.</p>
        </div>
        <button className="btn sec sm" onClick={() => go('/karaoke/' + encodeURIComponent(song.id))}><Icon name="karaoke" />Караоке</button>
      </div>

      <div className="row mem-top">
        {s.songs.length > 1 ? (
          <label className="muted">Песня:
            <select className="sel" value={song.id} onChange={(e) => go('/memory/' + encodeURIComponent(e.target.value))}>
              {s.songs.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}
            </select>
          </label>
        ) : <b>{song.title}</b>}
        <label className={'chip' + (showRu ? ' on' : '')}><input type="checkbox" checked={showRu} onChange={() => setShowRu(!showRu)} /> перевод</label>
      </div>

      <div className="lvl-tabs" role="tablist">
        {MEMORY_STEPS.map((x, i) => (
          <button key={x.name} role="tab" aria-selected={i === step} className={'lvl-tab' + (i === step ? ' on' : '')} onClick={() => pick(i)}>
            <Icon name={saved?.step >= i ? 'ok' : i === LAST ? 'mic' : 'lyrics'} />{x.name}
          </button>
        ))}
      </div>

      <div className="grid kara-grid">
        <div>
          <SongPlayer p={p} />
          <div className="card" style={{ marginTop: 14 }}>
            {msg && <div className="ok-msg" role="status" style={{ marginBottom: 8 }}><Icon name="party" />{msg}</div>}
            <div>{MEMORY_STEPS[step].about}</div>
            {step > 0 && <div className="muted" style={{ marginTop: 4 }}>Нажмите на пропуск, чтобы подсмотреть слово. Подсмотрено: {open.size}</div>}
            <div className="row" style={{ marginTop: 12 }}>
              <button className="btn" onClick={done}>{step === LAST ? 'Песня спета' : 'Получилось, дальше'}</button>
              {open.size > 0 && <button className="btn sec" onClick={() => setOpen(new Set())}><Icon name="hide" />Скрыть снова</button>}
            </div>
            <div className="muted" style={{ marginTop: 10 }}>За каждый шаг {MEMORY_POINTS} очков, один раз в день.</div>
          </div>
        </div>

        <div className="card kara-list mem-list" ref={list}>
          {lines.map(({ i, words }) => (
            <div key={i} data-i={i} className={'mem-line' + (i === p.active ? ' active' : '')}>
              <button className="btn sec xs" onClick={() => p.jump(i)} title="Слушать с этой строки" aria-label={`Слушать со строки ${i + 1}`}><Icon name="play" solo /></button>
              <div>
                <div className="mem-ko">
                  {words.map(({ w, n }, k) => (n >= 0 && isHidden(step, n)
                    ? <button key={k} className={'mem-gap' + (open.has(n) ? ' on' : '')} onClick={() => peek(n)} aria-label={open.has(n) ? w : 'Пропущенное слово: подсмотреть'}>{w}</button>
                    : <span key={k}>{w}</span>))}
                </div>
                {showRu && transOf(song.lines[i], i) && <div className="kara-sub">{transOf(song.lines[i], i)}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
