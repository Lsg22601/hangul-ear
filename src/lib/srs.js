// Интервальное повторение в духе Anki (SM-2): карточка возвращается тогда, когда вы начинаете её забывать.
// Оценки: 1 — забыл, 2 — трудно, 3 — хорошо, 4 — легко.

const MIN = 60e3;
const DAY = 864e5;
export const LEARN_STEPS = [1 * MIN, 10 * MIN]; // новая карточка: через 1 мин, потом через 10 мин
export const RELEARN_STEPS = [10 * MIN]; // забытая карточка: через 10 мин
export const MATURE_DAYS = 21; // интервал, после которого слово считается выученным

export function newSrs() {
  return { state: 'new', step: 0, due: 0, interval: 0, ease: 2.5, reps: 0, lapses: 0, last: null };
}

export function endOfDay(now = Date.now()) {
  const d = new Date(now);
  d.setHours(23, 59, 59, 999);
  return d.getTime();
}

const fuzz = (days) => (days < 3 ? days : Math.round(days * (0.95 + Math.random() * 0.1)));

/** Новое состояние карточки после оценки. withFuzz=false — для подписи на кнопках */
export function schedule(srs, grade, now = Date.now(), withFuzz = true) {
  const s = { ...srs, reps: srs.reps + 1, last: now };
  const f = withFuzz ? fuzz : (x) => x;

  if (s.state === 'review') {
    if (grade === 1) {
      s.lapses++;
      s.ease = Math.max(1.3, s.ease - 0.2);
      s.interval = Math.max(1, Math.round(s.interval * 0.5));
      s.state = 'relearning';
      s.step = 0;
      s.due = now + RELEARN_STEPS[0];
      return s;
    }
    const good = Math.max(s.interval + 1, Math.round(s.interval * s.ease));
    if (grade === 2) {
      s.ease = Math.max(1.3, s.ease - 0.15);
      s.interval = Math.min(good, Math.max(s.interval + 1, Math.round(s.interval * 1.2)));
    } else if (grade === 3) {
      s.interval = good;
    } else {
      s.interval = Math.max(good + 1, Math.round(s.interval * s.ease * 1.3));
      s.ease += 0.15;
    }
    s.interval = f(s.interval);
    s.due = now + s.interval * DAY;
    return s;
  }

  // new / learning / relearning — короткие шаги в течение занятия
  const relearn = s.state === 'relearning';
  const steps = relearn ? RELEARN_STEPS : LEARN_STEPS;
  if (s.state === 'new') s.state = 'learning';

  const graduate = (days) => {
    s.state = 'review';
    s.step = 0;
    s.interval = f(days);
    s.due = now + s.interval * DAY;
    return s;
  };

  if (grade === 1) {
    s.step = 0;
    s.due = now + steps[0];
    return s;
  }
  if (grade === 2) {
    const cur = steps[Math.min(s.step, steps.length - 1)];
    const nxt = steps[s.step + 1];
    s.due = now + (nxt ? Math.round((cur + nxt) / 2) : Math.round(cur * 1.5));
    return s;
  }
  if (grade === 3) {
    s.step++;
    if (s.step >= steps.length) return graduate(relearn ? Math.max(1, s.interval) : 1);
    s.due = now + steps[s.step];
    return s;
  }
  return graduate(relearn ? Math.max(2, Math.round(s.interval * 1.5)) : 4);
}

export function fmtInterval(ms) {
  if (ms < 60 * MIN) return `${Math.max(1, Math.round(ms / MIN))} мин`;
  if (ms < DAY) return `${Math.round(ms / (60 * MIN))} ч`;
  const d = Math.round(ms / DAY);
  if (d < 31) return `${d} дн.`;
  if (d < 365) return `${(d / 30).toFixed(d < 60 ? 1 : 0)} мес.`;
  return `${(d / 365).toFixed(1)} г.`;
}

/** Подпись для кнопки оценки: через сколько карточка вернётся */
export function previewLabel(srs, grade, now = Date.now()) {
  return fmtInterval(schedule(srs, grade, now, false).due - now);
}

const isLearning = (c) => c.srs.state === 'learning' || c.srs.state === 'relearning';
const byDue = (a, b) => a.srs.due - b.srs.due;

/** Какую карточку показать следующей. ahead=true — показывать изучаемые раньше срока */
export function pickNext(cards, newLeft, now = Date.now(), ahead = false, skipId = null) {
  const pool = cards.filter((c) => c.id !== skipId);
  const learning = pool.filter((c) => isLearning(c) && c.srs.due <= now).sort(byDue);
  if (learning.length) return learning[0];
  const reviews = pool.filter((c) => c.srs.state === 'review' && c.srs.due <= endOfDay(now)).sort(byDue);
  if (reviews.length) return reviews[0];
  if (newLeft > 0) {
    const fresh = pool.filter((c) => c.srs.state === 'new').sort((a, b) => a.created - b.created);
    if (fresh.length) return fresh[0];
  }
  if (ahead) {
    const soon = pool.filter(isLearning).sort(byDue);
    if (soon.length) return soon[0];
  }
  return null;
}

export function queueCounts(cards, newLeft, now = Date.now()) {
  const learning = cards.filter((c) => isLearning(c) && c.srs.due <= now).length;
  const review = cards.filter((c) => c.srs.state === 'review' && c.srs.due <= endOfDay(now)).length;
  const newCount = cards.filter((c) => c.srs.state === 'new').length;
  const upcoming = cards.filter(isLearning).map((c) => c.srs.due).filter((d) => d > now).sort((a, b) => a - b)[0] || null;
  return {
    learning,
    review,
    newToday: Math.min(Math.max(0, newLeft), newCount),
    newTotal: newCount,
    due: learning + review + Math.min(Math.max(0, newLeft), newCount),
    upcoming,
    mature: cards.filter((c) => c.srs.state === 'review' && c.srs.interval >= MATURE_DAYS).length,
  };
}

export function statusText(srs, now = Date.now()) {
  if (srs.state === 'new') return 'новая';
  if (srs.state !== 'review') return 'изучается';
  if (srs.due <= endOfDay(now)) return 'сегодня';
  return 'через ' + fmtInterval(srs.due - now);
}
