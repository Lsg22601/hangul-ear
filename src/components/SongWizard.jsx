// Мастер добавления песни: ссылка → текст из базы LRCLIB (или свой) → подгонка таймингов под клип.
import { useEffect, useMemo, useRef, useState } from 'react';
import Icon from './Icon';
import { upsertSong } from '../lib/storage';
import { parseVideoId } from '../lib/youtube';
import { useYouTube } from '../lib/useYouTube';
import { fmtTime } from '../lib/lyrics';
import {
  fetchVideoTitle, titleQueries, searchLyrics, rankResults, parseAnyLyrics, hasHangul,
} from '../lib/lrclib';

let uidSeq = 0;
const withUid = (lines) => lines.map((l) => ({ ...l, uid: ++uidSeq }));
const r2 = (t) => Math.round(t * 100) / 100;

export default function SongWizard({ initial, onDone, onAdvanced }) {
  const [step, setStep] = useState(initial ? 'sync' : 'link');
  const [url, setUrl] = useState(initial?.videoId ? `https://www.youtube.com/watch?v=${initial.videoId}` : '');
  const videoId = parseVideoId(url);
  const [title, setTitle] = useState(initial?.title || '');
  const [lines, setLines] = useState(() => withUid(initial?.lines || []));
  const [dropped, setDropped] = useState(null); // {raw, count} — убранные строки без хангыля

  const box = useRef(null);
  const yt = useYouTube(box, videoId);

  const chooseLyrics = (parsed, drop = true, meta = null) => {
    if (meta?.track) setTitle(meta.artist ? `${meta.artist} — ${meta.track}` : meta.track);
    const korean = parsed.filter((l) => hasHangul(l.ko));
    const useDrop = drop && korean.length > 0 && korean.length < parsed.length;
    setLines(withUid(useDrop ? korean : parsed));
    setDropped(useDrop ? { raw: parsed, count: parsed.length - korean.length } : null);
    setStep('sync');
  };

  return (
    <div className="card form wizard">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}>{initial ? 'Тайминги песни' : 'Новая песня'}</h3>
        <div className="wiz-steps">
          {[['link', '1. Видео'], ['lyrics', '2. Текст'], ['sync', '3. Тайминги']].map(([id, name]) => (
            <span key={id} className={step === id ? 'on' : ''}>{name}</span>
          ))}
        </div>
      </div>

      {videoId && (
        <div className="wiz-player">
          <div className="player">
            <div ref={box} className="yt-box" />
            {!yt.ready && !yt.error && <div className="player-msg">Загружаю плеер YouTube…</div>}
            {yt.error && <div className="player-msg err">{yt.error}</div>}
          </div>
        </div>
      )}

      {step === 'link' && (
        <LinkStep url={url} setUrl={setUrl} videoId={videoId} title={title} setTitle={setTitle}
          onNext={() => setStep('lyrics')} onAdvanced={onAdvanced} onCancel={onDone} />
      )}
      {step === 'lyrics' && (
        <LyricsStep title={title} videoDuration={yt.duration} onChoose={chooseLyrics}
          onBack={() => setStep(initial ? 'sync' : 'link')} />
      )}
      {step === 'sync' && (
        <SyncStep yt={yt} lines={lines} setLines={setLines} title={title} setTitle={setTitle}
          dropped={dropped} onRestore={() => { setLines(withUid(dropped.raw)); setDropped(null); }}
          videoId={videoId} initial={initial} onDone={onDone}
          onBack={() => setStep('lyrics')} />
      )}
    </div>
  );
}

/* ---------- Шаг 1: ссылка ---------- */

