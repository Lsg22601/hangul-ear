// «Диалог с ИИ»: разговор по ситуации на своём уровне, в конце — разбор ошибок и слова для карточек.
import { useEffect, useRef, useState } from 'react';
import { TALKS, talkById, MAX_TURNS, MAX_CHARS } from '../data/talks';
import { LEVELS } from '../data/levels';
import { useStore, startTalk, addTalkTurn, finishTalk, addCards, cardKey } from '../lib/storage';
import { useAiSettings, hasKey, modelLabel, PROVIDERS } from '../lib/aiSettings';
import { speak, stopSpeak } from '../lib/tts';
import { confetti } from '../lib/confetti';
import { LayoutHint } from '../components/KoSetup';
import Icon from '../components/Icon';
import { go } from '../router';

const MIN_FOR_REVIEW = 2; // со скольких реплик есть что разбирать
const VOICE_KEY = 'hangul-ear-talk-voice';

export default function Talk({ param }) {
  const talk = param && talkById(param);
  return talk ? <TalkPage key={talk.id} talk={talk} /> : <TalkList />;
}

function NoKey() {
  return (
    <div className="card talk-nokey">
      <b><Icon name="key" />Нужен ключ ИИ</b>
      <div className="muted">Добавьте ключ Claude, DeepSeek или Qwen: собеседник отвечает через него, запросы оплачиваются по тарифу провайдера.</div>
      <button className="btn sm" onClick={() => go('/settings')}>Добавить ключ</button>
    </div>
  );
}

function TalkList() {
  const s = useStore();
  const keyOk = hasKey(useAiSettings());
  return (
    <>
      <h1>Диалог с ИИ</h1>
      <p className="sub">Выберите ситуацию и поговорите по-корейски. Ошибки собеседник не исправляет, чтобы не сбивать: разбор будет в конце.</p>
      {!keyOk && <NoKey />}
      <div className="lesson-grid">
        {TALKS.map((t) => {
          const r = s.talks?.[t.id];
          return (
            <a key={t.id} className={'card lesson-tile talk-tile' + (r?.n ? ' done' : '')} href={'#/talk/' + t.id}>
              <div className="lesson-num"><Icon name={t.icon} solo /></div>
              <div style={{ minWidth: 0, flex: 1 }}>
                <b>{t.title}</b>
                <div className="muted">{t.about}</div>
                <div className="lesson-meta">
                  <span className={'pill ko-word lvl-pill l' + t.level}>от {t.level}급</span>
                  {r?.draft?.lines.length > 1 && <span className="pill pill-warn">не закончен</span>}
                  {r?.n > 0 && <span className="muted">пройдено раз: {r.n}</span>}
                </div>
              </div>
            </a>
          );
        })}
      </div>
    </>
  );
}

function TalkPage({ talk }) {
  const s = useStore();
  const r = s.talks?.[talk.id];
  const [showLast, setShowLast] = useState(true);
  useEffect(() => () => stopSpeak(), []);

  return (
    <>
      <button className="btn sec sm" onClick={() => go('/talk')}>← Все ситуации</button>
      <h1 style={{ marginTop: 10 }}>{talk.title}</h1>
      <p className="sub">{talk.scene}. Ваш собеседник — {talk.role}.</p>
      {r?.draft ? <Chat key={r.draft.at} talk={talk} draft={r.draft} />
        : r?.last && showLast ? <Review talk={talk} last={r.last} onAgain={() => setShowLast(false)} />
          : <Start talk={talk} onStart={() => setShowLast(true)} />}
    </>
  );
}

function Goals({ talk, done = [] }) {
  return (
    <ul className="talk-goals">
      {talk.goals.map((g, i) => (
        <li key={g} className={done.includes(i) ? 'done' : ''}><Icon name={done.includes(i) ? 'ok' : 'target'} />{g}</li>
      ))}
    </ul>
  );
}

function Phrases({ talk }) {
  return (
    <div className="talk-phrases">
      {talk.phrases.map((p) => (
        <div key={p.ko}>
          {/* в шаблоне «저는 …예요/이에요» озвучивать нечего */}
          {p.ko.includes('…') ? <span className="talk-nosay" /> : <Say text={p.ko} />}
          <span><span className="ko-word" lang="ko">{p.ko}</span><span className="muted">{p.ru}</span></span>
        </div>
      ))}
    </div>
  );
}

const Say = ({ text }) => <button className="btn sec sm" onClick={() => speak(text)} title="Послушать" aria-label="Послушать"><Icon name="speaker" solo /></button>;

