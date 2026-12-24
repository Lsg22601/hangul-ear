import { useMemo, useRef, useState } from 'react';
import {
  useStore, upsertSong, deleteSong, resetSongProgress, songStats, exportData, importData,
} from '../lib/storage';
import { parseLyrics, serializeLyrics, fmtTime } from '../lib/lyrics';
import { parseVideoId } from '../lib/youtube';
import { go } from '../router';
import SongWizard from '../components/SongWizard';
import Icon from '../components/Icon';
import { ask, tell } from '../components/Dialog';
import { songKnowledge } from '../lib/songWords';

export default function Songs() {
  const s = useStore();
  // null | {mode: 'wizard' | 'form' | 'sync', song?}
  const [editing, setEditing] = useState(null);
  const done = () => setEditing(null);

  return (
    <>
      <h1>Мои песни</h1>
      <p className="sub">Вставьте ссылку на клип: сайт сам найдёт текст с таймингами, останется проверить и сохранить.</p>

      {!editing && s.songs.length === 0 && <button className="btn" onClick={() => setEditing({ mode: 'wizard' })}>+ Добавить песню</button>}
      {editing?.mode === 'wizard' && <SongWizard onDone={done} onAdvanced={() => setEditing({ mode: 'form' })} />}
      {editing?.mode === 'sync' && <SongWizard key={editing.song.id} initial={editing.song} onDone={done} />}
      {editing?.mode === 'form' && (
        <SongForm key={editing.song?.id || 'new'} initial={editing.song || null} onDone={done} />
      )}

      {s.songs.length === 0 ? (
        <div className="card muted" style={{ marginTop: 16 }}>Песен пока нет.</div>
      ) : (
        <div className="song-grid">
          {s.songs.map((song) => {
            const st = songStats(song);
            const know = songKnowledge(song, s.cards || []);
            const open = () => go('/dictation/' + encodeURIComponent(song.id));
            return (
              <div key={song.id} className="song-tile">
                <div className="song-cover" onClick={open} title="Открыть диктант">
                  {song.videoId
                    ? <img src={`https://i.ytimg.com/vi/${song.videoId}/mqdefault.jpg`} alt="" loading="lazy" />
                    : <div className="cover-tts"><Icon name="speaker" size={44} solo /><small>озвучка голосом</small></div>}
                  <span className="cover-play"><Icon name="play" plain solo /></span>
                  {st.done === st.total && <span className="cover-done"><Icon name="check" plain />пройдена</span>}
                </div>
                <div className="song-body">
                  <div className="song-title" title={song.title}>{song.title}</div>
                  <div className="bar"><i style={{ width: `${(st.done / st.total) * 100}%` }} /></div>
                  <div className="muted" style={{ marginTop: 4 }}>
                    {st.done}/{st.total} строк{st.avg != null ? ` · точность ${Math.round(st.avg * 100)}%` : ''}
                    {know.total > 0 && ` · знакомых слов ${know.pct}%`}
                  </div>
                  <div className="row" style={{ gap: 6, marginTop: 10 }}>
                    <button className="btn sm" onClick={open}><Icon name="headphones" />Диктант</button>
                    <button className="btn sm sec" onClick={() => go('/karaoke/' + encodeURIComponent(song.id))} title="Караоке: песня целиком с подсветкой строк"><Icon name="karaoke" solo /></button>
                    <button className="btn sm sec" onClick={() => go('/memory/' + encodeURIComponent(song.id))} title="Песня по памяти: слова исчезают шаг за шагом"><Icon name="mic" solo /></button>
                    {song.source === 'youtube' && (
                      <button className="btn sm sec" onClick={() => setEditing({ mode: 'sync', song })} title="Поправить тайминги строк"><Icon name="timer" solo /></button>
                    )}
                    <button className="btn sm sec" onClick={() => setEditing({ mode: 'form', song })} title="Изменить текст"><Icon name="pencil" solo /></button>
                    <button className="btn sm sec" onClick={async () => (await ask({ title: 'Сбросить прогресс по песне?', text: [`«${song.title}»: все записанные строки и проверки обнулятся.`, 'Сама песня и её текст останутся.'], ok: 'Сбросить', icon: 'refresh', danger: true })) && resetSongProgress(song.id)} title="Сбросить прогресс"><Icon name="refresh" solo /></button>
                    <button className="btn sm sec danger" onClick={async () => (await ask({ title: `Удалить «${song.title}»?`, text: 'Песня, её текст и прогресс диктанта пропадут. Слова из неё в карточках останутся.', ok: 'Удалить', danger: true })) && deleteSong(song.id)} title="Удалить песню"><Icon name="trash" solo /></button>
                  </div>
                </div>
              </div>
            );
          })}
          <button className="song-tile add-tile" onClick={() => { setEditing({ mode: 'wizard' }); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>
            <span>＋</span>
            <b>Добавить песню</b>
            <small className="muted">ссылка на клип YouTube — остальное сайт найдёт сам</small>
          </button>
        </div>
      )}

      <Backup />
    </>
  );
}

const EXAMPLE = `[0:12] 오늘 밤 별이 빛나요 | Сегодня ночью сияют звёзды | The stars are shining tonight
[0:18.5] 너와 함께 걷고 싶어
[0:25] 바람이 불어와요`;

function SongForm({ initial, onDone }) {
  const [title, setTitle] = useState(initial?.title || '');
  const [source, setSource] = useState(initial?.source || 'youtube');
  const [url, setUrl] = useState(initial?.videoId ? `https://www.youtube.com/watch?v=${initial.videoId}` : '');
  const [text, setText] = useState(initial ? serializeLyrics(initial.lines, initial.source === 'youtube') : '');

  const parsed = useMemo(() => parseLyrics(text), [text]);
  const videoId = parseVideoId(url);
  const problems = [...parsed.errors];
  if (!title.trim()) problems.push('Введите название песни');
  if (parsed.lines.length === 0) problems.push('Вставьте текст песни');
  if (source === 'youtube') {
    if (!videoId) problems.push('Не понял ссылку на YouTube');
    const noTime = parsed.lines.filter((l) => l.start == null).length;
    if (noTime) problems.push(`У ${noTime} строк нет времени начала, а для YouTube оно нужно: [0:12] текст`);
    const unsorted = parsed.lines.some((l, i) => i > 0 && l.start != null && parsed.lines[i - 1].start != null && l.start < parsed.lines[i - 1].start);
    if (unsorted) problems.push('Время строк должно идти по возрастанию');
  }

  const save = () => {
    // Прогресс сохраняется для строк, текст которых не изменился
    const oldProg = initial?.progress || {};
    const progress = {};
    parsed.lines.forEach((l, i) => {
      if (initial?.lines[i]?.ko === l.ko && oldProg[i]) progress[i] = oldProg[i];
    });
    upsertSong({
      id: initial?.id || 'song-' + Date.now().toString(36),
      title: title.trim(),
      source,
      videoId: source === 'youtube' ? videoId : null,
      created: initial?.created || Date.now(),
      lines: parsed.lines,
      progress,
    });
    onDone();
  };

  return (
    <div className="card form">
      <h3>{initial ? 'Изменить песню' : 'Новая песня · расширенный режим'}</h3>
      <label>Название
        <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Исполнитель — Песня" />
      </label>
      <div className="row" style={{ margin: '10px 0' }}>
        <label className="chip"><input type="radio" checked={source === 'youtube'} onChange={() => setSource('youtube')} /> <Icon name="play" />Видео с YouTube</label>
        <label className="chip"><input type="radio" checked={source === 'tts'} onChange={() => setSource('tts')} /> <Icon name="speaker" />Без видео (читает голос)</label>
      </div>
      {source === 'youtube' && (
        <label>Ссылка на YouTube
          <input type="text" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=..." />
          {videoId && <small className="ok-msg">ID видео: {videoId}</small>}
        </label>
      )}
      <label>Текст песни
        <textarea rows={10} value={text} onChange={(e) => setText(e.target.value)} placeholder={EXAMPLE} className="mono" />
      </label>
      <div className="muted help">
        Каждая строка песни на отдельной строке. Формат: <code>[мин:сек] корейский текст | перевод | translation</code>.
        Переводы необязательны. Можно вставить субтитры целиком в формате <b>.srt</b> или <b>.vtt</b>.
        {source === 'youtube' && (
          <> Чтобы узнать время строки, поставьте видео на паузу в её начале: время видно в плеере.</>
        )}
      </div>

      {parsed.lines.length > 0 && (
        <div className="preview">
          <div className="muted">Распознано строк: {parsed.lines.length}</div>
          {parsed.lines.slice(0, 4).map((l, i) => (
            <div key={i} className="lyric">
              <span className="t">{source === 'youtube' ? fmtTime(l.start) : i + 1}</span>
              <span className="k">{l.ko}</span>
              <span className="muted">{l.ru}</span>
            </div>
          ))}
          {parsed.lines.length > 4 && <div className="muted">…</div>}
        </div>
      )}

      {problems.length > 0 && (
        <ul className="problems">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul>
      )}
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" disabled={problems.length > 0} onClick={save}>Сохранить</button>
        <button className="btn sec" onClick={onDone}>Отмена</button>
      </div>
    </div>
  );
}

function Backup() {
  const fileRef = useRef(null);
  const download = () => {
    const blob = new Blob([exportData()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `hangul-ear-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const upload = async (e) => {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f) return;
    if (!(await ask({ title: 'Загрузить резервную копию?', text: [`Файл «${f.name}» заменит весь текущий прогресс: песни, карточки и статистику.`, 'Текущие данные пропадут. Если они нужны, сначала скачайте их копию.'], ok: 'Заменить', icon: 'folder', danger: true }))) return;
    try {
      importData(await f.text());
      tell({ title: 'Прогресс загружен', text: 'Данные из резервной копии на месте.', tone: 'ok' });
    } catch (err) {
      tell({ title: 'Не удалось загрузить', text: err.message, tone: 'bad' });
    }
  };
  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3>Резервная копия</h3>
      <div className="muted" style={{ marginBottom: 10 }}>
        Песни и прогресс хранятся только в этом браузере. Сохраняйте копию, чтобы не потерять их или перенести на другой компьютер.
      </div>
      <div className="row">
        <button className="btn sec" onClick={download}><Icon name="save" />Скачать копию</button>
        <button className="btn sec" onClick={() => fileRef.current?.click()}><Icon name="folder" />Загрузить из файла</button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={upload} />
      </div>
    </div>
  );
}
