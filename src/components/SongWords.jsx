// Слова песни: насколько песня знакома и добавление всех её слов в карточки одной кнопкой.
import { useRef, useState } from 'react';
import Icon from './Icon';
import { useStore, addCards, saveLineProgress } from '../lib/storage';
import { useAiSettings, hasKey } from '../lib/aiSettings';
import { songKnowledge, songCardCandidates } from '../lib/songWords';

export default function SongWords({ song }) {
  const s = useStore();
  const ai = useAiSettings();
  const cards = s.cards || [];
  const know = songKnowledge(song, cards);
  const cand = songCardCandidates(song, cards);
  const [busy, setBusy] = useState(null); // {done, total}
  const [msg, setMsg] = useState(null);
  const [err, setErr] = useState(null);
  const stopRef = useRef(false);

  const add = () => {
    const n = addCards(cand.cards);
    setMsg(`Добавлено в карточки: ${n}. Новые слова приходят в повторение по ${s.cardSettings?.newPerDay ?? 10} в день.`);
  };

  // разбираем с ИИ строки, у которых ещё нет разбора (по одной, чтобы видеть прогресс)
  const analyzeRest = async () => {
    const todo = song.lines.map((_, i) => i).filter((i) => !song.progress?.[i]?.ai);
    stopRef.current = false;
    setErr(null); setMsg(null);
    setBusy({ done: 0, total: todo.length });
    try {
      const { analyzeLine } = await import('../lib/aiIndex');
      for (let k = 0; k < todo.length; k++) {
        if (stopRef.current) break;
        const i = todo[k];
        const context = song.lines.slice(Math.max(0, i - 2), i + 3).map((l) => l.ko);
        const result = await analyzeLine({ ko: song.lines[i].ko, context, userRu: '', userEn: '', songTitle: song.title });
        saveLineProgress(song.id, i, { ai: result });
        setBusy({ done: k + 1, total: todo.length });
      }
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(null);
    }
  };

  const left = cand.total - cand.analyzed;

  return (
    <div className="card song-words">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <h3 style={{ margin: 0 }}><Icon name="cards" />Слова песни</h3>
        <span className="muted">слов в тексте: {know.total}</span>
      </div>
      <div className="know-big">
        <b>{know.pct}%</b>
        <span className="muted">слов песни вы уже учите в карточках{know.inDeck > know.known ? ` · ещё ${Math.round(((know.inDeck - know.known) / know.total) * 100)}% ждут в новых` : ''}</span>
      </div>
      <div className="bar two">
        <i style={{ width: `${know.pct}%` }} />
        <i className="b2" style={{ width: `${Math.round(((know.inDeck - know.known) / Math.max(1, know.total)) * 100)}%` }} />
      </div>

      <div className="row" style={{ marginTop: 12 }}>
        {cand.cards.length > 0
          ? <button className="btn" onClick={add}><Icon name="plus" />Добавить слова в карточки ({cand.cards.length})</button>
          : cand.analyzed > 0 && <span className="ok-msg" style={{ fontSize: 13 }}><Icon name="check" />Все слова разобранных строк уже в карточках</span>}
        {left > 0 && hasKey(ai) && !busy && (
          <button className="btn sec" onClick={analyzeRest}><Icon name="sparkles" />Разобрать с ИИ оставшиеся строки ({left})</button>
        )}
        {busy && (
          <>
            <span className="muted">Разбираю строки: {busy.done} из {busy.total}…</span>
            <button className="btn sec sm" onClick={() => { stopRef.current = true; }}>Остановить</button>
          </>
        )}
      </div>
      <div className="muted" style={{ marginTop: 6 }}>
        Разобрано ИИ строк: {cand.analyzed} из {cand.total}. Слова с переводом берутся из разбора: на лицевой стороне словарная форма,
        пример — строка песни.
        {left > 0 && !hasKey(ai) && <> Чтобы разобрать всю песню сразу, добавьте ключ в <a href="#/settings">Настройках ИИ</a>.</>}
      </div>
      {know.unknown.length > 0 && (
        <div className="muted" style={{ marginTop: 6 }}>Незнакомые: <span className="ko-word">{know.unknown.slice(0, 18).join(', ')}</span>{know.unknown.length > 18 ? '…' : ''}</div>
      )}
      {msg && <div className="ok-msg" style={{ marginTop: 8 }}><Icon name="ok" />{msg}</div>}
      {err && <div className="bad" style={{ marginTop: 8, fontSize: 14 }}><Icon name="error" />{err}</div>}
    </div>
  );
}