function Start({ talk, onStart }) {
  const s = useStore();
  const keyOk = hasKey(useAiSettings());
  const [level, setLevel] = useState(s.level || talk.level);
  return (
    <>
      {!keyOk && <NoKey />}
      <div className="talk-grid">
        <div className="card">
          <h3><Icon name="target2" />Ваши задачи</h3>
          <Goals talk={talk} />
          <h3 style={{ marginTop: 18 }}>Как говорит собеседник</h3>
          <div className="row" style={{ gap: 6 }}>
            {LEVELS.map((l) => (
              <button key={l.n} className={'chip ko-word' + (l.n === level ? ' on' : '')} aria-pressed={l.n === level} onClick={() => setLevel(l.n)}>{l.n}급</button>
            ))}
          </div>
          {level > 4 && <div className="muted" style={{ marginTop: 8 }}>Собеседник говорит не сложнее 4급.</div>}
          <button className="btn" style={{ marginTop: 18 }} disabled={!keyOk} onClick={() => { onStart(); startTalk(talk.id, level, talk.open); }}><Icon name="chat" />Начать разговор</button>
        </div>
        <div className="card">
          <h3><Icon name="bulb" />Пригодится</h3>
          <Phrases talk={talk} />
        </div>
      </div>
    </>
  );
}

function AiError({ error }) {
  if (!error) return null;
  return (
    <div className="bad talk-error" role="alert">
      <Icon name="error" />{error.message}{' '}
      {['no-key', 'auth', 'model', 'perm', 'billing'].includes(error.code) && <a href="#/settings">Открыть настройки</a>}
    </div>
  );
}

function Chat({ talk, draft }) {
  const settings = useAiSettings();
  const [input, setInput] = useState('');
  const [sent, setSent] = useState(''); // реплика, на которую ждём ответ
  const [reviewing, setReviewing] = useState(false);
  const [error, setError] = useState(null);
  const [hints, setHints] = useState(false);
  const [voice, setVoice] = useState(() => localStorage.getItem(VOICE_KEY) !== '0');
  const alive = useRef(true);
  const endRef = useRef(null);
  const inputRef = useRef(null);
  const mine = draft.lines.filter((l) => l.who === 'me').length;
  const ended = draft.ended || mine >= MAX_TURNS;
  const busy = !!sent || reviewing;

  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  useEffect(() => { if (voice && draft.lines.length === 1) speak(draft.lines[0].ko); }, []);
  useEffect(() => { endRef.current?.scrollIntoView({ block: 'nearest' }); }, [draft.lines.length, sent, ended]);

  const toggleVoice = () => {
    localStorage.setItem(VOICE_KEY, voice ? '0' : '1');
    if (voice) stopSpeak();
    setVoice(!voice);
  };

  const send = async () => {
    const text = input.trim();
    if (!text || busy || ended) return;
    setSent(text); setInput(''); setError(null); setHints(false);
    try {
      const { talkTurn } = await import('../lib/aiIndex');
      const turn = await talkTurn({ talk, level: draft.level, lines: draft.lines, text });
      addTalkTurn(talk.id, draft.at, text, turn);
      if (alive.current && voice) speak(turn.ko);
    } catch (e) {
      // реплика возвращается в поле, если там ещё ничего не набрано
      if (alive.current) { setInput((v) => v || text); setError(e); }
    } finally {
      if (alive.current) { setSent(''); setTimeout(() => inputRef.current?.focus(), 0); }
    }
  };

  const review = async () => {
    if (busy) return;
    setReviewing(true); setError(null); stopSpeak();
    try {
      const { talkReview } = await import('../lib/aiIndex');
      const res = await talkReview({ talk, level: draft.level, lines: draft.lines });
      finishTalk(talk.id, draft.at, res);
      if (alive.current && draft.goals.length === talk.goals.length) confetti({ count: 60 });
    } catch (e) {
      if (alive.current) { setError(e); setReviewing(false); }
    }
  };

  if (!hasKey(settings)) return <NoKey />;
  return (
    <div className="talk-grid">
      <div className="card talk-chat">
        <div className="row talk-top">
          <span className="muted">{PROVIDERS[settings.provider].name} · {modelLabel(settings)} · реплика {Math.min(mine + 1, MAX_TURNS)} из {MAX_TURNS}</span>
          <button className={'btn sec sm' + (voice ? ' on' : '')} aria-pressed={voice} onClick={toggleVoice}><Icon name="speaker" />Озвучивать ответы</button>
        </div>
        <div className="talk-log" role="log" aria-live="polite">
          {draft.lines.map((l, i) => <Bubble key={i} line={l} />)}
          {sent && <Bubble line={{ who: 'me', ko: sent }} />}
          {sent && <div className="bubble ai muted">Собеседник печатает…</div>}
          <div ref={endRef} />
        </div>

        {ended ? (
          <div className="note ok"><Icon name="party" />Разговор закончен. Посмотрите, что получилось и что исправить.</div>
        ) : (
          <>
            {hints && draft.hints.length > 0 && (
              <div className="talk-hints">
                {draft.hints.map((h) => <div key={h.ko}><Say text={h.ko} /><span><span className="ko-word" lang="ko">{h.ko}</span><span className="muted">{h.ru}</span></span></div>)}
              </div>
            )}
            <div className="talk-input">
              <input ref={inputRef} type="text" className="big-input" lang="ko" value={input} maxLength={MAX_CHARS} autoFocus aria-label="Ваша реплика по-корейски"
                placeholder="Ваш ответ по-корейски…" onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} />
              <button className="btn" onClick={send} disabled={!input.trim() || busy}>Отправить</button>
            </div>
            <LayoutHint value={input} />
          </>
        )}
        <AiError error={error} />
        <div className="row" style={{ marginTop: 12 }}>
          {!ended && draft.hints.length > 0 && <button className="btn sec sm" aria-expanded={hints} onClick={() => setHints(!hints)}><Icon name="bulb" />{hints ? 'Скрыть подсказку' : 'Что ответить?'}</button>}
          {(mine >= MIN_FOR_REVIEW || ended) && (
            <button className={'btn sm' + (ended ? '' : ' sec')} onClick={review} disabled={busy}><Icon name={reviewing ? 'hourglass' : 'ok'} />{reviewing ? 'Разбираю разговор…' : ended ? 'Разобрать разговор' : 'Закончить и разобрать'}</button>
          )}
          {mine > 0 && <button className="btn sec sm" onClick={() => { stopSpeak(); startTalk(talk.id, draft.level, talk.open); }} disabled={busy}><Icon name="refresh" />Начать заново</button>}
        </div>
      </div>

      <div className="talk-side">
        <div className="card">
          <h3><Icon name="target2" />Задачи {draft.goals.length}/{talk.goals.length}</h3>
          <Goals talk={talk} done={draft.goals} />
        </div>
        <div className="card">
          <h3><Icon name="bulb" />Пригодится</h3>
          <Phrases talk={talk} />
        </div>
      </div>
    </div>
  );
}

