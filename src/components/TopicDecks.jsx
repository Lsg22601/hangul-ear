// Слова по темам: готовые наборы порциями + подбор новых слов с ИИ на любую тему.
import { useMemo, useState } from 'react';
import { addCards, cardKey, deleteCards, useStore } from '../lib/storage';
import { ask } from './Dialog';
import { useAiSettings, hasKey, PROVIDERS } from '../lib/aiSettings';
import { speak } from '../lib/tts';
import { TOPICS } from '../data/topicDecks';
import Icon from './Icon';

const PORTION = 10;
const TOPIC_LEVELS = [...new Set(TOPICS.map((t) => t.level))].sort((a, b) => a - b);

export default function TopicDecks({ cards, newPerDay }) {
  const have = useMemo(() => new Set(cards.map((c) => cardKey(c.ko))), [cards]);
  const [open, setOpen] = useState(null);
  const [msg, setMsg] = useState(null);
  const [aiTopic, setAiTopic] = useState('');
  const [aiFocus, setAiFocus] = useState(0);
  const myLevel = useStore().level;
  const [lvl, setLvl] = useState(() => (TOPIC_LEVELS.includes(myLevel) ? myLevel : TOPIC_LEVELS[0]));

  const add = (topic, words) => {
    const n = addCards(words);
    setMsg(n
      ? { icon: topic.icon, text: `«${topic.name}»: добавлено слов: ${n}. Новые слова приходят в повторение по ${newPerDay} в день.` }
      : { text: 'Эти слова уже есть в колоде.' });
  };

  // убрать тему из колоды: её слова и слова, которые ИИ подобрал на эту тему
  const topicCards = (t) => {
    const words = new Set(t.words.map((w) => cardKey(w.ko)));
    return cards.filter((c) => words.has(cardKey(c.ko)) || (c.source?.topic === t.id && t.id !== 'basic'));
  };
  const remove = async (t) => {
    const list = topicCards(t);
    if (!list.length) return;
    const learned = list.filter((c) => c.srs?.state !== 'new').length;
    const n = list.length;
    const warn = learned ? ` Прогресс по ${learned} ${plural(learned, ['слову', 'словам', 'словам'])}, которые вы уже учите, тоже пропадёт.` : '';
    if (!(await ask({
      title: `Убрать тему «${t.name}»?`,
      text: [`Из карточек пропадут ${n} ${plural(n, ['слово', 'слова', 'слов'])}.${warn}`, 'Тему можно будет добавить снова, но учить её придётся заново.'],
      ok: 'Убрать', danger: true,
    }))) return;
    deleteCards(list.map((c) => c.id));
    setMsg({ icon: 'trash', text: `«${t.name}»: убрано из колоды слов: ${n}.` });
  };

  const openTopic = TOPICS.find((t) => t.id === open);

  return (
    <div className="card" style={{ marginTop: 16 }}>
      <h3><Icon name="books" />Слова по темам</h3>
      <div className="muted">
        Добавляйте темы порциями по {PORTION} слов. Когда тема закончится, ИИ подберёт ещё слов на эту или любую другую тему. Слова 1–3급 сверены со словарём 국립국어원; темы 4급 подобраны по программе TOPIK II и пока не сверены.
      </div>

      <div className="lvl-tabs" role="tablist" style={{ marginTop: 12 }}>
        {TOPIC_LEVELS.map((n) => {
          const ws = TOPICS.filter((t) => t.level === n).flatMap((t) => t.words);
          const got = ws.filter((w) => have.has(cardKey(w.ko))).length;
          return (
            <button key={n} role="tab" aria-selected={lvl === n} className={'lvl-tab' + (lvl === n ? ' on' : '')} onClick={() => { setLvl(n); setOpen(null); }} title={`Слова ${n}급: в колоде ${got} из ${ws.length}`}>
              <b className="ko-word">{n}급</b>
              <small>{got}/{ws.length}</small>
              {myLevel === n && <span className="lvl-me" title="Ваш уровень" />}
            </button>
          );
        })}
      </div>

      <div className="topic-grid">
        {TOPICS.filter((t) => t.level === lvl).map((t) => {
          const left = t.words.filter((w) => !have.has(cardKey(w.ko)));
          const inDeck = t.words.length - left.length;
          const portion = left.slice(0, PORTION);
          return (
            <div key={t.id} className={'topic' + (open === t.id ? ' on' : '') + (left.length === 0 ? ' full' : '')}>
              <div className="topic-head" onClick={() => setOpen(open === t.id ? null : t.id)} title="Показать слова">
                <Icon name={t.icon} size={40} solo />
                <div>
                  <b>{t.name} <span className={'pill ko-word lvl-pill l' + t.level}>{t.level}급</span></b>
                  <div className="muted">в колоде {inDeck} из {t.words.length}</div>
                </div>
              </div>
              <div className="bar"><i style={{ width: `${(inDeck / t.words.length) * 100}%` }} /></div>
              <div className="row" style={{ gap: 6, marginTop: 8 }}>
                {left.length > 0 ? (
                  <>
                    <button className="btn sm" onClick={() => add(t, portion)}>+ {portion.length} {portion.length === left.length ? '(все)' : ''}</button>
                    {left.length > PORTION && <button className="btn sm sec" onClick={() => add(t, left)}>все {left.length}</button>}
                  </>
                ) : (
                  <span className="ok-msg" style={{ fontSize: 13 }}><Icon name="check" />все в колоде</span>
                )}
                <button className="btn sm sec" title="Подобрать ещё слова с ИИ" onClick={() => { setAiTopic(t.name); setAiFocus((x) => x + 1); }}><Icon name="sparkles" solo /></button>
                {topicCards(t).length > 0 && (
                  <button className="btn sm sec danger topic-trash" title="Убрать тему из колоды" aria-label={`Убрать тему «${t.name}» из колоды`} onClick={() => remove(t)}><Icon name="trash" solo /></button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {msg && <div className="ok-msg" style={{ marginTop: 10 }}>{msg.icon && <Icon name={msg.icon} />}{msg.text}</div>}

      {openTopic && (
        <div className="topic-words">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <b><Icon name={openTopic.icon} />{openTopic.name}</b>
            <button className="btn sec sm" onClick={() => setOpen(null)}>Скрыть</button>
          </div>
          <div className="word-chips">
            {openTopic.words.map((w) => {
              const inDeck = have.has(cardKey(w.ko));
              return (
                <div key={w.ko} className={'word-chip' + (inDeck ? ' in' : '')}>
                  <span className="ko-word" onClick={() => speak(w.ko)} title="Послушать">{w.ko}</span>
                  <span className="muted">{w.ru}</span>
                  {w.lv && <span className={'pill ko-word lvl-pill l' + w.lv} title="Уровень слова по словарю 국립국어원">{w.lv}급</span>}
                  {inDeck ? <span className="ok-msg" title="Уже в колоде"><Icon name="check" solo /></span>
                    : <button className="btn sec xs" title="Добавить в карточки" onClick={() => add(openTopic, [w])}>+</button>}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <AiWords key={aiFocus} cards={cards} initialTopic={aiTopic} autoFocus={aiFocus > 0} onAdded={(n, name) => setMsg({ icon: 'sparkles', text: `«${name}»: добавлено слов: ${n}. Новые слова приходят в повторение по ${newPerDay} в день.` })} />
    </div>
  );
}

/* ---------- Подбор слов с ИИ ---------- */

function AiWords({ cards, initialTopic, autoFocus, onAdded }) {
  const ai = useAiSettings();
  const keyOk = hasKey(ai);
  const [topic, setTopic] = useState(initialTopic || '');
  const [count, setCount] = useState(10);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const [words, setWords] = useState(null);
  const [picked, setPicked] = useState(new Set());

  const run = async (more = false) => {
    const name = topic.trim();
    if (!name) return;
    setBusy(true);
    setErr(null);
    try {
      const builtIn = TOPICS.find((t) => t.name.toLowerCase() === name.toLowerCase());
      const exclude = [...new Set([
        ...(builtIn ? builtIn.words.map((w) => w.ko) : []),
        ...[...cards].sort((a, b) => b.created - a.created).slice(0, 300).map((c) => c.ko),
        ...(more && words ? words.map((w) => w.ko) : []),
      ])];
      const { generateWords } = await import('../lib/aiIndex');
      const list = await generateWords({ topic: name, count, exclude });
      const have = new Set(cards.map((c) => cardKey(c.ko)));
      const fresh = list.filter((w) => !have.has(cardKey(w.ko)));
      if (!fresh.length) setErr('ИИ не нашёл новых слов: все предложенные уже есть в колоде. Попробуйте ещё раз или уточните тему.');
      setWords(fresh);
      setPicked(new Set(fresh.map((w) => w.ko)));
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const toggle = (ko) => {
    const n = new Set(picked);
    n.has(ko) ? n.delete(ko) : n.add(ko);
    setPicked(n);
  };

  const addPicked = () => {
    const name = topic.trim();
    const builtIn = TOPICS.find((t) => t.name.toLowerCase() === name.toLowerCase());
    const items = words.filter((w) => picked.has(w.ko)).map((w) => ({
      ...w, source: { topic: builtIn?.id || 'custom', topicName: builtIn?.name || name, ai: true },
    }));
    const n = addCards(items);
    onAdded(n, name);
    setWords(null);
  };

  return (
    <div className="ai-words">
      <b><Icon name="sparkles" />Ещё слова с ИИ</b>
      <div className="muted" style={{ marginTop: 2 }}>
        Любая тема: «кухня», «школа», «эмоции в K-pop», «в аэропорту»… ИИ подберёт слова, которых ещё нет в колоде.
      </div>
      {!keyOk ? (
        <div className="muted" style={{ marginTop: 8 }}>
          Нужен API-ключ ИИ-ассистента: добавьте его на странице <a href="#/settings">Настройки</a>.
        </div>
      ) : (
        <>
          <div className="row" style={{ marginTop: 8 }}>
            <input type="text" list="topic-names" value={topic} autoFocus={autoFocus} onChange={(e) => setTopic(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && !busy && run()} placeholder="тема, например: кухня"
              style={{ flex: 1, minWidth: 200, marginTop: 0 }} />
            <datalist id="topic-names">{TOPICS.map((t) => <option key={t.id} value={t.name} />)}</datalist>
            <select className="sel" value={count} onChange={(e) => setCount(Number(e.target.value))}>
              {[5, 10, 15, 20].map((n) => <option key={n} value={n}>{n} слов</option>)}
            </select>
            <button className="btn ai-btn" disabled={busy || !topic.trim()} onClick={() => run()}>
              {busy ? 'Подбираю…' : 'Подобрать'}
            </button>
          </div>
          <div className="muted" style={{ marginTop: 4 }}>{PROVIDERS[ai.provider].name} · запрос стоит доли цента</div>
        </>
      )}
      {err && <div className="bad" style={{ marginTop: 8, fontSize: 14 }}>{err}</div>}

      {words && words.length > 0 && (
        <div className="ai-word-list">
          {words.map((w) => (
            <label key={w.ko} className={'ai-word' + (picked.has(w.ko) ? ' on' : '')}>
              <input type="checkbox" checked={picked.has(w.ko)} onChange={() => toggle(w.ko)} />
              <div style={{ flex: 1 }}>
                <span className="ko-word" onClick={(e) => { e.preventDefault(); speak(w.ko); }} title="Послушать">{w.ko}</span>
                {w.pron && <span className="muted"> [{w.pron}]</span>} — {w.ru}
                {w.en && <span className="muted"> · {w.en}</span>}
                {w.example && <div className="muted">{w.example}{w.exampleRu ? ` — ${w.exampleRu}` : ''}</div>}
              </div>
            </label>
          ))}
          <div className="row" style={{ marginTop: 10 }}>
            <button className="btn" disabled={!picked.size} onClick={addPicked}>Добавить выбранные ({picked.size})</button>
            <button className="btn sec" disabled={busy} onClick={() => run(true)}>{busy ? 'Подбираю…' : <><Icon name="refresh" />Другие слова</>}</button>
            <button className="btn sec" onClick={() => setWords(null)}>Отмена</button>
          </div>
          <div className="muted" style={{ marginTop: 6 }}>ИИ иногда ошибается: если перевод выглядит странно, снимите галочку или поправьте карточку потом.</div>
        </div>
      )}
    </div>
  );
}

const plural = (n, [one, few, many]) => {
  const m10 = n % 10, m100 = n % 100;
  return m10 === 1 && m100 !== 11 ? one : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? few : many;
};
