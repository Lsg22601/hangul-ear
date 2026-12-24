import { useEffect, useMemo, useRef, useState } from 'react';
import {
  useStore, getState, addCards, updateCard, deleteCard, deleteCards, gradeCard, setCardSettings,
  newLeftToday, todayCardStats, cardKey,
} from '../lib/storage';
import { pickNext, queueCounts, previewLabel, statusText, fmtInterval } from '../lib/srs';
import { compareLine } from '../lib/compare';
import { keysFor } from '../lib/hangul';
import { speak } from '../lib/tts';
import DiffView from '../components/DiffView';
import TopicDecks from '../components/TopicDecks';
import { LayoutHint } from '../components/KoSetup';
import Icon from '../components/Icon';
import { ask } from '../components/Dialog';
import SpeakCheck from '../components/SpeakCheck';
import { useAiSettings, hasKey } from '../lib/aiSettings';
import { familiesOf } from '../data/families';
import { go } from '../router';

const GRADES = [
  [1, 'Забыл', 'again'],
  [2, 'Трудно', 'hard'],
  [3, 'Хорошо', 'good'],
  [4, 'Легко', 'easy'],
];

export default function Cards({ param }) {
  const s = useStore();
  const cards = s.cards || [];
  const cfg = s.cardSettings;
  const [now, setNow] = useState(Date.now());
  // #/cards/review — сразу к повторению (так открывает «Тренировка дня»)
  const [reviewing, setReviewing] = useState(param === 'review');
  const fromToday = param === 'review';
  const [editing, setEditing] = useState(null); // null | card

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const newLeft = newLeftToday(s);
  const q = queueCounts(cards, newLeft, now);
  const today = todayCardStats(s);

  if (reviewing) return <Review onExit={() => { if (fromToday) return go('/today'); setReviewing(false); setNow(Date.now()); }} />;

  return (
    <>
      <h1>Карточки слов</h1>
      <p className="sub">Интервальное повторение: слово возвращается тогда, когда вы начинаете его забывать.</p>

      <div className="grid g3">
        <div className="card">
          <div className="muted">К повторению сейчас</div>
          <div className="big">{q.due}</div>
          <div className="muted">новых {q.newToday} · повторить {q.review} · изучаются {q.learning}</div>
        </div>
        <div className="card">
          <div className="muted">Всего слов</div>
          <div className="big">{cards.length}</div>
          <div className="muted">выучено (интервал от 21 дня): {q.mature}</div>
        </div>
        <div className="card">
          <div className="muted">Сегодня</div>
          <div className="big">{today.reviews}</div>
          <div className="muted">ответов · новых слов начато {today.new} из {cfg.newPerDay}</div>
        </div>
      </div>

      <div className="card" style={{ marginTop: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <div className="row">
            <button className="btn" disabled={q.due === 0 && !q.upcoming} onClick={() => setReviewing(true)}>
              {(q.due > 0 || q.upcoming) && <Icon name="play" />}{q.due > 0 ? `Начать повторение (${q.due})` : q.upcoming ? 'Повторить изучаемые заранее' : 'На сегодня всё повторено'}
            </button>
            {q.due === 0 && q.upcoming && <span className="muted">следующая через {fmtInterval(q.upcoming - now)}</span>}
            {q.due === 0 && !q.upcoming && cards.length > 0 && <span className="muted"><Icon name="party" />Приходите завтра</span>}
          </div>
          <div className="row">
            <span className="muted">Режим:</span>
            {[['recognize', '한 → перевод'], ['type', 'перевод → 한'], ['listen', 'на слух'], ['mix', 'вперемешку']].map(([v, t]) => (
              <button key={v} className={'chip' + (cfg.mode === v ? ' on' : '')} onClick={() => setCardSettings({ mode: v })}>{t}</button>
            ))}
          </div>
        </div>
        <div className="row" style={{ marginTop: 12 }}>
          <label className="muted">Новых слов в день:
            <select className="sel" value={cfg.newPerDay} onChange={(e) => setCardSettings({ newPerDay: Number(e.target.value) })}>
              {[5, 10, 15, 20, 30, 50].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="chip">
            <input type="checkbox" checked={cfg.autoplay} onChange={(e) => setCardSettings({ autoplay: e.target.checked })} /> <Icon name="speaker" />озвучивать слово
          </label>
        </div>
      </div>

      {cards.length === 0 && (
        <div className="note info" style={{ marginTop: 16 }}>
          Карточек пока нет. Начните с темы <b><Icon name="star" />Самые частые</b> ниже, выберите любые другие темы, добавьте слово вручную
          или откройте <a href="#/dictation">диктант</a>: после ИИ-разбора строки слова добавляются одной кнопкой.
        </div>
      )}

      <QuickAdd />

      <TopicDecks cards={cards} newPerDay={cfg.newPerDay} />

      {editing && <CardForm key={editing.id} initial={editing} onDone={() => setEditing(null)} />}

      {cards.length > 0 && <CardList cards={cards} now={now} startGroup={param === 'mistakes' ? 'mistakes' : 'all'} onEdit={(c) => { setEditing(c); setTimeout(() => document.getElementById('card-edit')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 50); }} />}
    </>
  );
}

/* ---------- Повторение ---------- */

const hashId = (id) => [...(id || '')].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
const MIX = ['recognize', 'type', 'listen'];

function Review({ onExit }) {
  const s = useStore();
  const cfg = s.cardSettings;
  const [ahead, setAhead] = useState(false);
  const [curId, setCurId] = useState(null);
  const [revealed, setRevealed] = useState(false);
  const [input, setInput] = useState('');
  const [result, setResult] = useState(null);
  const [done, setDone] = useState(0);
  const [started, setStarted] = useState(false);
  const inputRef = useRef(null);

  const card = s.cards.find((c) => c.id === curId) || null;
  const mode = cfg.mode === 'mix' ? MIX[hashId(curId) % 3] : cfg.mode;
  const q = queueCounts(s.cards, newLeftToday(s));

  const advance = (aheadFlag = ahead, skipId = null) => {
    const st = getState();
    const n = pickNext(st.cards, newLeftToday(st), Date.now(), aheadFlag, skipId);
    setCurId(n?.id || null);
    setRevealed(false);
    setInput('');
    setResult(null);
  };

  useEffect(() => {
    advance(false);
    setStarted(true);
  }, []);

  useEffect(() => {
    if (!card) return;
    if (mode === 'recognize' && cfg.autoplay) speak(card.ko);
    if (mode === 'listen') speak(card.ko);
    if (mode === 'type' || mode === 'listen') setTimeout(() => inputRef.current?.focus(), 50);
  }, [curId]);

  const reveal = () => {
    setRevealed(true);
    if (mode !== 'recognize' || !cfg.autoplay) speak(card.ko);
  };

  const check = () => {
    if (!input.trim()) return reveal();
    setResult(compareLine(card.ko, input));
    setRevealed(true);
    speak(card.ko);
    inputRef.current?.blur();
  };

  const grade = (g) => {
    const id = card.id;
    gradeCard(id, g);
    setDone((x) => x + 1);
    // В режиме «заранее» не показываем ту же карточку сразу снова
    advance(ahead, ahead ? id : null);
  };

  const recommended = result ? (result.perfect ? 3 : result.accuracy >= 0.6 ? 2 : 1) : null;

  useEffect(() => {
    const onKey = (e) => {
      if (!card || e.target.closest?.('input, textarea, select')) return;
      if (!revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); reveal(); return; }
      if (revealed && ['1', '2', '3', '4'].includes(e.key)) { e.preventDefault(); grade(Number(e.key)); }
      if (revealed && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); grade(recommended || 3); }
      if (e.key === 'r' || e.key === 'к') speak(card.ko);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!started) return null;

  if (!card) {
    return (
      <div className="card review-done">
        <div className="big"><Icon name="party" size={64} solo /></div>
        <h2>{done > 0 ? `Готово! Ответов за занятие: ${done}` : 'Сейчас повторять нечего'}</h2>
        {q.upcoming ? (
          <>
            <div className="muted">Следующая изучаемая карточка через {fmtInterval(q.upcoming - Date.now())}.</div>
            <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
              <button className="btn" onClick={() => { setAhead(true); advance(true); }}>Продолжить сейчас</button>
              <button className="btn sec" onClick={onExit}>К списку карточек</button>
            </div>
          </>
        ) : (
          <>
            <div className="muted">Новые повторения появятся завтра. Можно добавить новые слова из песен.</div>
            <div className="row" style={{ justifyContent: 'center', marginTop: 12 }}>
              <button className="btn" onClick={onExit}>К списку карточек</button>
              <button className="btn sec" onClick={() => go('/dictation')}><Icon name="headphones" />К диктанту</button>
            </div>
          </>
        )}
      </div>
    );
  }

  const isNew = card.srs.state === 'new';

  return (
    <>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h1>Повторение</h1>
        <div className="row">
          <span className="muted">новых {q.newToday} · повторить {q.review} · изучаются {q.learning} · ответов {done}</span>
          <button className="btn sec sm" onClick={onExit}><Icon name="close" />Закончить</button>
        </div>
      </div>

      <div className={"card flashcard fc-anim" + (revealed ? " fc-flipped" : "")} key={curId + (revealed ? "-back" : "-front")}>
        <div className="fc-tags">
          {isNew && <span className="tag v2">новое слово</span>}
          {card.srs.state === 'relearning' && <span className="tag warn-tag">забытое</span>}
          <span className="muted">{mode === 'recognize' ? 'Вспомните перевод' : mode === 'listen' ? 'Напишите, что слышите' : 'Напишите по-корейски'}</span>
        </div>

        {mode === 'recognize' ? (
          <div className="fc-front">
            <div className="fc-ko">{card.ko}</div>
            <button className="btn sec sm" onClick={() => speak(card.ko)}><Icon name="speaker" />Послушать (R)</button>
          </div>
        ) : (
          <div className="fc-front">
            {mode === 'listen' ? (
              <>
                <button className="speak-btn" onClick={() => { speak(card.ko); inputRef.current?.focus(); }} title="Послушать ещё раз"><Icon name="speaker" plain solo /></button>
                <div className="muted">Послушайте и напишите слово хангылем. Esc — послушать ещё раз.</div>
              </>
            ) : (
              <>
                <div className="fc-ru">{card.ru || card.en}</div>
                {card.ru && card.en && <div className="muted">{card.en}</div>}
              </>
            )}
            <input
              ref={inputRef}
              className="big-input fc-input"
              lang="ko"
              value={input}
              disabled={revealed}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); check(); }
                if (e.key === 'Escape') { e.preventDefault(); speak(card.ko); }
              }}
              placeholder={mode === 'listen' ? 'что вы слышите…' : 'печатайте на корейской раскладке…'}
            />
            <LayoutHint value={input} />
          </div>
        )}

        {!revealed ? (
          <div className="row" style={{ justifyContent: 'center', marginTop: 18 }}>
            <button className="btn" onClick={mode === 'recognize' ? reveal : check}>
              {mode !== 'recognize' ? 'Проверить (Enter)' : 'Показать ответ (пробел)'}
            </button>
          </div>
        ) : (
          <>
            <div className="fc-back">
              {mode !== 'recognize' && (
                <>
                  {result && !result.perfect && <DiffView result={result} maxNotes={3} />}
                  {result?.perfect && <div className="ok-msg"><Icon name="ok" />Верно!</div>}
                  <div className="fc-ko small">{card.ko} <button className="btn sec sm" onClick={() => speak(card.ko)}><Icon name="speaker" solo /></button></div>
                </>
              )}
              {card.pron && <div className="muted">[{card.pron}]</div>}
              {mode !== 'type' && (
                <>
                  <div className="fc-ru">{card.ru}</div>
                  {card.en && <div className="muted">{card.en}</div>}
                </>
              )}
              <div className="fc-speak"><SpeakCheck target={card.ko} compact /></div>
              <div className="kbd-line"><Icon name="keyboard" /><span className="kbd-seq">{keysFor(card.ko.replace(/[^가-힣]/g, '')).join(' ')}</span></div>
              {card.example && (
                <div className="fc-ex">
                  <span className="ko-ex" onClick={() => speak(card.example)} title="Послушать"><Icon name="speaker" />{card.example}</span>
                  {card.exampleRu && <div className="muted">{card.exampleRu}</div>}
                </div>
              )}
              {card.note && <div className="muted">{card.note}</div>}
              {familiesOf(cardKey(card.ko)).length > 0 && (
                <div className="fc-family"><span className="muted">Семья слов:</span>
                  {familiesOf(cardKey(card.ko)).map((f) => <span key={f.id} className="tag"><b className="ko-word">{f.ko}</b> {f.ru}: {f.words.filter((w) => w !== cardKey(card.ko)).slice(0, 3).join(', ')}</span>)}
                </div>
              )}
            </div>
            <div className="grades">
              {GRADES.map(([g, label, cls]) => (
                <button key={g} className={`grade ${cls}` + (recommended === g ? ' rec' : '')} onClick={() => grade(g)}>
                  <b>{label}</b>
                  <small>{previewLabel(card.srs, g)}</small>
                  <kbd>{g}</kbd>
                </button>
              ))}
            </div>
            <div className="muted" style={{ textAlign: 'center', marginTop: 8 }}>
              Клавиши 1–4 или пробел ({recommended ? 'рекомендованная оценка' : '«Хорошо»'})
            </div>
          </>
        )}
      </div>
    </>
  );
}