function LinkStep({ url, setUrl, videoId, title, setTitle, onNext, onAdvanced, onCancel }) {
  const [loading, setLoading] = useState(false);
  const lastId = useRef(null);

  useEffect(() => {
    if (!videoId || videoId === lastId.current) return;
    lastId.current = videoId;
    setLoading(true);
    fetchVideoTitle(videoId)
      .then((d) => setTitle(d.title))
      .catch(() => { /* название введут вручную */ })
      .finally(() => setLoading(false));
  }, [videoId]);

  return (
    <>
      <label>Ссылка на клип YouTube
        <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} autoFocus
          placeholder="https://www.youtube.com/watch?v=..." />
      </label>
      {url.trim() && !videoId && <div className="warn" style={{ fontSize: 13, marginTop: 4 }}>Не понял ссылку на YouTube.</div>}
      {videoId && (
        <label>Название {loading && <span className="muted">· загружаю с YouTube…</span>}
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Исполнитель — Песня" />
        </label>
      )}
      <div className="muted help">
        Вставьте ссылку, и сайт сам подтянет название и поищет текст песни с таймингами.
        Если клип нельзя встроить на сайт, возьмите lyric video или запись выступления.
      </div>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" disabled={!videoId || !title.trim()} onClick={onNext}>Дальше: найти текст →</button>
        <button className="btn sec" onClick={onCancel}>Отмена</button>
        <span className="muted" style={{ marginLeft: 'auto' }}>
          Песня без видео или свои таймкоды? <a href="#" onClick={(e) => { e.preventDefault(); onAdvanced(); }}>Расширенный режим</a>
        </span>
      </div>
    </>
  );
}

/* ---------- Шаг 2: текст ---------- */

