// Показ произношения: слоги, которые читаются не так, как пишутся, подсвечены.
import { pronounce, cyrillic, RULES } from '../lib/pronounce';
import { speak } from '../lib/tts';

/** [벼리 빈나요] — изменённые слоги подсвечены, при наведении видно правило */
export function SaidText({ text, casual = false, brackets = true }) {
  const { parts } = pronounce(text, { casual });
  return (
    <span className="said">
      {brackets && '['}
      {parts.map((p, i) => p.rules.length && p.said !== p.ch
        ? <span key={i} className="said-chg" title={`${p.ch} → ${p.said}: ${p.rules.map((r) => RULES[r].name).join(', ')}`}>{p.said}</span>
        : <span key={i}>{p.said}</span>)}
      {brackets && ']'}
    </span>
  );
}

/** Названия сработавших правил: ссылки на страницу «Правила чтения» */
export function RuleChips({ text, casual = false }) {
  const { rules } = pronounce(text, { casual });
  const shown = rules.filter((r) => r !== 'final' || rules.length === 1);
  if (!shown.length) return null;
  return (
    <span className="rule-chips">
      {shown.map((r) => <a key={r} className="rule-chip" href={`#/reading/${r}`} title={RULES[r].short}>{RULES[r].name}</a>)}
    </span>
  );
}

/** Строка «Как читается»: произношение, кириллица и правила. Ничего не показывает, если читается как пишется */
export function ReadingLine({ text, label = 'Как читается:' }) {
  const p = pronounce(text);
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const same = norm(p.said) === norm(text.normalize('NFC'));
  return (
    <div className="reading-line">
      <b>{label}</b>{' '}
      {same ? <span className="muted">так же, как пишется</span> : <span className="ko-said" onClick={() => speak(text)} title="Послушать"><SaidText text={text} /></span>}
      <span className="muted cyr">{cyrillic(text)}</span>
      {!same && <RuleChips text={text} />}
    </div>
  );
}
