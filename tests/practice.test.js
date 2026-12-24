// Песня по памяти, счётные слова, «Дождь слов», прописи, итоги недели, «Неделя вместе».
import { describe, expect, it } from 'vitest';
import { isHidden, memoryLines } from '../src/lib/memory';
import { COUNTERS, COUNT_ITEMS, makeCount } from '../src/lib/counters';
import { hasPic } from '../src/components/CountPic';
import { rainPool, shortRu, fallTime, gapTime, syllableBank, sameMeaning } from '../src/lib/rain';
import { strokePaths } from '../src/lib/writing';
import { LETTERS, CHO, JUNG, JONG, compose } from '../src/lib/hangul';
import { monday, weekDays, weekPoints, weekSummary } from '../src/lib/week';
import { teamView, teamError, cleanName } from '../src/lib/teamView';
import { fmtDay } from '../src/lib/storage';

const none = (bad) => expect(bad).toEqual([]);

describe('песня по памяти', () => {
  const share = (step) => Array.from({ length: 60 }, (_, n) => isHidden(step, n)).filter(Boolean).length / 60;
  it('скрывает ничего, треть, половину и всё', () => expect([0, 1, 2, 3].map(share)).toEqual([0, 1 / 3, 1 / 2, 1]));
  it('скрытое слово дальше не открывается', () => {
    for (let n = 0; n < 12; n++) for (let st = 1; st < 3; st++) if (isHidden(st, n)) expect(isHidden(st + 1, n)).toBe(true);
  });
  it('нумерует слова насквозь, знаки без хангыля не прячет', () => {
    const l = memoryLines({ lines: [{ ko: '오늘 밤 - 도' }, { ko: '너를' }] });
    expect(l[0].words.map((w) => w.n)).toEqual([0, 1, -1, 2]);
    expect(l[1].words).toEqual([{ w: '너를', n: 3 }]);
  });
});

describe('счётные слова', () => {
  it('у каждого счётного слова есть предметы, у предмета — рисунок', () => {
    none(COUNTERS.filter((c) => !COUNT_ITEMS.some((x) => x.c === c.id)).map((c) => c.id));
    none(COUNT_ITEMS.filter((x) => !hasPic(x.pic) || !COUNTERS.some((c) => c.id === x.c)).map((x) => x.ko));
  });
  it('четыре разных варианта, верный среди них', () => {
    for (const item of COUNT_ITEMS) for (let n = 1; n <= 6; n++) for (let k = 0; k < 10; k++) {
      const q = makeCount(item, n);
      expect(new Set(q.options).size, `${item.ko} ${n}: ${q.options}`).toBe(4);
      expect(q.options).toContain(q.right);
    }
  });
  it('форма числа перед счётным словом', () => expect([1, 2, 3, 4, 5].map((n) => makeCount(COUNT_ITEMS[0], n).right)).toEqual(['한 마리', '두 마리', '세 마리', '네 마리', '다섯 마리']));
});

describe('дождь слов', () => {
  const card = (ko, ru, state = 'review') => ({ ko, ru, srs: { state } });
  it('короткий перевод', () => expect([shortRu('живот; корабль; груша'), shortRu('рука (кисть)')]).toEqual(['живот', 'рука']));
  it('берёт карточки, добирает словами уровня, без повторов и фраз', () => {
    const p = rainPool([card('바다', 'море'), card('바다', 'море'), card('안녕히 가세요', 'до свидания')], [card('하늘', 'небо'), card('바다', 'море')], 2);
    expect(p.words.map((w) => w.ko)).toEqual(['바다', '하늘']);
    expect(p.extra).toBe(1);
  });
  it('засчитывает слово с тем же переводом', () => {
    const m = sameMeaning([card('너', 'ты'), card('그대', 'Ты (в песнях)'), card('나', 'я')]);
    expect([...m.get('ты')]).toEqual(['너', '그대']);
  });
  it('ускоряется, но не бесконечно', () => {
    expect(fallTime(5)).toBeLessThan(fallTime(0));
    expect([fallTime(999), gapTime(999)]).toEqual([7000, 1900]);
  });
  it('из слогов можно собрать слово, даже с одинаковыми слогами', () => {
    for (const ko of ['바나나', '하늘', '비']) {
      const bank = syllableBank(ko, ['친구', '노래', '시간', '사랑', '하늘']);
      expect(bank.length).toBe(8);
      for (const ch of new Set(ko)) expect(bank.filter((x) => x === ch).length).toBe([...ko].filter((x) => x === ch).length);
    }
  });
});