function LyricsStep({ title, videoDuration, onChoose, onBack }) {
  const auto = useMemo(() => titleQueries(title), [title]);
  const [query, setQuery] = useState(auto[0] || title);
  const [results, setResults] = useState(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [open, setOpen] = useState(null);
  const [own, setOwn] = useState('');
  const [showOwn, setShowOwn] = useState(false);

  const run = async (queries) => {
    setBusy(true);
    setErr(null);
    setOpen(null);
    try {
      setResults(await searchLyrics(queries));
    } catch {
      setErr('Не удалось связаться с базой текстов lrclib.net. Проверьте интернет или вставьте текст сами.');
      setResults([]);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { run(auto.length ? auto : [title]); }, []);

  const ranked = useMemo(() => rankResults(results || [], videoDuration), [results, videoDuration]);
  const ownParsed = useMemo(() => parseAnyLyrics(own), [own]);

  return (
    <>
      <div className="row" style={{ marginTop: 12 }}>
        <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: 1, minWidth: 240, marginTop: 0 }}
          onKeyDown={(e) => e.key === 'Enter' && query.trim() && run([query.trim()])} placeholder="исполнитель и название" />
        <button className="btn sec" disabled={busy || !query.trim()} onClick={() => run([query.trim()])}><Icon name="search" />Искать</button>
      </div>
      <div className="muted" style={{ marginTop: 4 }}>Ищу в открытой базе текстов lrclib.net. Если не нашлось, попробуйте по-английски, по-корейски или только название.</div>

      {busy && <div className="muted" style={{ marginTop: 12 }}>Ищу текст…</div>}
      {err && <div className="bad" style={{ marginTop: 12, fontSize: 14 }}>{err}</div>}
      {!busy && results && ranked.length === 0 && !err && (
        <div className="warn" style={{ marginTop: 12, fontSize: 14 }}>Ничего не нашлось. Измените запрос или вставьте текст сами.</div>
      )}

      {!busy && ranked.length > 0 && (
        <div className="results">
          {ranked.slice(0, 10).map((r, i) => {
            const diff = videoDuration && r.duration ? Math.round(r.duration - videoDuration) : null;
            return (
              <div key={r.id} className={'result' + (i === 0 ? ' best' : '')}>
                <div className="row">
                  <div style={{ flex: 1, minWidth: 200 }}>
                    <b>{r.track}</b> <span className="muted">· {r.artist}</span>
                    <div className="row" style={{ gap: 6, marginTop: 4 }}>
                      {r.synced ? <span className="tag ok"><Icon name="timer" />с таймингами</span> : <span className="tag">только текст</span>}
                      {!r.korean && <span className="tag warn-tag">нет хангыля</span>}
                      {r.duration ? <span className="tag">{fmtTime(Math.round(r.duration))}</span> : null}
                      {diff != null && Math.abs(diff) <= 3 && <span className="tag ok">длина как у видео</span>}
                      {diff != null && Math.abs(diff) > 3 && <span className="tag">видео {diff < 0 ? 'длиннее' : 'короче'} на {Math.abs(diff)} с</span>}
                      {i === 0 && <span className="tag ok">лучший вариант</span>}
                    </div>
                  </div>
                  <button className="btn sec sm" onClick={() => setOpen(open === r.id ? null : r.id)}>{open === r.id ? 'Скрыть' : 'Посмотреть'}</button>
                  <button className="btn sm" onClick={() => onChoose(parseAnyLyrics(r.text), true, r)}>Выбрать</button>
                </div>
                {open === r.id && <pre className="lyrics-preview">{r.text.split('\n').slice(0, 14).join('\n')}{r.text.split('\n').length > 14 ? '\n…' : ''}</pre>}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ marginTop: 14 }}>
        {!showOwn ? (
          <a href="#" onClick={(e) => { e.preventDefault(); setShowOwn(true); }}><Icon name="pen" />Вставить свой текст</a>
        ) : (
          <>
            <label>Свой текст
              <textarea rows={8} className="mono" value={own} onChange={(e) => setOwn(e.target.value)}
                placeholder={'Просто строки песни, каждая на новой строке.\nТайминги проставите на следующем шаге.\nПодойдут и .lrc, .srt, .vtt.'} />
            </label>
            <div className="row" style={{ marginTop: 8 }}>
              <button className="btn" disabled={!ownParsed.length} onClick={() => onChoose(ownParsed, false)}>Использовать ({ownParsed.length} строк)</button>
              {ownParsed.length > 0 && ownParsed.every((l) => l.start == null) && <span className="muted">без таймингов: на следующем шаге их можно простучать</span>}
            </div>
          </>
        )}
      </div>

      <div className="row" style={{ marginTop: 14 }}>
        <button className="btn sec" onClick={onBack}>← Назад</button>
      </div>
    </>
  );
}

/* ---------- Шаг 3: тайминги ---------- */

function SyncStep({ yt, lines, setLines, title, setTitle, dropped, onRestore, videoId, initial, onDone, onBack }) {
  const [tap, setTap] = useState(null); // индекс строки, которую ждём при простукивании
  const [aligning, setAligning] = useState(false);
  const [msg, setMsg] = useState(null);
  const listRef = useRef(null);

  const timed = lines.filter((l) => l.start != null).length;
  const allTimed = lines.length > 0 && timed === lines.length;
  const t = yt.time;
  const active = useMemo(() => {
    let a = -1;
    lines.forEach((l, i) => { if (l.start != null && l.start <= t + 0.05) a = i; });
    return a;
  }, [lines, t]);

  // Прокрутка к текущей строке при простукивании
  useEffect(() => {
    const i = tap ?? null;
    if (i == null) return;
    listRef.current?.querySelector(`[data-i="${i}"]`)?.scrollIntoView({ block: 'nearest' });
  }, [tap]);

  const shiftAll = (d) => {
    setLines((ls) => ls.map((l) => ({
      ...l,
      start: l.start == null ? null : Math.max(0, r2(l.start + d)),
      end: l.end == null ? null : Math.max(0, r2(l.end + d)),
    })));
    setMsg(`Все строки сдвинуты на ${d > 0 ? '+' : ''}${r2(d)} с`);
  };

  const alignFirst = () => {
    const first = lines.find((l) => l.start != null);
    if (!first) return;
    const d = yt.now() - first.start;
    shiftAll(d);
    setAligning(false);
    setMsg(`Готово: все строки сдвинуты на ${d > 0 ? '+' : ''}${r2(d)} с. Включите любую строку ▶ и проверьте.`);
  };

  const startTap = (from = 0) => {
    // при простукивании концы строк считаются заново по началу следующей
    setLines((ls) => ls.map((l, i) => (i >= from ? { ...l, end: null } : l)));
    const prev = from > 0 ? lines[from - 1]?.start : null;
    setTap(from);
    setAligning(false);
    setMsg(null);
    yt.play(prev != null ? prev : 0);
  };

  const doTap = () => {
    if (tap == null) return;
    const now = r2(yt.now());
    setLines((ls) => ls.map((l, i) => (i === tap ? { ...l, start: now } : l)));
    if (tap + 1 >= lines.length) {
      setTap(null);
      setMsg('Все строки простучаны. Проверьте пару строк кнопкой ▶ и сохраните.');
    } else setTap(tap + 1);
  };

  const undoTap = () => {
    if (tap == null || tap === 0) return;
    const back = tap - 1;
    const before = lines[back - 1]?.start;
    setTap(back);
    yt.play(before != null ? before : Math.max(0, (lines[back]?.start ?? yt.now()) - 3));
  };

  const stopTap = () => { setTap(null); yt.pause(); };

  useEffect(() => {
    const onKey = (e) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;
      if (tap != null) {
        if (e.code === 'Space' || e.key === 'Enter') { e.preventDefault(); doTap(); }
        else if (e.key === 'Backspace') { e.preventDefault(); undoTap(); }
        else if (e.key === 'Escape') { e.preventDefault(); stopTap(); }
      } else if (aligning && (e.key === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        alignFirst();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const bounds = (i) => {
    const l = lines[i];
    const start = l.start ?? 0;
    const end = l.end ?? lines.slice(i + 1).find((x) => x.start != null)?.start ?? start + 6;
    return { start, end };
  };

  const nudge = (i, d) => setLines((ls) => ls.map((l, j) => (j === i && l.start != null ? { ...l, start: Math.max(0, r2(l.start + d)) } : l)));
  const remove = (i) => setLines((ls) => ls.filter((_, j) => j !== i));
  const merge = (i) => setLines((ls) => {
    if (i + 1 >= ls.length) return ls;
    const a = ls[i], b = ls[i + 1];
    const join = (x, y) => [x, y].filter(Boolean).join(' ');
    const m = { ...a, ko: join(a.ko, b.ko), ru: join(a.ru, b.ru), en: join(a.en, b.en), end: b.end };
    return [...ls.slice(0, i), m, ...ls.slice(i + 2)];
  });
  const editText = (i, ko) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ko } : l)));

  const problems = [];
  if (!title.trim()) problems.push('Введите название песни');
  if (!lines.length) problems.push('В песне нет строк');
  if (lines.length && !allTimed) problems.push(`У ${lines.length - timed} строк нет времени: простучите их`);
  if (lines.some((l) => !l.ko.trim())) problems.push('Есть пустые строки: удалите их');
  const unsorted = lines.findIndex((l, i) => i > 0 && l.start != null && lines[i - 1].start != null && l.start < lines[i - 1].start);
  if (unsorted > 0) problems.push(`Строка ${unsorted + 1} начинается раньше предыдущей`);

  const save = () => {
    const oldProg = initial?.progress || {};
    const progress = {};
    const clean = lines.map(({ uid, ...l }) => ({ start: l.start, end: l.end ?? null, ko: l.ko.trim(), ru: l.ru || '', en: l.en || '' }));
    clean.forEach((l, i) => { if (initial?.lines[i]?.ko === l.ko && oldProg[i]) progress[i] = oldProg[i]; });
    upsertSong({
      id: initial?.id || 'song-' + Date.now().toString(36),
      title: title.trim(),
      source: 'youtube',
      videoId,
      created: initial?.created || Date.now(),
      lines: clean,
      progress,
    });
    yt.pause();
    onDone();
  };

  const firstTimed = lines.find((l) => l.start != null);

  return (
    <>
      {tap != null ? (
        <div className="tap-box">
          <div className="muted">Простукивание · строка {tap + 1} из {lines.length} · {fmtTime(r2(t))}</div>
          <div className="tap-prev">{lines[tap - 1]?.ko || ' '}</div>
          <div className="tap-cur">{lines[tap]?.ko}</div>
          <div className="tap-next">{lines[tap + 1]?.ko || ' '}</div>
          <div className="row" style={{ justifyContent: 'center', marginTop: 10 }}>
            <button className="btn big" onClick={doTap}>Строка началась · пробел</button>
            <button className="btn sec" onClick={undoTap} disabled={tap === 0}><Icon name="undo" />Назад · Backspace</button>
            <button className="btn sec" onClick={stopTap}>Стоп · Esc</button>
          </div>
          <div className="muted" style={{ marginTop: 8 }}>Жмите пробел в тот момент, когда начинают петь выделенную строку.</div>
        </div>
      ) : (
        <div className="sync-tools">
          {allTimed ? (
            <div className="ok-msg"><Icon name="timer" />Тайминги есть у всех {lines.length} строк. Проверьте, совпадают ли они с клипом: включите строку ▶.</div>
          ) : (
            <div className="warn" style={{ fontSize: 14 }}>
              {timed === 0 ? 'У текста нет таймингов.' : `Без времени ${lines.length - timed} строк.`} Простучите их: включится видео, а вы жмёте пробел в начале каждой строки.
            </div>
          )}

          {firstTimed && (
            <div className="row" style={{ marginTop: 10 }}>
              <span className="muted">Тайминги отстают или спешат?</span>
              {!aligning ? (
                <button className="btn sec sm" onClick={() => { setAligning(true); setMsg(null); yt.play(0); }}><Icon name="target" />Подогнать под клип</button>
              ) : (
                <>
                  <button className="btn sm" onClick={alignFirst}>Первая строка звучит сейчас · Enter</button>
                  <button className="btn sec sm" onClick={() => { setAligning(false); yt.pause(); }}>Отмена</button>
                </>
              )}
              <span className="muted">сдвиг всех строк:</span>
              {[-1, -0.5, -0.2, 0.2, 0.5, 1].map((d) => (
                <button key={d} className="btn sec sm" onClick={() => shiftAll(d)}>{d > 0 ? '+' : ''}{d}</button>
              ))}
            </div>
          )}
          {aligning && firstTimed && (
            <div className="muted" style={{ marginTop: 6 }}>
              Видео играет с начала. Нажмите кнопку (или Enter) в тот момент, когда начнут петь: <b className="k-inline">{firstTimed.ko}</b>
            </div>
          )}
          <div className="row" style={{ marginTop: 10 }}>
            <button className={'btn sm' + (allTimed ? ' sec' : '')} onClick={() => startTap(allTimed ? 0 : Math.max(0, lines.findIndex((l) => l.start == null)))} disabled={!yt.ready || !lines.length}>
              <Icon name="record" />{allTimed ? 'Простучать заново' : 'Простучать тайминги'}
            </button>
            {dropped && (
              <span className="muted">Убрано {dropped.count} строк без корейских букв. <a href="#" onClick={(e) => { e.preventDefault(); onRestore(); }}>Вернуть</a></span>
            )}
          </div>
          {msg && <div className="ok-msg" style={{ marginTop: 8 }}>{msg}</div>}
        </div>
      )}

      <div className="sync-list" ref={listRef}>
        {lines.map((l, i) => (
          <div key={l.uid} data-i={i} className={'sync-row' + (i === active && yt.playing ? ' active' : '') + (i === tap ? ' tapping' : '')}>
            <span className="t">{fmtTime(l.start)}</span>
            <span className="nudge">
              <button className="btn sec xs" title="Раньше на 0.2 с" disabled={l.start == null} onClick={() => nudge(i, -0.2)}>−</button>
              <button className="btn sec xs" title="Позже на 0.2 с" disabled={l.start == null} onClick={() => nudge(i, 0.2)}>+</button>
            </span>
            <button className="btn sec xs" title="Послушать строку" disabled={l.start == null || !yt.ready} onClick={() => { const b = bounds(i); yt.segment(b.start, b.end); }}><Icon name="play" solo /></button>
            <input className="k-edit" value={l.ko} onChange={(e) => editText(i, e.target.value)} />
            <span className="row-actions">
              <button className="btn sec xs" title="Простучать отсюда" disabled={!yt.ready} onClick={() => startTap(i)}><Icon name="record" solo /></button>
              <button className="btn sec xs" title="Склеить со следующей" disabled={i + 1 >= lines.length} onClick={() => merge(i)}>⤓</button>
              <button className="btn sec xs danger" title="Удалить строку" onClick={() => remove(i)}><Icon name="close" solo /></button>
            </span>
          </div>
        ))}
      </div>

      <label>Название
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} />
      </label>
      {problems.length > 0 && <ul className="problems">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul>}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" disabled={problems.length > 0} onClick={save}><Icon name="save" />Сохранить песню</button>
        <button className="btn sec" onClick={onBack}>← Другой текст</button>
        <button className="btn sec" onClick={() => { yt.pause(); onDone(); }}>Отмена</button>
      </div>
    </>
  );
}
