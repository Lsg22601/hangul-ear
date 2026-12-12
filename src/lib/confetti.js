// Праздничный салют из букв хангыля: строка без ошибок, цель дня, пройденный урок.
const JAMO = 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎㅏㅑㅓㅕㅗㅛㅜㅠㅡㅣ한글별좋아';
const COLORS = ['var(--accent)', '#6c8cff', '#3ccf8e', '#ffc35c'];

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Разлёт букв из точки (по умолчанию — центр экрана) или из центра элемента.
 * @param {{ el?: Element, x?: number, y?: number, count?: number }} [o]
 */
export function confetti(o = {}) {
  if (reduceMotion()) return;
  let { x, y } = o;
  if (o.el) {
    const r = o.el.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.top + r.height / 2;
  }
  x ??= window.innerWidth / 2;
  y ??= window.innerHeight / 3;
  const box = document.createElement('div');
  box.className = 'confetti';
  box.setAttribute('aria-hidden', 'true');
  const n = o.count || 42;
  for (let i = 0; i < n; i++) {
    const s = document.createElement('span');
    s.textContent = JAMO[Math.floor(Math.random() * JAMO.length)];
    const a = Math.random() * Math.PI * 2;
    const d = 90 + Math.random() * 170;
    s.style.cssText =
      `left:${x}px;top:${y}px;color:${COLORS[i % COLORS.length]};font-size:${14 + Math.random() * 16}px;` +
      `--x:${Math.cos(a) * d}px;--y:${Math.sin(a) * d - 60}px;--r:${Math.random() * 360 - 180}deg;` +
      `animation-duration:${0.9 + Math.random() * 0.6}s`;
    box.appendChild(s);
  }
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 1700);
}