/* ---------- Быстрое добавление ---------- */

const HANGUL = /[가-힯ㄱ-ㆎ]/;
const EMPTY = { ko: '', ru: '', en: '', pron: '', example: '', exampleRu: '', note: '' };

function QuickAdd() {
  const s = useStore();
  const ai = useAiSettings();
  const keyOk = hasKey(ai);
  const [text, setText] = useState('');
  const [ru, setRu] = useState('');
  const [found, setFound] = useState(null); // [{ko, ru, ...}] — варианты от ИИ
  const [pick, setPick] = useState(0);
  const [draft, setDraft] = useState(null); // редактируемая карточка из варианта
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [added, setAdded] = useState('');
  const [more, setMore] = useState(false);
  const inputRef = useRef(null);

  const inDeck = (ko) => s.cards.some((c) => cardKey(c.ko) === cardKey(ko));
  const isKo = HANGUL.test(text);

  const reset = () => {
    setText(''); setRu(''); setFound(null); setDraft(null); setPick(0); setErr(null); setMore(false);
    setTimeout(() => inputRef.current?.focus(), 0);
  };

  const lookup = async () => {
    const t = text.trim();
    if (!t) return;
    setBusy(true); setErr(null); setAdded('');
    try {
      const { lookupWord } = await import('../lib/aiIndex');
      const list = await lookupWord(t);
      if (!list.length) throw new Error('ИИ не смог подобрать слово. Проверьте написание.');
      setFound(list); setPick(0); setDraft({ ...EMPTY, ...list[0] });
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const choose = (i) => { setPick(i); setDraft({ ...EMPTY, ...found[i] }); };

  const save = (card) => {
    if (!card.ko.trim() || !(card.ru.trim() || card.en.trim())) return;
    if (inDeck(card.ko)) { setErr(`«${card.ko}» уже есть в колоде.`); return; }
    addCards([card]);
    setAdded(`Добавлено: ${card.ko} — ${card.ru || card.en}`);
    reset();
  };

  // Без ИИ: корейское слово + перевод
  const manual = { ...EMPTY, ko: text.trim(), ru: ru.trim() };
  const manualOk = isKo && ru.trim() && !inDeck(text);

  const submit = () => {
    if (draft) return save(draft);
    if (keyOk) return lookup();
    if (manualOk) return save(manual);
  };

  const set = (k) => (e) => setDraft({ ...draft, [k]: e.target.value });

  return (
    <div className="card quick-add" style={{ marginTop: 16 }}>
      <h3><Icon name="plus" />Добавить слово</h3>
      <div className="row">
        <input
          ref={inputRef}
          type="text"
          className="qa-input"
          value={text}
          disabled={!!draft}
          onChange={(e) => { setText(e.target.value); setErr(null); setAdded(''); }}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); submit(); } }}
          placeholder={keyOk ? 'слово по-корейски или по-русски: 사랑, «любовь»' : 'слово по-корейски, например 사랑'}
        />
        {!keyOk && (
          <input type="text" className="qa-input" style={{ maxWidth: 260 }} value={ru}
            onChange={(e) => setRu(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }}
            placeholder="перевод" />
        )}
        {!draft && (keyOk
          ? <button className="btn ai-btn" disabled={busy || !text.trim()} onClick={lookup}>{busy ? 'Ищу…' : <><Icon name="sparkles" />Найти</>}</button>
          : <button className="btn" disabled={!manualOk} onClick={() => save(manual)}>Добавить</button>)}
      </div>

      {!draft && (
        <div className="muted" style={{ marginTop: 6 }}>
          {keyOk
            ? 'Нажмите Enter: ИИ заполнит перевод, произношение и пример, вам останется проверить.'
            : <>Впишите слово и перевод, затем Enter. С ключом ИИ хватит одного слова, остальное заполнится само (<a href="#/settings">Настройки</a>).</>}
          {!keyOk && text.trim() && !isKo && <div className="warn">Без ИИ слово нужно вписать по-корейски.</div>}
          {text.trim() && isKo && inDeck(text) && <div className="warn">Это слово уже есть в колоде.</div>}
        </div>
      )}

      {draft && (
        <div className="qa-result">
          {found.length > 1 && (
            <div className="row" style={{ gap: 6, marginBottom: 8 }}>
              <span className="muted">Варианты:</span>
              {found.map((w, i) => (
                <button key={w.ko + i} className={'chip' + (i === pick ? ' on' : '')} onClick={() => choose(i)}>{w.ko} · {w.ru}</button>
              ))}
            </div>
          )}
          <div className="qa-card">
            <div className="qa-main">
              <span className="qa-ko" onClick={() => speak(draft.ko)} title="Послушать">{draft.ko}</span>
              {draft.pron && <span className="muted">[{draft.pron}]</span>}
              <button className="btn sec xs" onClick={() => speak(draft.ko)}><Icon name="speaker" solo /></button>
            </div>
            <input type="text" className="qa-ru" value={draft.ru} onChange={set('ru')} placeholder="перевод" autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); save(draft); } else if (e.key === 'Escape') reset(); }} />
            {draft.en && <div className="muted">{draft.en}</div>}
            {draft.example && <div className="muted" style={{ marginTop: 4 }}>{draft.example}{draft.exampleRu ? ` — ${draft.exampleRu}` : ''}</div>}
            {more && (
              <div className="grid g2 form" style={{ marginTop: 6 }}>
                <label>По-корейски<input type="text" lang="ko" value={draft.ko} onChange={set('ko')} /></label>
                <label>Произношение<input type="text" value={draft.pron} onChange={set('pron')} /></label>
                <label>Английский<input type="text" value={draft.en} onChange={set('en')} /></label>
                <label>Заметка<input type="text" value={draft.note} onChange={set('note')} /></label>
                <label>Пример<input type="text" lang="ko" value={draft.example} onChange={set('example')} /></label>
                <label>Перевод примера<input type="text" value={draft.exampleRu} onChange={set('exampleRu')} /></label>
              </div>
            )}
          </div>
          {inDeck(draft.ko) && <div className="warn" style={{ marginTop: 6, fontSize: 13 }}>«{draft.ko}» уже есть в колоде.</div>}
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" disabled={inDeck(draft.ko) || !draft.ko.trim() || !(draft.ru.trim() || draft.en.trim())} onClick={() => save(draft)}>Добавить · Enter</button>
            <button className="btn sec" onClick={reset}>Отмена</button>
            {!more && <button className="btn sec sm" onClick={() => setMore(true)}><Icon name="pencil" />Поправить детали</button>}
          </div>
        </div>
      )}

      {err && <div className="bad" style={{ marginTop: 8, fontSize: 14 }}>{err}</div>}
      {added && <div className="ok-msg" style={{ marginTop: 8 }}><Icon name="ok" />{added}</div>}
    </div>
  );
}

