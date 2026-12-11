import { useState } from 'react';
import Icon from './Icon';
import { useAiSettings, hasKey, modelLabel, PROVIDERS } from '../lib/aiSettings';
import { saveLineProgress, useStore, addCards, cardKey } from '../lib/storage';
import { go } from '../router';

const scoreCls = (n) => (n >= 8 ? 'ok-msg' : n >= 5 ? 'warn' : 'bad');

/** Карточка из слова ИИ-разбора: на лицевой стороне словарная форма, пример — сама строка песни */
function wordToCard(w, line, ai, song) {
  const base = (w.base_form || '').split(/[\s(,/]/)[0].trim();
  const ko = /[가-힣]/.test(base) ? base : w.word;
  return {
    ko,
    ru: w.meaning_ru,
    en: w.meaning_en,
    pron: ko === w.word ? w.pronunciation : '',
    example: line.ko,
    exampleRu: ai.translation_ru,
    note: w.grammar ? `${w.word}: ${w.grammar}` : '',
    source: { songId: song.id, songTitle: song.title },
  };
}

/** Разбор строки и проверка перевода от ИИ. Результат хранится в прогрессе строки. */
export default function AiPanel({ song, idx, ru, en, onSaveTranslation }) {
  const settings = useAiSettings();
  const line = song.lines[idx];
  const ai = song.progress?.[idx]?.ai || null;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [addedMsg, setAddedMsg] = useState('');
  const store = useStore();
  const have = new Set((store.cards || []).map((c) => cardKey(c.ko)));
  const aiCards = ai ? ai.words.map((w) => wordToCard(w, line, ai, song)) : [];
  const notAdded = aiCards.filter((c) => !have.has(cardKey(c.ko)));
  const addAll = () => {
    const n = addCards(notAdded);
    setAddedMsg(`Добавлено в карточки: ${n}`);
  };

  const translationChanged = ai && (ai.reviewedRu !== ru || ai.reviewedEn !== en) && (ru.trim() || en.trim());

  const run = async () => {
    onSaveTranslation();
    setBusy(true);
    setError(null);
    try {
      const { analyzeLine } = await import('../lib/aiIndex');
      const context = song.lines.slice(Math.max(0, idx - 2), idx + 3).map((l) => l.ko);
      const result = await analyzeLine({ ko: line.ko, context, userRu: ru, userEn: en, songTitle: song.title });
      saveLineProgress(song.id, idx, { ai: result });
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  const keyOk = hasKey(settings);
  const providerName = PROVIDERS[settings.provider].name;

  return (
    <div className="ai-box">
      {keyOk ? (
        <div className="row" style={{ marginTop: 12 }}>
          <button className="btn ai-btn" onClick={run} disabled={busy}>
            <Icon name={busy ? 'hourglass' : ai && !translationChanged ? 'refresh' : 'bot'} />
            {busy ? `${providerName} думает…` : ai ? (translationChanged ? 'Проверить новый перевод' : 'Разобрать заново') : (ru.trim() || en.trim()) ? 'Разобрать и проверить мой перевод' : 'Разобрать строку'}
          </button>
          <span className="muted">{providerName} · {modelLabel(settings)}</span>
        </div>
      ) : (
        <div className="card inner">
          <b><Icon name="bot" />ИИ-разбор строки</b>
          <div className="muted" style={{ margin: '6px 0 10px' }}>
            Добавьте API-ключ Claude, DeepSeek или Qwen, и ИИ переведёт строку, разберёт каждое слово и проверит ваш перевод.
          </div>
          <button className="btn sm" onClick={() => go('/settings')}>Добавить ключ</button>
        </div>
      )}
      {error && (
        <div className="bad" style={{ marginTop: 8, fontSize: 14 }}>
          <Icon name="error" />{error.message}{' '}
          {['no-key', 'auth', 'model', 'perm'].includes(error.code) && (
            <a href="#/settings">Открыть настройки</a>
          )}
        </div>
      )}

      {ai && (
        <div className="card inner">
          {ai.review && (
            <div className="review">
              <div className="row">
                <b>Ваш перевод</b>
                {ai.review.score_ru >= 0 && <span className={scoreCls(ai.review.score_ru)}><span className="lang">RU</span>{ai.review.score_ru}/10</span>}
                {ai.review.score_en >= 0 && <span className={scoreCls(ai.review.score_en)}><span className="lang">EN</span>{ai.review.score_en}/10</span>}
              </div>
              <div style={{ margin: '6px 0' }}>{ai.review.feedback}</div>
              {ai.review.score_ru >= 0 && ai.review.corrected_ru && <div className="muted">Исправлено: <span className="fix">{ai.review.corrected_ru}</span></div>}
              {ai.review.score_en >= 0 && ai.review.corrected_en && <div className="muted">Corrected: <span className="fix">{ai.review.corrected_en}</span></div>}
              {translationChanged && <div className="warn" style={{ fontSize: 13, marginTop: 6 }}>Вы изменили перевод после проверки. Нажмите кнопку выше, чтобы проверить заново.</div>}
            </div>
          )}

          <div className="ai-tr">
            <div><span className="lang">RU</span>{ai.translation_ru}</div>
            <div><span className="lang">EN</span>{ai.translation_en}</div>
            <div className="muted"><Icon name="speaker" />[{ai.pronunciation}]</div>
          </div>

          <table className="words">
            <thead><tr><th>Слово</th><th>Словарная форма</th><th>Значение</th><th>Грамматика</th><th></th></tr></thead>
            <tbody>
              {ai.words.map((w, i) => {
                const c = aiCards[i];
                const inDeck = have.has(cardKey(c.ko));
                return (
                  <tr key={i}>
                    <td><b className="ko-word">{w.word}</b><div className="muted">[{w.pronunciation}]</div></td>
                    <td>{w.base_form}</td>
                    <td>{w.meaning_ru}<div className="muted">{w.meaning_en}</div></td>
                    <td className="muted">{w.grammar}</td>
                    <td>
                      {inDeck ? (
                        <span className="ok-msg" title={`«${c.ko}» уже в карточках`}><Icon name="check" solo /></span>
                      ) : (
                        <button className="btn sm sec" title={`Добавить «${c.ko}» в карточки`} onClick={() => addCards([c])}>+<Icon name="cards" solo /></button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="row" style={{ marginBottom: 10 }}>
            {notAdded.length > 0 ? (
              <button className="btn sm" onClick={addAll}><Icon name="cards" />Добавить в карточки все новые слова ({notAdded.length})</button>
            ) : (
              <span className="ok-msg" style={{ fontSize: 13 }}><Icon name="check" />Все слова строки уже в карточках</span>
            )}
            {addedMsg && <span className="muted">{addedMsg} · <a href="#/cards">открыть карточки</a></span>}
          </div>

          {ai.grammar_notes?.length > 0 && (
            <div className="gram">
              <b>Грамматика строки</b>
              <ul>{ai.grammar_notes.map((g, i) => <li key={i}>{g}</li>)}</ul>
            </div>
          )}
          <div className="muted" style={{ fontSize: 11 }}>Разбор: {ai.provider ? `${ai.provider} · ` : ''}{ai.model} · ИИ может ошибаться</div>
        </div>
      )}
    </div>
  );
}
