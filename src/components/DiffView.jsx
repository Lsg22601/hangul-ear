import { keysFor } from '../lib/hangul';

/** Подсветка результата сравнения + разбор ошибок с клавишами */
export default function DiffView({ result, maxNotes = 4 }) {
  if (!result) return null;
  const mistakes = result.chars.filter((c) => c.status === 'near' || c.status === 'wrong');
  return (
    <div>
      <div className="diff">
        {result.chars.map((c, i) =>
          c.status === 'skip' ? (
            <span key={i}>{c.ch === ' ' ? ' ' : c.ch}</span>
          ) : (
            <span
              key={i}
              className={'d-' + c.status}
              title={c.status === 'ok' ? 'верно' : c.typed ? `вы написали: ${c.typed}` : 'пропущено'}
            >
              {c.ch}
            </span>
          ),
        )}
      </div>
      {mistakes.length > 0 && maxNotes > 0 && (
        <div className="mistakes">
          {mistakes.slice(0, maxNotes).map((c, i) => (
            <div key={i}>
              <b>{c.ch}</b> <span className="kbd-seq">{keysFor(c.ch).join(' ')}</span>
              <span className="muted"> · вы: </span>
              <b className={c.status === 'near' ? 'warn' : 'bad'}>{c.typed}</b>{' '}
              <span className="kbd-seq">{keysFor(c.typed).join(' ')}</span>
              {c.status === 'near' && <span className="muted"> · почти, одна буква</span>}
            </div>
          ))}
          {mistakes.length > maxNotes && <div className="muted">…и ещё {mistakes.length - maxNotes}</div>}
        </div>
      )}
      {(result.missing > 0 || result.extras > 0) && (
        <div className="muted" style={{ marginTop: 6 }}>
          {result.missing > 0 && `Пропущено слогов: ${result.missing}. `}
          {result.extras > 0 && `Лишних слогов: ${result.extras}.`}
        </div>
      )}
    </div>
  );
}
