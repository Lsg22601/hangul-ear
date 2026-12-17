// Числа по-корейски для тренажёра «на слух»: сино-корейские (일, 이, 삼…) и исконные (하나, 둘…),
// цены, время, даты и телефоны. Каждое задание: что озвучить (ko), правильный ответ цифрами и подпись.

const SINO = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
const UNITS = ['', '십', '백', '천'];

/** До 9999: 1 перед 십/백/천 не произносится (십, 백, 천) */
function sino4(n) {
  let out = '';
  const ds = String(n).padStart(4, '0').split('').map(Number);
  ds.forEach((d, i) => {
    const u = 3 - i;
    if (!d) return;
    out += (d === 1 && u > 0 ? '' : SINO[d]) + UNITS[u];
  });
  return out;
}

/** Сино-корейское число до 99 999 999: 15000 → 만 오천, 120000 → 십이만 */
export function sino(n) {
  if (n === 0) return '영';
  const man = Math.floor(n / 10000), rest = n % 10000;
  let out = '';
  if (man) out += (man === 1 ? '' : sino4(man)) + '만';
  if (rest) out += (out ? ' ' : '') + sino4(rest);
  return out;
}

const NATIVE_ONES = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉'];
const NATIVE_ONES_C = ['', '한', '두', '세', '네', '다섯', '여섯', '일곱', '여덟', '아홉']; // перед счётным словом
const NATIVE_TENS = ['', '열', '스물', '서른', '마흔', '쉰', '예순', '일흔', '여든', '아흔'];

/** Исконное число 1–99; counter=true — форма перед счётным словом (한 개, 스무 살) */
export function native(n, counter = false) {
  const t = Math.floor(n / 10), o = n % 10;
  if (counter && o === 0 && t === 2) return '스무';
  return NATIVE_TENS[t] + (counter ? NATIVE_ONES_C : NATIVE_ONES)[o];
}

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

/** Цифры ответа без разделителей: «15 000» → «15000», «3:05» → «305» */
export const digits = (x) => String(x).replace(/\D/g, '').replace(/^0+(?=\d)/, '');

const COUNTERS = [
  ['개', 'штук', 'сколько штук'], ['명', 'человек', 'сколько человек'], ['살', 'лет', 'сколько лет (возраст)'],
  ['잔', 'чашек', 'сколько чашек'], ['권', 'книг', 'сколько книг'], ['마리', 'животных', 'сколько животных'],
];
const MONTH = (m) => (m === 6 ? '유월' : m === 10 ? '시월' : sino(m) + '월');

export const NUMBER_KINDS = [
  {
    id: 'sino', name: 'Числа 일, 이, 삼', hint: 'напишите число цифрами',
    make: (lvl) => { const n = lvl > 1 ? rnd(11, 99999) : pick([rnd(1, 99), rnd(100, 999), rnd(1000, 9999)]); return { ko: sino(n), answer: String(n), show: n.toLocaleString('ru-RU') }; },
  },
  {
    id: 'native', name: 'Счёт 하나, 둘', hint: 'сколько? — цифрами',
    make: () => {
      const [c, ru, q] = pick(COUNTERS);
      const n = c === '살' ? rnd(1, 49) : rnd(1, 20);
      return { ko: `${native(n, true)} ${c}`, answer: String(n), show: `${n} ${ru}`, q };
    },
  },
  {
    id: 'price', name: 'Цены 원', hint: 'сколько стоит? — цифрами',
    make: () => {
      const n = pick([rnd(1, 99) * 100, rnd(10, 99) * 500, rnd(1, 30) * 1000, rnd(10, 250) * 1000]);
      return { ko: `${sino(n)} 원`, answer: String(n), show: `${n.toLocaleString('ru-RU')} вон`, q: 'Сколько стоит?' };
    },
  },
  {
    id: 'time', name: 'Время 시, 분', hint: 'часы:минуты, например 3:25',
    make: () => {
      const h = rnd(1, 12), m = pick([0, 30, rnd(1, 11) * 5]);
      const ko = `${native(h, true)} 시` + (m === 0 ? '' : m === 30 && Math.random() < 0.5 ? ' 반' : ` ${sino(m)} 분`);
      return { ko, answer: `${h}${String(m).padStart(2, '0')}`, show: `${h}:${String(m).padStart(2, '0')}`, q: 'Который час? (часы — исконные числа, минуты — 일, 이, 삼)' };
    },
  },
  {
    id: 'date', name: 'Даты 월, 일', hint: 'день.месяц, например 25.12',
    make: () => {
      const m = rnd(1, 12), d = rnd(1, 28 + (m === 2 ? 0 : 2));
      return { ko: `${MONTH(m)} ${sino(d)} 일`, answer: `${d}${String(m).padStart(2, '0')}`, show: `${d}.${String(m).padStart(2, '0')}`, q: 'Какое число? Внимание: 6 — 유월, 10 — 시월' };
    },
  },
  {
    id: 'phone', name: 'Телефоны 공, 일', hint: 'цифры номера, дефисы можно не ставить',
    make: () => {
      const parts = ['010', String(rnd(1000, 9999)), String(rnd(1000, 9999))];
      const say = (p) => [...p].map((d) => (d === '0' ? '공' : SINO[+d])).join(' ');
      return { ko: parts.map(say).join(', '), answer: parts.join(''), show: parts.join('-'), q: 'Какой номер? 0 читается 공' };
    },
  },
];

/** Сравнение ответа: для времени и даты разрешаем «3.05», «3:5», «03:05» и т.п. */
export function checkNumber(kind, input, answer) {
  if (kind === 'time' || kind === 'date') {
    const nums = input.match(/\d+/g) || [];
    if (nums.length === 1 && nums[0].length >= 3) return digits(nums[0]) === digits(answer); // «325»
    if (nums.length < (kind === 'time' && answer.endsWith('00') ? 1 : 2)) return false;
    const [a, b = '0'] = nums.map(Number);
    return `${a}${String(b).padStart(2, '0')}` === answer;
  }
  if (kind === 'phone') return input.replace(/\D/g, '') === answer;
  return digits(input) === digits(answer);
}