/* ---------- Редактирование ---------- */

function CardForm({ initial, onDone }) {
  const [f, setF] = useState({
    ko: initial?.ko || '', ru: initial?.ru || '', en: initial?.en || '', pron: initial?.pron || '',
    example: initial?.example || '', exampleRu: initial?.exampleRu || '', note: initial?.note || '',
  });
  const s = useStore();
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const dup = !initial && s.cards.some((c) => cardKey(c.ko) === cardKey(f.ko));
  const ok = f.ko.trim() && (f.ru.trim() || f.en.trim()) && !dup;

  const save = () => {
    if (!ok) return;
    if (initial) updateCard(initial.id, { ...f, ko: cardKey(f.ko) });
    else addCards([f]);
    onDone();
  };

  return (
    <div className="card form" id="card-edit" style={{ marginTop: 16 }}>
      <h3>{initial ? 'Изменить карточку' : 'Новая карточка'}</h3>
      <div className="grid g2">
        <label>Слово по-корейски *
          <input type="text" lang="ko" value={f.ko} onChange={set('ko')} placeholder="사랑" />
          {dup && <small className="warn">Такое слово уже есть</small>}
        </label>
        <label>Произношение
          <input type="text" value={f.pron} onChange={set('pron')} placeholder="саран" />
        </label>
        <label>Перевод на русский *
          <input type="text" value={f.ru} onChange={set('ru')} placeholder="любовь" />
        </label>
        <label>Перевод на английский
          <input type="text" value={f.en} onChange={set('en')} placeholder="love" />
        </label>
        <label>Пример
          <input type="text" lang="ko" value={f.example} onChange={set('example')} placeholder="너를 사랑해" />
        </label>
        <label>Перевод примера
          <input type="text" value={f.exampleRu} onChange={set('exampleRu')} placeholder="Я люблю тебя" />
        </label>
      </div>
      <label>Заметка
        <input type="text" value={f.note} onChange={set('note')} placeholder="грамматика, ассоциация…" />
      </label>
      <div className="row" style={{ marginTop: 12 }}>
        <button className="btn" disabled={!ok} onClick={save}>{initial ? 'Сохранить' : 'Добавить'}</button>
        <button className="btn sec" onClick={onDone}>Отмена</button>
        {f.ko.trim() && <button className="btn sec" onClick={() => speak(f.ko)}><Icon name="speaker" solo /></button>}
      </div>
    </div>
  );
}

