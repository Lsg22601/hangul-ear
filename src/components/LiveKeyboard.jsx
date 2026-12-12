// Клавиатура под полем ввода: нажатая клавиша загорается зелёным, если это следующая нужная буква,
// и красным, если нет (showHint — ещё и подсветить синим нужную клавишу после ошибки).
import { useEffect, useRef, useState } from 'react';
import Keyboard from './Keyboard';
import { keysFor } from '../lib/hangul';

/** Сколько нажатий уже сделано и какое нужно следующим */
function nextKey(target, typed) {
  const need = keysFor(target);
  const done = keysFor(typed);
  // считаем совпавшее начало: ошибка дальше — подсказывать нечего
  let i = 0;
  while (i < done.length && done[i] === need[i]) i++;
  if (i < done.length) return { key: null, wrong: true };
  let k = need[i];
  while (k === ' ') k = need[++i]; // пробелы клавиатура не показывает
  return { key: k || null, wrong: false };
}

/** judge=false — только подсветка нажатий, без «верно / неверно» (в диктанте это выдало бы ответ) */
export default function LiveKeyboard({ target, input, inputRef, judge = true, showHint = false }) {
  const [flash, setFlash] = useState({});
  const [hint, setHint] = useState(null);
  const timer = useRef(null);
  const latest = useRef({ target, input });
  latest.current = { target, input };
  const latestJudge = useRef(judge);
  latestJudge.current = judge;

  useEffect(() => {
    const onKey = (e) => {
      if (inputRef?.current && document.activeElement !== inputRef.current) return;
      if (!/^Key[A-Z]$/.test(e.code) || e.ctrlKey || e.altKey || e.metaKey) return;
      const k = e.code.slice(3);
      const pressed = e.shiftKey ? 'Shift+' + k : k;
      if (!latestJudge.current) {
        setFlash({ [k]: 'tap' });
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setFlash({}), 200);
        return;
      }
      const { key, wrong } = nextKey(latest.current.target, latest.current.input);
      const ok = !wrong && key != null && pressed === key;
      setFlash({ [k]: ok ? 'press' : 'miss' });
      setHint(!ok && key ? key.replace('Shift+', '') : null);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => setFlash({}), 260);
    };
    window.addEventListener('keydown', onKey, true);
    return () => { window.removeEventListener('keydown', onKey, true); clearTimeout(timer.current); };
  }, [inputRef]);

  // подсказка гаснет, когда ввод снова идёт верно
  useEffect(() => {
    if (hint && !nextKey(target, input).wrong && nextKey(target, input).key?.replace('Shift+', '') !== hint) setHint(null);
  }, [input]);

  return (
    <div className="live-kb">
      <Keyboard small highlight={judge && showHint && hint ? [hint] : []} flash={flash} />
    </div>
  );
}
