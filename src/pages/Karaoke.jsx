// Караоке: песня играет целиком, текущая строка подсвечивается; под строками — перевод, кириллица, произношение.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../lib/storage';
import { useSongPlayer } from '../lib/useSongPlayer';
import { fmtTime } from '../lib/lyrics';
import { cyrillic } from '../lib/pronounce';
import { SaidText } from '../components/Pronunciation';
import SongPlayer from '../components/SongPlayer';
import SongWords from '../components/SongWords';
import Icon from '../components/Icon';
import { go } from '../router';

const OPT_KEY = 'hangul-ear-karaoke';
const DEFAULT_OPTS = { ru: true, cyr: false, said: false, blur: false };

export default function Karaoke({ songId }) {
  const s = useStore();
  const song = s.songs.find((x) => x.id === songId) || (!songId && s.songs[0]);
  if (!song) {
    return (
      <>
        <h1>Караоке</h1>
        <p className="sub">Сначала добавьте песню.</p>
        <button className="btn" onClick={() => go('/songs')}>К моим песням</button>
      </>
    );
  }
  return <KaraokeInner key={song.id} song={song} />;
}

function KaraokeInner({ song }) {
  const p = useSongPlayer(song);
  const { isYT, active, playing, jump } = p;
  const [opts, setOpts] = useState(() => {
    try { return { ...DEFAULT_OPTS, ...JSON.parse(localStorage.getItem(OPT_KEY) || '{}') }; } catch { return DEFAULT_OPTS; }
  });
  const toggle = (k) => setOpts((o) => { const n = { ...o, [k]: !o[k] }; localStorage.setItem(OPT_KEY, JSON.stringify(n)); return n; });
  const listRef = useRef(null);

  // текущая строка — по центру списка
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector(`[data-i="${active}"]`);
    if (!list || !el) return;
    list.scrollTo({ top: el.offsetTop - list.offsetTop - list.clientHeight / 2 + el.offsetHeight / 2, behavior: 'smooth' });
  }, [active]);

  const transOf = (l, i) => l.ru || song.progress?.[i]?.userRu || song.progress?.[i]?.ai?.translation_ru || '';
  const anyTrans = song.lines.some((l, i) => transOf(l, i));
  const cur = song.lines[active];

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>Караоке</h1>
          <p className="sub">{song.title}</p>
        </div>
        <div className="row">
          <button className="btn sec sm" onClick={() => go('/dictation/' + encodeURIComponent(song.id))}><Icon name="headphones" />Диктант</button>
          <button className="btn sec sm" onClick={() => go('/memory/' + encodeURIComponent(song.id))}><Icon name="mic" />По памяти</button>
          <button className="btn sec sm" onClick={() => go('/songs')}>← Все песни</button>
        </div>
      </div>

      <div className="grid kara-grid">
        <div>
          <SongPlayer p={p} />

          <div className="kara-now">
            {cur ? (
              <>
                <div className="kara-now-ko">{cur.ko}</div>
                {opts.said && <div className="kara-sub"><SaidText text={cur.ko} /></div>}
                {opts.cyr && <div className="kara-sub cyr">{cyrillic(cur.ko)}</div>}
                {opts.ru && transOf(cur, active) && <div className="kara-sub">{transOf(cur, active)}</div>}
              </>
            ) : <div className="muted">{playing ? '…' : 'Включите песню — текущая строка появится здесь крупно.'}</div>}
          </div>

          <div className="row kara-opts">
            <span className="muted">Показывать:</span>
            <label className={'chip' + (opts.ru ? ' on' : '')}><input type="checkbox" checked={opts.ru} onChange={() => toggle('ru')} /> перевод</label>
            <label className={'chip' + (opts.cyr ? ' on' : '')}><input type="checkbox" checked={opts.cyr} onChange={() => toggle('cyr')} /> кириллицу</label>
            <label className={'chip' + (opts.said ? ' on' : '')}><input type="checkbox" checked={opts.said} onChange={() => toggle('said')} /> как читается</label>
            <label className={'chip' + (opts.blur ? ' on' : '')} title="Строки размыты, пока не наведёте мышь — проверьте, поймёте ли на слух">
              <input type="checkbox" checked={opts.blur} onChange={() => toggle('blur')} /> прятать текст
            </label>
          </div>
          {opts.ru && !anyTrans && <div className="muted" style={{ marginTop: 6 }}>Переводов пока нет: они берутся из текста песни, ваших переводов в диктанте и ИИ-разборов.</div>}
        </div>

        <div className="card kara-list" ref={listRef}>
          {song.lines.map((l, i) => (
            <div key={i} data-i={i} className={'kara-line' + (i === active ? ' active' : '') + (i < active ? ' past' : '') + (opts.blur ? ' blur' : '')} onClick={() => jump(i)}>
              <span className="t">{isYT ? fmtTime(l.start) : i + 1}</span>
              <div>
                <div className="k">{l.ko}</div>
                {opts.said && <div className="kara-sub"><SaidText text={l.ko} /></div>}
                {opts.cyr && <div className="kara-sub cyr">{cyrillic(l.ko)}</div>}
                {opts.ru && transOf(l, i) && <div className="kara-sub">{transOf(l, i)}</div>}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ marginTop: 16 }}><SongWords song={song} /></div>
    </>
  );
}