function Bubble({ line }) {
  const [ru, setRu] = useState(false);
  if (line.who === 'me') return <div className="bubble me ko-word" lang="ko">{line.ko}</div>;
  return (
    <div className="bubble ai">
      <div className="ko-word" lang="ko">{line.ko}</div>
      {ru && <div className="muted">{line.ru}</div>}
      <div className="bubble-tools">
        <Say text={line.ko} />
        {line.ru && <button className="btn sec sm" aria-expanded={ru} onClick={() => setRu(!ru)}>{ru ? 'Скрыть перевод' : 'Перевод'}</button>}
      </div>
    </div>
  );
}

function Review({ talk, last, onAgain }) {
  const s = useStore();
  const [log, setLog] = useState(false);
  const { review } = last;
  const have = new Set((s.cards || []).map((c) => cardKey(c.ko)));
  const cards = review.words.map((w) => ({ ...w, source: { topic: 'talk', topicName: `Диалог: ${talk.title}`, ai: true } }));
  const fresh = cards.filter((c) => !have.has(cardKey(c.ko)));
  return (
    <div className="talk-grid">
      <div className="card">
        <h3><Icon name="ok" />Разбор разговора</h3>
        <p style={{ marginTop: 0 }}>{review.summary}</p>
        {review.good.length > 0 && <ul className="talk-good">{review.good.map((g) => <li key={g}><Icon name="check" />{g}</li>)}</ul>}
        <h3>Что исправить</h3>
        {review.mistakes.length === 0 ? <div className="ok-msg"><Icon name="party" />Ошибок не нашлось.</div> : review.mistakes.map((m, i) => (
          <div key={i} className="talk-fix">
            <div className="ko-word was" lang="ko">{m.said}</div>
            <div className="now"><Say text={m.better} /><b className="ko-word" lang="ko">{m.better}</b></div>
            <div className="muted">{m.why}</div>
          </div>
        ))}
        {review.tip && <div className="note info"><Icon name="bulb" />{review.tip}</div>}
        <div className="muted" style={{ fontSize: 12, marginTop: 12 }}>ИИ может ошибаться.</div>
        <div className="row" style={{ marginTop: 14 }}>
          <button className="btn" onClick={onAgain}><Icon name="refresh" />Поговорить ещё раз</button>
          <button className="btn sec" onClick={() => go('/talk')}>Другая ситуация</button>
          <button className="btn sec" aria-expanded={log} onClick={() => setLog(!log)}><Icon name="chat" />{log ? 'Скрыть разговор' : 'Показать разговор'}</button>
        </div>
        {log && <div className="talk-log" style={{ marginTop: 14 }}>{last.lines.map((l, i) => <Bubble key={i} line={l} />)}</div>}
      </div>
      <div className="talk-side">
        <div className="card">
          <h3><Icon name="target2" />Задачи {last.goals.length}/{talk.goals.length}</h3>
          <Goals talk={talk} done={last.goals} />
        </div>
        {cards.length > 0 && (
          <div className="card">
            <h3><Icon name="cards" />Слова из разговора</h3>
            <div className="talk-phrases">
              {cards.map((c) => (
                <div key={c.ko}>
                  <Say text={c.ko} />
                  <span><span className="ko-word" lang="ko">{c.ko}</span><span className="muted">{c.ru}</span></span>
                  {have.has(cardKey(c.ko)) && <Icon name="check" solo title="Уже в карточках" />}
                </div>
              ))}
            </div>
            {fresh.length > 0 ? <button className="btn sm" style={{ marginTop: 12 }} onClick={() => addCards(fresh)}>Добавить в карточки ({fresh.length})</button>
              : <div className="ok-msg" style={{ marginTop: 12 }}><Icon name="check" />Все слова в карточках</div>}
          </div>
        )}
      </div>
    </div>
  );
}
