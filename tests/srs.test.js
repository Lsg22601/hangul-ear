import { describe, expect, it } from 'vitest';
import { newSrs, pickNext, queueCounts, schedule } from '../src/lib/srs';

const T = new Date(2026, 0, 15, 12).getTime();
const DAY = 864e5, MIN = 6e4;
const s = (x, g, now = T) => schedule(x, g, now, false);

describe('интервальное повторение', () => {
  it('новое слово: 10 минут, потом день, дальше интервал растёт', () => {
    const a = s(newSrs(), 3);
    expect([a.state, a.due - T]).toEqual(['learning', 10 * MIN]);
    const b = s(a, 3);
    expect([b.state, b.interval, b.due - T]).toEqual(['review', 1, DAY]);
    const c = s(b, 3), d = s(c, 3);
    expect(c.interval).toBeGreaterThan(b.interval);
    expect(d.interval).toBeGreaterThan(c.interval);
  });
  it('«легко» сразу даёт 4 дня', () => { expect(s(newSrs(), 4).interval).toBe(4); });
  it('чем лучше оценка, тем позже повтор', () => {
    const r = { ...newSrs(), state: 'review', interval: 10 };
    const due = [1, 2, 3, 4].map((g) => s(r, g).due);
    expect([...due].sort((a, b) => a - b)).toEqual(due);
    expect(new Set(due).size).toBe(4);
  });
  it('забытое слово возвращается через 10 минут, лёгкость не падает ниже 1.3', () => {
    let r = { ...newSrs(), state: 'review', interval: 30 };
    const f = s(r, 1);
    expect([f.state, f.lapses, f.due - T]).toEqual(['relearning', 1, 10 * MIN]);
    for (let i = 0; i < 20; i++) r = { ...s(r, 1), state: 'review' };
    expect(r.ease).toBeCloseTo(1.3);
    expect(r.interval).toBeGreaterThanOrEqual(1);
  });
  it('исходная карточка не меняется', () => {
    const r = newSrs();
    s(r, 3);
    expect(r).toEqual(newSrs());
  });
  it('очередь: изучаемые, затем повторы, затем новые в пределах лимита', () => {
    const card = (id, srs) => ({ id, created: 1, srs: { ...newSrs(), ...srs } });
    const learn = card('l', { state: 'learning', due: T - 1 }), rev = card('r', { state: 'review', due: T - DAY }), fresh = card('n', {});
    expect(pickNext([fresh, rev, learn], 5, T).id).toBe('l');
    expect(pickNext([fresh, rev], 5, T).id).toBe('r');
    expect(pickNext([fresh], 5, T).id).toBe('n');
    expect(pickNext([fresh], 0, T)).toBe(null);
    expect(queueCounts([fresh, rev, learn], 0, T).due).toBe(2);
  });
});
