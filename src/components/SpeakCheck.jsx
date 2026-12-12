// Проверка произношения: распознавание корейской речи браузером (Chrome, Edge) и сверка по буквам.
import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';
import DiffView from './DiffView';
import { compareLine } from '../lib/compare';
import { logActivity } from '../lib/storage';

const Rec = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);
export const speechSupported = !!Rec;

const ERRORS = {
  'not-allowed': 'Нет доступа к микрофону. Разрешите его в адресной строке браузера (значок замка или камеры).',
  'service-not-allowed': 'Браузер запретил распознавание речи. Попробуйте Chrome или Edge.',
  'no-speech': 'Не услышал речь. Нажмите ещё раз и скажите громче.',
  'audio-capture': 'Микрофон не найден. Проверьте, что он подключён.',
  network: 'Для распознавания речи нужен интернет: браузер отправляет звук на сервер распознавания.',
};

/** Кнопка «Произнести» + результат. target — что нужно сказать */
export default function SpeakCheck({ target, compact = false, label = 'Произнести' }) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const rec = useRef(null);

  useEffect(() => () => rec.current?.abort(), []);
  useEffect(() => { setHeard(''); setResult(null); setError(null); }, [target]);

  if (!Rec) {
    return compact ? null : <div className="muted">Проверка произношения работает в Chrome и Edge.</div>;
  }

  const stop = () => rec.current?.stop();

  const start = () => {
    setError(null); setResult(null); setHeard('');
    const r = new Rec();
    r.lang = 'ko-KR';
    r.interimResults = true;
    r.maxAlternatives = 4;
    let best = null;
    r.onresult = (e) => {
      const res = e.results[e.results.length - 1];
      if (!res.isFinal) { setHeard(res[0].transcript); return; }
      // из вариантов распознавания берём самый близкий к нужному тексту
      for (const alt of res) {
        const cmp = compareLine(target, alt.transcript);
        if (!best || cmp.accuracy > best.cmp.accuracy) best = { text: alt.transcript, cmp };
      }
      setHeard(best.text);
      setResult(best.cmp);
    };
    r.onerror = (e) => { if (e.error !== 'aborted') setError(ERRORS[e.error] || 'Не получилось распознать речь: ' + e.error); };
    r.onend = () => {
      setListening(false);
      if (best) logActivity('speech');
    };
    rec.current = r;
    setListening(true);
    try { r.start(); } catch { setListening(false); }
  };

  const pct = result ? Math.round(result.accuracy * 100) : null;

  return (
    <div className={'speak-check' + (compact ? ' compact' : '')}>
      <button className={'btn sec' + (compact ? ' sm' : '') + (listening ? ' rec-on' : '')} onClick={listening ? stop : start}
        title="Скажите вслух — браузер распознает речь и сверит по буквам">
        <Icon name="mic" />{listening ? 'Слушаю… нажмите, чтобы закончить' : label}
      </button>
      {heard && !result && <span className="muted">{heard}…</span>}
      {result && (
        <div className="speak-res">
          <span className={result.perfect ? 'ok-msg' : pct >= 60 ? 'warn' : 'bad'}>
            {result.perfect ? <><Icon name="ok" />Отлично, всё понятно!</> : `Распознано на ${pct}%`}
          </span>
          <span className="muted"> · браузер услышал: «{heard}»</span>
          {!result.perfect && <DiffView result={result} maxNotes={compact ? 0 : 2} />}
        </div>
      )}
      {error && <div className="bad" style={{ fontSize: 13 }}>{error}</div>}
    </div>
  );
}
