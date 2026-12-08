import { KEYBOARD, VOWELS } from '../lib/hangul';

/** Схема корейской раскладки. highlight — подсвеченные клавиши, flash — {R: 'press' | 'miss'} */
export default function Keyboard({ highlight = [], flash = {}, onHoverKey, small }) {
  return (
    <div className={'kb' + (small ? ' kb-small' : '')}>
      {KEYBOARD.map((row, ri) => (
        <div className="kb-row" key={ri} style={{ marginLeft: ri * (small ? 14 : 22) }}>
          {row.map(([k, a, s]) => {
            const cls = ['key', VOWELS.has(a) ? 'vow' : 'cons', highlight.includes(k) && 'hl', flash[k]]
              .filter(Boolean)
              .join(' ');
            return (
              <div
                key={k}
                className={cls}
                title={`${k} → ${a}${s ? ` · Shift+${k} → ${s}` : ''}`}
                onMouseEnter={() => onHoverKey?.(k)}
                onMouseLeave={() => onHoverKey?.(null)}
              >
                <span className="lat">{k}</span>
                {s && <span className="sh">{s}</span>}
                <span className="ko">{a}</span>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