/* ---------- Список ---------- */

function sourceLabel(src) {
  if (src === 'starter') return <><Icon name="star" />самые частые</>;
  if (src?.mistakes) return <><Icon name="target" />ошибки · {src.songTitle}</>;
  if (src?.songTitle) return <><Icon name="music" />{src.songTitle}</>;
  if (src?.topicName) return <><Icon name={src.ai ? 'sparkles' : 'books'} />{src.topicName}</>;
  return 'вручную';
}

function CardList({ cards, now, onEdit, startGroup = 'all' }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [group, setGroup] = useState(startGroup);
  const boxRef = useRef(null);
  useEffect(() => { if (startGroup !== 'all') setTimeout(() => boxRef.current?.scrollIntoView({ behavior: 'smooth' }), 100); }, []);
  const groups = useMemo(() => cardGroups(cards), [cards]);
  const cur = groups.find((g) => g.key === group);
  // тема удалена целиком — возвращаемся ко всем словам
  useEffect(() => { if (group !== 'all' && !cur) setGroup('all'); }, [group, cur]);
  const list = useMemo(() => {
    const qq = query.trim().toLowerCase();
    return cards
      .filter((c) => group === 'all' || groupOf(c).key === group)
      .filter((c) => filter === 'all' || (filter === 'new' ? c.srs.state === 'new' : filter === 'learning' ? c.srs.state !== 'new' && c.srs.state !== 'review' : c.srs.state === 'review'))
      .filter((c) => !qq || [c.ko, c.ru, c.en, c.pron].some((x) => (x || '').toLowerCase().includes(qq)))
      .sort((a, b) => b.created - a.created);
  }, [cards, query, filter, group]);

  return (
    <div className="card" style={{ marginTop: 16 }} ref={boxRef}>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}>{cur ? <>{cur.icon}{cur.label} ({cur.ids.length})</> : `Все слова (${cards.length})`}</h3>
        <div className="row">
          {[['all', 'все'], ['new', 'новые'], ['learning', 'изучаются'], ['review', 'на повторении']].map(([v, t]) => (
            <button key={v} className={'chip' + (filter === v ? ' on' : '')} onClick={() => setFilter(v)}>{t}</button>
          ))}
          <input type="text" style={{ width: 180, marginTop: 0 }} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="поиск" />
        </div>
      </div>
      {groups.length > 0 && (
        <div className="topic-filter">
          <span className="muted">Темы:</span>
          <button className={'chip' + (group === 'all' ? ' on' : '')} onClick={() => setGroup('all')}>все <small>{cards.length}</small></button>
          {groups.map((g) => (
            <button key={g.key} className={'chip' + (group === g.key ? ' on' : '')} onClick={() => setGroup(g.key)}>{g.icon}{g.label} <small>{g.ids.length}</small></button>
          ))}
        </div>
      )}
      {cur && (
        <div className="topic-del">
          <span className="muted">В теме «{cur.label}» {cur.ids.length} {plural(cur.ids.length, ['слово', 'слова', 'слов'])}{cur.learned ? `, из них на повторении ${cur.learned}` : ''}.</span>
          <button className="btn sm sec danger" onClick={() => removeGroup(cur)}><Icon name="trash" />Удалить всю тему</button>
        </div>
      )}
      <table style={{ marginTop: 10 }}>
        <thead><tr><th>Слово</th><th>Перевод</th><th>Откуда</th><th>Статус</th><th></th></tr></thead>
        <tbody>
          {list.map((c) => (
            <tr key={c.id}>
              <td>
                <b className="ko-word" style={{ cursor: 'pointer' }} onClick={() => speak(c.ko)} title="Послушать">{c.ko}</b>
                {c.pron && <div className="muted">[{c.pron}]</div>}
              </td>
              <td>{c.ru}<div className="muted">{c.en}</div></td>
              <td className="muted">{sourceLabel(c.source)}</td>
              <td className="muted">{statusText(c.srs, now)}{c.srs.lapses > 0 && <div>забыто: {c.srs.lapses}</div>}</td>
              <td className="actions">
                <button className="btn sm sec" onClick={() => onEdit(c)}><Icon name="pencil" solo /></button>
                <button className="btn sm sec danger" onClick={async () => (await ask({ title: `Удалить «${c.ko}»?`, text: [c.ru, c.srs.state !== 'new' && 'Прогресс повторения по этому слову пропадёт.'], ok: 'Удалить', danger: true })) && deleteCard(c.id)}><Icon name="trash" solo /></button>
              </td>
            </tr>
          ))}
          {list.length === 0 && <tr><td colSpan={5} className="muted">Ничего не найдено</td></tr>}
        </tbody>
      </table>
    </div>
  );
}

