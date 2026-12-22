import { useEffect, useRef, useState } from 'react';
import { useStore, saveLineProgress, songStats } from '../lib/storage';
import { compareLine } from '../lib/compare';
import { keysFor } from '../lib/hangul';
import { fmtTime } from '../lib/lyrics';
import SegmentPlayer from '../components/SegmentPlayer';
import DiffView from '../components/DiffView';
import AiPanel from '../components/AiPanel';
import { LayoutHint } from '../components/KoSetup';
import Icon from '../components/Icon';
import SpeakCheck from '../components/SpeakCheck';
import { confetti } from '../lib/confetti';
import LiveKeyboard from '../components/LiveKeyboard';
import { ReadingLine } from '../components/Pronunciation';
import { pronounce } from '../lib/pronounce';
import { songKnowledge } from '../lib/songWords';
import SongWords from '../components/SongWords';
import { go } from '../router';
import { wrongWords, handleMistakes, MISTAKE_LIMIT } from '../lib/mistakes';
import WordSteps from '../components/WordSteps';

const RATES = [1, 0.75, 0.5];
const LYRICS_KEY = 'hangul-ear-lyrics-open';

export default function Dictation({ songId }) {
  const s = useStore();
  const song = s.songs.find((x) => x.id === songId) || (!songId && s.songs[0]);
  if (!song) {
    return (
      <>
        <h1>Диктант</h1>
        <p className="sub">Сначала добавьте песню.</p>
        <button className="btn" onClick={() => go('/songs')}>К моим песням</button>
      </>
    );
  }
  return <DictationInner key={song.id} song={song} />;
}

function firstUndone(song) {
  const p = song.progress || {};
  const i = song.lines.findIndex((_, k) => !p[k]?.solved && !p[k]?.revealed);
  return i < 0 ? 0 : i;
}

