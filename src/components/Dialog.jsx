// Свои окна подтверждения и сообщений вместо системных confirm()/alert().
// ask({...}) → Promise<boolean>, tell({...}) → Promise<void>. <DialogHost/> один на всё приложение.
import { useEffect, useRef, useSyncExternalStore } from 'react';
import Icon from './Icon';

let queue = [];
const subs = new Set();
const emit = () => subs.forEach((f) => f());
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
const snapshot = () => queue[0] || null;

function open(opts) {
  return new Promise((resolve) => {
    queue = [...queue, { ...opts, resolve, id: Math.random() }];
    emit();
  });
}

/**
 * Окно подтверждения.
 * @param {{title: string, text?: string|string[], ok?: string, cancel?: string, danger?: boolean, icon?: string}} o
 */
export const ask = (o) => open({ kind: 'ask', ...o });

/** Окно-сообщение с одной кнопкой «Понятно». tone: 'ok' | 'bad' */
export const tell = (o) => open({ kind: 'tell', ...o });

function close(value) {
  const cur = queue[0];
  if (!cur) return;
  queue = queue.slice(1);
  emit();
  cur.resolve(value);
}

export default function DialogHost() {
  const d = useSyncExternalStore(subscribe, snapshot);
  const okRef = useRef(null);
  const cancelRef = useRef(null);

  useEffect(() => {
    if (!d) return;
    const prev = document.activeElement;
    // для опасных действий фокус на «Отмена», чтобы случайный Enter ничего не удалил
    (d.danger && cancelRef.current ? cancelRef.current : okRef.current)?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(d.kind === 'tell' ? undefined : false); }
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); prev?.focus?.(); };
  }, [d]);

  if (!d) return null;
  const isAsk = d.kind === 'ask';
  const icon = d.icon || (isAsk ? (d.danger ? 'trash' : 'help') : d.tone === 'bad' ? 'error' : 'ok');
  const tone = d.danger || d.tone === 'bad' ? ' dlg-bad' : d.tone === 'ok' ? ' dlg-good' : '';
  const paras = Array.isArray(d.text) ? d.text.filter(Boolean) : d.text ? [d.text] : [];

  return (
    <div className="modal-back dlg-back" onMouseDown={(e) => e.target === e.currentTarget && close(isAsk ? false : undefined)}>
      <div className={'card dlg' + tone} role={isAsk ? 'alertdialog' : 'dialog'} aria-modal="true" aria-labelledby="dlg-title" key={d.id}>
        <div className="dlg-head">
          <Icon name={icon} size={44} solo />
          <h3 id="dlg-title">{d.title}</h3>
        </div>
        {paras.map((p, i) => <p key={i} className={i ? 'muted' : ''}>{p}</p>)}
        <div className="dlg-actions">
          {isAsk && <button ref={cancelRef} className="btn sec" onClick={() => close(false)}>{d.cancel || 'Отмена'}</button>}
          <button ref={okRef} className={'btn' + (d.danger ? ' btn-bad' : '')} onClick={() => close(isAsk ? true : undefined)}>
            {d.danger && <Icon name="trash" />}{d.ok || (isAsk ? 'Да' : 'Понятно')}
          </button>
        </div>
      </div>
    </div>
  );
}