/* ---------- Темы в колоде ---------- */

/** Откуда карточка: тема (встроенная или от ИИ), песня, «самые частые» или вручную */
function groupOf(c) {
  const s = c.source;
  if (s === 'starter') return { key: 'starter', label: 'самые частые', icon: <Icon name="star" /> };
  if (s?.mistakes) return { key: 'mistakes', label: 'Мои ошибки', icon: <Icon name="target" /> };
  if (s?.songId || s?.songTitle) return { key: 'song:' + (s.songId || s.songTitle), label: s.songTitle || 'песня', icon: <Icon name="music" /> };
  if (s?.topicName) return { key: 'topic:' + (s.topic && s.topic !== 'custom' ? s.topic : s.topicName), label: s.topicName, icon: <Icon name={s.ai ? 'sparkles' : 'books'} /> };
  return { key: 'manual', label: 'добавлены вручную', icon: <Icon name="pencil" /> };
}

function cardGroups(cards) {
  const map = new Map();
  for (const c of cards) {
    const g = groupOf(c);
    if (!map.has(g.key)) map.set(g.key, { ...g, ids: [], learned: 0 });
    const e = map.get(g.key);
    e.ids.push(c.id);
    if (c.srs?.state !== 'new') e.learned++;
  }
  return [...map.values()].sort((a, b) => b.ids.length - a.ids.length);
}

const plural = (n, [one, few, many]) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};

async function removeGroup(g) {
  const n = g.ids.length;
  const warn = g.learned ? ` Прогресс по ${g.learned} ${plural(g.learned, ['слову', 'словам', 'словам'])}, которые вы уже учите, тоже пропадёт.` : '';
  if (!(await ask({
    title: `Удалить тему «${g.label}»?`,
    text: [`Из карточек пропадут ${n} ${plural(n, ['слово', 'слова', 'слов'])}.${warn}`, 'Тему можно будет добавить снова, но учить её придётся заново.'],
    ok: 'Удалить', danger: true,
  }))) return;
  deleteCards(g.ids);
}
