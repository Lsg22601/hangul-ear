// Плашка «Тренировка дня» поверх других разделов: видна, пока вы ушли из тренировки делать шаг (карточки, диктант).
import { useState } from 'react';
import { useStore, todayLog, fmtDay } from '../lib/storage';
import { go } from '../router';
import Icon from './Icon';

export const TRIP_KEY = 'hangul-ear-today-trip';

export const DICT_LINES = 3;

/** Прогресс шагов, которые делаются в других разделах */
export function tripProgress(s, step) {
  const t = s.today;
  if (!t || t.day !== fmtDay(new Date())) return null;
  if (step === 'cards') return { got: Math.max(0, todayLog(s, 'card') - (t.base?.card || 0)), need: t.cardsTarget || 0, unit: 'ответов' };
  if (step === 'dictation') return { got: t.lines || 0, need: DICT_LINES, unit: 'строк' };
  return null;
}

export default function TodayBar({ page }) {
  const s = useStore();
  const [, hide] = useState(0);
  const step = sessionStorage.getItem(TRIP_KEY);
  if (!step || page === 'today') return null;
  const p = tripProgress(s, step);
  if (!p) return null;
  const ready = p.got >= p.need;
  const back = () => { sessionStorage.removeItem(TRIP_KEY); go('/today'); };
  return (
    <div className={'today-bar' + (ready ? ' ready' : '')}>
      <Icon name="flame" />
      <span>Тренировка дня · {step === 'cards' ? 'карточки' : 'диктант'}: <b>{Math.min(p.got, p.need)} из {p.need}</b> {p.unit}</span>
      <button className={'btn sm' + (ready ? '' : ' sec')} onClick={back}>{ready ? 'Готово, к следующему шагу →' : '← К тренировке'}</button>
      <button className="btn xs sec" onClick={() => { sessionStorage.removeItem(TRIP_KEY); hide((x) => x + 1); }} title="Скрыть плашку"><Icon name="close" solo /></button>
    </div>
  );
}