describe('прописи', () => {
  const inside = (d) => d.match(/-?[\d.]+/g).map(Number).every((v) => v >= 0 && v <= 300);
  it('число черт у букв', () => {
    const want = { 'ㄱ': 1, 'ㄴ': 1, 'ㄷ': 2, 'ㄹ': 3, 'ㅁ': 3, 'ㅂ': 4, 'ㅅ': 2, 'ㅇ': 1, 'ㅈ': 2, 'ㅊ': 3, 'ㅋ': 2, 'ㅌ': 3, 'ㅍ': 4, 'ㅎ': 3, 'ㅏ': 2, 'ㅑ': 3, 'ㅓ': 2, 'ㅕ': 3, 'ㅗ': 2, 'ㅛ': 3, 'ㅜ': 2, 'ㅠ': 3, 'ㅡ': 1, 'ㅣ': 1, 'ㄲ': 2, 'ㅃ': 8, 'ㅐ': 3, 'ㅔ': 3, 'ㅘ': 4, 'ㅢ': 2 };
    for (const [ch, n] of Object.entries(want)) expect(strokePaths(ch).length, ch).toBe(n);
    none(LETTERS.filter((l) => !strokePaths(l.ch).every(inside)).map((l) => l.ch));
  });
  it('рисует любой слог, не выходя за поле', () => {
    const bad = [];
    for (const c of CHO) for (const v of JUNG) for (const j of JONG) {
      const ch = compose(c, v, j);
      if (!strokePaths(ch).every(inside)) bad.push(ch);
    }
    none(bad);
  });
});

describe('итоги недели', () => {
  const now = new Date(2026, 11, 24, 12); // четверг
  const at = (m, d) => new Date(2026, m, d, 12).getTime();
  const base = { log: {}, days: [], cards: [], songs: [], mistakes: {} };
  it('неделя с понедельника по воскресенье', () => {
    expect(fmtDay(monday(now))).toBe('2026-12-21');
    expect(fmtDay(monday(new Date(2026, 11, 27)))).toBe('2026-12-21');
    expect(weekDays(now, 1).map(fmtDay)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
  });
  it('считает только прошлую неделю и сравнивает с позапрошлой', () => {
    const s = { ...base, log: { '2026-12-13': { card: 4 }, '2026-12-14': { card: 10, line: 2 }, '2026-12-20': { card: 6 }, '2026-12-21': { card: 99 } },
      cards: [{ ko: '바다', created: at(11, 15), srs: {} }, { ko: '산', created: at(11, 22), srs: {} }] };
    const w = weekSummary(s, [], now);
    expect(w).toMatchObject({ key: '2026-12-21', total: 20, diff: 16, active: 2, newWords: 1, lines: 2 });
    expect(weekPoints(s, now)).toBe(99);
  });
  it('советы: трудные слова, песня, урок; без данных — тренировка дня', () => {
    expect(weekSummary(base, [], now).todo.map((t) => t.to)).toEqual(['/today']);
    const s = { ...base, mistakes: { '하늘': { n: 3, last: at(11, 16) }, '물': { n: 9, last: at(11, 2) } }, songs: [{ id: 'a', title: 'А', lines: [1, 2, 3], progress: { 0: { solved: true } } }] };
    const w = weekSummary(s, [{ id: 'l1', title: 'Урок' }], now);
    expect(w.hard.map((x) => x.ko)).toEqual(['하늘']);
    expect(w.todo.map((t) => t.to)).toEqual(['/cards', '/dictation/a', '/grammar/l1']);
  });
});

describe('неделя вместе', () => {
  it('старая неделя — ноль очков, цель общая, порядок по очкам', () => {
    const v = teamView([{ user_id: 'a', name: 'Аня', week: '2026-12-14', points: 500, goal: 150 }, { user_id: 'b', name: 'Боря', week: '2026-12-21', points: 40, goal: 75 }], 'a', '2026-12-21');
    expect(v).toEqual({ joined: true, total: 40, goal: 225, list: [{ name: 'Боря', me: false, goal: 75, points: 40 }, { name: 'Аня', me: true, goal: 150, points: 0 }] });
  });
  it('ошибки и имя', () => {
    expect([teamError({ code: 'PGRST205' }), teamError({ message: 'Failed to fetch' }), teamError({ code: '42501' })]).toEqual(['setup', 'net', 'other']);
    expect(cleanName('  Аня \n  К. ')).toBe('Аня К.');
  });
});