function DictationInner({ song }) {
  const [idx, setIdx] = useState(() => firstUndone(song));
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [rate, setRate] = useState(1);
  const [hints, setHints] = useState(0);
  const [showRef, setShowRef] = useState(false);
  const [ru, setRu] = useState('');
  const [en, setEn] = useState('');
  const [phonetic, setPhonetic] = useState(false);
  const [byWords, setByWords] = useState(false); // диктант строки по одному слову
  const [caught, setCaught] = useState([]); // слова, которые только что ушли в «Мои ошибки»
  const counted = useRef(new Set()); // ошибка в слове считается один раз на строку
  const playerRef = useRef(null);
  const inputRef = useRef(null);
  const [showKb, setShowKb] = useState(() => localStorage.getItem('hangul-ear-dict-kb') !== '0');
  const toggleKb = () => setShowKb((v) => { localStorage.setItem('hangul-ear-dict-kb', v ? '0' : '1'); return !v; });
  const interacted = useRef(false);
  const listRef = useRef(null);
  const [lyricsOpen, setLyricsOpen] = useState(() => localStorage.getItem(LYRICS_KEY) !== '0');
  const toggleLyrics = (v) => { localStorage.setItem(LYRICS_KEY, v ? '1' : '0'); setLyricsOpen(v); };

  // текущая строка всегда видна в списке текста
  useEffect(() => {
    const list = listRef.current;
    const el = list?.querySelector(`[data-i="${idx}"]`);
    if (!list || !el) return;
    const top = el.offsetTop - list.offsetTop;
    if (top < list.scrollTop || top + el.offsetHeight > list.scrollTop + list.clientHeight) {
      list.scrollTo({ top: top - list.clientHeight / 2 + el.offsetHeight / 2, behavior: 'smooth' });
    }
  }, [idx, lyricsOpen]);

  const line = song.lines[idx];
  const prog = song.progress?.[idx] || {};
  const finished = !!(prog.solved || prog.revealed);
  const stats = songStats(song);
  const allDone = stats.done === stats.total;
  const store = useStore();
  const know = songKnowledge(song, store.cards || []);

  const play = (r = rate) => {
    interacted.current = true;
    playerRef.current?.play(idx, r);
    inputRef.current?.focus();
  };

  useEffect(() => {
    const p = song.progress?.[idx] || {};
    setInput(p.solved || p.revealed ? line.ko : '');
    setResult(p.solved || p.revealed ? compareLine(line.ko, line.ko) : null);
    setPhonetic(false);
    setCaught([]);
    setByWords(false);
    counted.current = new Set();
    setHints(0);
    setShowRef(false);
    setRu(p.userRu || '');
    setEn(p.userEn || '');
    if (interacted.current) setTimeout(() => playerRef.current?.play(idx, rate), 150);
    inputRef.current?.focus();
  }, [idx]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !byWords) { e.preventDefault(); play(); }
      // строка пройдена, поле заблокировано: Enter вне полей перевода — следующая строка
      if (e.key === 'Enter' && finished && !e.target.closest?.('textarea, input, button')) { e.preventDefault(); next(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const check = () => {
    interacted.current = true;
    if (finished) return next();
    if (!input.trim()) return play();
    const r = compareLine(line.ko, input);
    setResult(r);
    // написано «на слух»: так строка звучит, но пишется иначе
    setPhonetic(!r.perfect && compareLine(pronounce(line.ko).said, input).accuracy > r.accuracy + 0.05);
    saveLineProgress(song.id, idx, {
      best: Math.max(prog.best ?? 0, r.accuracy),
      attempts: (prog.attempts || 0) + 1,
      ...(r.perfect ? { solved: true, hints } : {}),
    });
    if (r.perfect) confetti({ el: inputRef.current });
    noteMistakes(wrongWords(r));
  };

  const noteMistakes = (words) => {
    const fresh = words.filter((w) => !counted.current.has(w));
    fresh.forEach((w) => counted.current.add(w));
    handleMistakes(fresh, song, idx).then((got) => got.length && setCaught((c) => [...c, ...got]));
  };

  // все слова записаны по одному: строка засчитана (с пометкой words)
  const wordsDone = (wrong) => {
    setInput(line.ko);
    setResult(compareLine(line.ko, line.ko));
    saveLineProgress(song.id, idx, { solved: true, words: true, hints, best: Math.max(prog.best ?? 0, wrong.length ? 0.8 : 1), attempts: (prog.attempts || 0) + 1 });
    confetti({ el: inputRef.current });
    noteMistakes(wrong);
  };

  const hint = () => {
    const r = compareLine(line.ko, input);
    const i = r.chars.findIndex((c) => c.status !== 'ok' && c.status !== 'skip');
    setInput(i < 0 ? line.ko : r.chars.slice(0, i + 1).map((c) => c.ch).join(''));
    setHints((h) => h + 1);
    setResult(null);
    inputRef.current?.focus();
  };

  const reveal = () => {
    setInput(line.ko);
    setResult(compareLine(line.ko, line.ko));
    saveLineProgress(song.id, idx, { revealed: true, best: prog.best ?? 0, attempts: (prog.attempts || 0) + 1 });
  };

  const next = () => {
    if (idx < song.lines.length - 1) setIdx(idx + 1);
  };

  const saveTranslation = () => saveLineProgress(song.id, idx, { userRu: ru, userEn: en });

  const changeRate = (r) => {
    setRate(r);
    play(r);
  };

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <div>
          <h1>{song.title}</h1>
          <p className="sub">
            Строка {idx + 1} из {song.lines.length} · пройдено {stats.done}
            {stats.avg != null && ` · средняя точность ${Math.round(stats.avg * 100)}%`}
            {know.total > 0 && <> · <span title="Доля слов песни, которые есть у вас в карточках и уже изучаются">знакомых слов {know.pct}%</span></>}
          </p>
        </div>
        <div className="row">
          {!lyricsOpen && <button className="btn sec sm" onClick={() => toggleLyrics(true)}><Icon name="lyrics" />Показать текст песни</button>}
          <button className="btn sec sm" onClick={() => go('/karaoke/' + encodeURIComponent(song.id))}><Icon name="karaoke" />Караоке</button>
          <button className="btn sec sm" onClick={() => go('/songs')}>← Все песни</button>
        </div>
      </div>

      {allDone && (
        <div className="note ok">
          <Icon name="party" />Песня пройдена! Средняя точность {Math.round((stats.avg ?? 0) * 100)}%. Можно пройти её заново
          (кнопка «Сбросить прогресс» в списке песен) или добавить новую.
        </div>
      )}

      <div className={'grid dict-grid' + (lyricsOpen ? '' : ' solo')}>
        <div>
          <SegmentPlayer ref={playerRef} song={song} />

          <div className="timeline">
            {song.lines.map((_, i) => {
              const p = song.progress?.[i] || {};
              const cls = i === idx ? 'cur' : p.solved ? 'done' : p.revealed ? 'shown' : '';
              return (
                <button key={i} className={cls} onClick={() => setIdx(i)} title={`Строка ${i + 1}`}>
                  {i + 1}
                </button>
              );
            })}
          </div>

          <div className="row">
            <button className="btn" onClick={() => play()}><Icon name="play" />Слушать строку</button>
            {RATES.map((r) => (
              <button key={r} className={'btn sec' + (rate === r ? ' on' : '')} onClick={() => changeRate(r)}>
                {r === 1 ? '1x' : r === 0.75 ? <><Icon name="turtle" />0.75x</> : <><Icon name="snail" />0.5x</>}
              </button>
            ))}
            <span className="muted">Esc — повторить</span>
          </div>

          <div className="card" style={{ marginTop: 16 }}>
            <h3>Шаг 1. Напишите хангылем, что слышите</h3>
            {byWords && !finished ? (
              <>
                <WordSteps line={line.ko} onDone={wordsDone} playLine={() => play()} />
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn sec sm" onClick={() => setByWords(false)}>← Писать строку целиком</button>
                  <span className="muted">Слова озвучивает синтез речи: в клипе они могут звучать иначе.</span>
                </div>
              </>
            ) : (<>
            <input
              ref={inputRef}
              className="big-input"
              lang="ko"
              value={input}
              disabled={finished}
              onChange={(e) => { setInput(e.target.value); }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); check(); }
              }}
              placeholder="переключите раскладку (Win + Пробел) и печатайте…"
            />
            <LayoutHint value={input} />
            <div className="row" style={{ marginTop: 10 }}>
              {!finished ? (
                <>
                  <button className="btn" onClick={check}>Проверить (Enter)</button>
                  <button className="btn sec" onClick={hint}><Icon name="bulb" />Подсказать слог</button>
                  <button className="btn sec" onClick={reveal}><Icon name="eye" />Показать ответ</button>
                  <button className="btn sec" onClick={() => setByWords(true)} title="Трудная строка? Запишите её по одному слову"><Icon name="lyrics" />По словам</button>
                  {hints > 0 && <span className="muted">подсказок: {hints}</span>}
                  <button className="btn sec sm kb-toggle" onClick={toggleKb} title="Клавиатура под полем ввода"><Icon name="keyboard" />{showKb ? 'Скрыть клавиатуру' : 'Клавиатура'}</button>
                </>
              ) : (
                <>
                  <span className={prog.solved ? 'ok-msg' : 'muted'}>
                    <Icon name={prog.solved ? 'ok' : 'eye'} />{prog.solved ? (prog.words ? 'Строка записана по словам' : 'Строка записана верно') : 'Ответ показан'}
                    {prog.best != null && ` · лучшая точность ${Math.round(prog.best * 100)}%`}
                  </span>
                  {idx < song.lines.length - 1 && <button className="btn" onClick={next}>Следующая строка →</button>}
                </>
              )}
            </div>
            {showKb && !finished && <LiveKeyboard target={line.ko} input={input} inputRef={inputRef} judge={false} />}
            </>)}
            {result && !finished && !byWords && (
              <>
                <div className="acc">Точность: <b>{Math.round(result.accuracy * 100)}%</b></div>
                {phonetic && (
                  <div className="note info" style={{ margin: '8px 0' }}>
                    <Icon name="reading" />Вы записали так, как строка <b>звучит</b>, а пишется она иначе. Это правила чтения:
                    например, 별이 читается [벼리]. <a href="#/reading">Подробнее о правилах</a>
                  </div>
                )}
                <DiffView result={result} />
                <div className="muted">Исправьте ошибки и проверьте снова. Наведите на слог, чтобы увидеть свой вариант.</div>
              </>
            )}
            {caught.length > 0 && (
              <div className="note info mistakes-note">
                <Icon name="target" />
                <span>
                  {caught.map((c, i) => <span key={c.word}>{i > 0 && ', '}<b className="ko-word">{c.ko}</b>{c.action === 'back' && ' (уже в карточках, вернётся сегодня)'}</span>)}
                  {' '}— ошибка уже {MISTAKE_LIMIT}-й раз, {caught.some((c) => c.action === 'added') ? 'слово добавлено в колоду' : 'слово отправлено на повтор'}{' '}
                  <a href="#/cards/mistakes">«Мои ошибки»</a>.
                </span>
              </div>
            )}
            {finished && (
              <>
              <div className="keys-line">
                <b>Как набрать:</b>{' '}
                {line.ko.split(/\s+/).map((w, i) => (
                  <span key={i} className="word-keys">
                    {w} <span className="kbd-seq">{keysFor(w.replace(/[^가-힣]/g, '')).join(' ')}</span>
                  </span>
                ))}
              </div>
              <ReadingLine text={line.ko} />
              <div style={{ marginTop: 10 }}><SpeakCheck target={line.ko} label="Произнести строку" /></div>
              </>
            )}
          </div>

          {finished && (
            <div className="card" style={{ marginTop: 16 }}>
              <h3>Шаг 2. Переведите строку</h3>
              <div className="grid g2">
                <div>
                  <div className="muted"><span className="lang">RU</span>Русский</div>
                  <textarea rows={2} value={ru} onChange={(e) => setRu(e.target.value)} onBlur={saveTranslation} placeholder="ваш перевод…" />
                </div>
                <div>
                  <div className="muted"><span className="lang">EN</span>English</div>
                  <textarea rows={2} value={en} onChange={(e) => setEn(e.target.value)} onBlur={saveTranslation} placeholder="your translation…" />
                </div>
              </div>
              {(line.ru || line.en) && (
                <div className="row" style={{ marginTop: 10 }}>
                  <button className="btn sec" onClick={() => { saveTranslation(); setShowRef(!showRef); }}>
                    {showRef ? 'Скрыть эталон' : 'Сверить с эталоном из текста песни'}
                  </button>
                </div>
              )}
              {showRef && (
                <div className="card inner">
                  {line.ru && <div><span className="lang">RU</span>{line.ru}</div>}
                  {line.en && <div><span className="lang">EN</span>{line.en}</div>}
                </div>
              )}
              <AiPanel song={song} idx={idx} ru={ru} en={en} onSaveTranslation={saveTranslation} />
            </div>
          )}
        </div>

        {lyricsOpen && (
          <div className="card lyrics-card">
            <div className="lyrics-head">
              <h3>Текст песни</h3>
              <button className="btn sec xs" onClick={() => toggleLyrics(false)} title="Скрыть текст: больше места для плеера"><Icon name="hide" />Скрыть</button>
            </div>
            <div className="muted" style={{ margin: '4px 0 8px' }}>Непройденные строки скрыты</div>
            <div className="lyrics-list" ref={listRef}>
              {song.lines.map((l, i) => {
                const p = song.progress?.[i] || {};
                const open = p.solved || p.revealed;
                return (
                  <div key={i} data-i={i} className={'lyric' + (i === idx ? ' active' : '') + (open ? '' : ' hidden')} onClick={() => setIdx(i)}>
                    <span className="t">{song.source === 'youtube' ? fmtTime(l.start) : i + 1}</span>
                    <span className="k">{open ? l.ko : i === idx ? '▶ ? ? ?' : l.ko.replace(/[^\s]/g, '•')}</span>
                    {p.solved && <span className="ok-dot"><Icon name="check" solo /></span>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
      <div style={{ marginTop: 16 }}><SongWords song={song} /></div>
    </>
  );
}
