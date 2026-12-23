// Сверка диктанта, раскладка, слова с ошибками, разбор текста песни.
import { describe, expect, it } from 'vitest';
import { compareLine, similarity } from '../src/lib/compare';
import { compose, decompose, fillBlank, keysFor, LETTERS } from '../src/lib/hangul';
import { wrongWords } from '../src/lib/mistakes';
import { parseLyrics, serializeLyrics } from '../src/lib/lyrics';

const statuses = (a, b) => compareLine(a, b).chars.map((c) => c.status);

describe('сверка по буквам', () => {
  it('верная запись, в том числе без пробелов и знаков и в разложенном виде', () => {
    for (const typed of ['별이 빛나요', '별이빛나요', '별이 빛나요!', '별이 빛나요'.normalize('NFD')]) {
      const r = compareLine('별이 빛나요.', typed);
      expect(r.perfect, typed).toBe(true);
      expect(r.accuracy).toBe(1);
    }
  });
  it('одна неверная буква — «почти», чужой слог — «неверно», пропуск — «пропущено»', () => {
    expect(statuses('빛', '빗')).toEqual(['near']);
    expect(statuses('가나', '가소')).toEqual(['ok', 'wrong']);
    expect(statuses('별이 빛나요', '별이 나요')).toEqual(['ok', 'ok', 'skip', 'missing', 'ok', 'ok']);
  });
  it('лишние слоги снижают точность', () => {
    const r = compareLine('가요', '가요요');
    expect(r.extras).toBe(1);
    expect(r.perfect).toBe(false);
    expect(r.accuracy).toBeLessThan(1);
  });
  it('пустой ввод — ноль', () => {
    expect(compareLine('가요', '').accuracy).toBe(0);
    expect(compareLine('가요', '').perfect).toBe(false);
  });
  it('похожесть слогов', () => {
    expect(similarity('가', '가')).toBe(1);
    expect(similarity('빛', '빗')).toBeCloseTo(2 / 3);
  });
  it('в «Мои ошибки» попадают только слова с ошибкой, без знаков', () => {
    expect(wrongWords(compareLine('오늘 밤, 별이 빛나요', '오늘 방 별이 빈나요'))).toEqual(['밤', '빛나요']);
    expect(wrongWords(compareLine('오늘 밤', '오늘 밤'))).toEqual([]);
  });
});

describe('хангыль', () => {
  it('любой слог разбирается и собирается обратно', () => {
    for (let c = 0xac00; c <= 0xd7a3; c++) {
      const ch = String.fromCharCode(c);
      if (compose(...decompose(ch)) !== ch) throw new Error(ch);
    }
  });
  it('клавиши раскладки', () => {
    expect(keysFor('빛')).toEqual(['Q', 'L', 'C']);
    expect(keysFor('왜')).toEqual(['D', 'H', 'O']);
    expect(keysFor('까')).toEqual(['Shift+R', 'K']);
    for (const l of LETTERS) expect(keysFor(l.ch).join(''), l.ch).toMatch(/^[A-Zhift+]+$/);
  });
  it('пропуск в тесте урока склеивается с буквой варианта', () => {
    expect(fillBlank('많이 바쁘___', 'ㄹ 텐데')).toBe('많이 바쁠 텐데');
    expect(fillBlank('학생___', '이에요')).toBe('학생이에요');
    expect(fillBlank('저___ 가요', '는')).toBe('저는 가요');
  });
});

describe('текст песни', () => {
  it('строки с временем и переводом', () => {
    const { lines, errors } = parseLyrics('[0:12.5] 별이 빛나 | звезда сияет | star\n\n# заметка\n안녕');
    expect(errors).toEqual([]);
    expect(lines).toEqual([
      { start: 12.5, end: null, ko: '별이 빛나', ru: 'звезда сияет', en: 'star' },
      { start: null, end: null, ko: '안녕', ru: '', en: '' },
    ]);
    expect(parseLyrics(serializeLyrics(lines, true)).lines).toEqual(lines);
  });
  it('субтитры .srt', () => {
    const { lines } = parseLyrics('1\n00:00:01,000 --> 00:00:03,500\n<i>안녕</i>\n\n2\n00:01:00,000 --> 00:01:02,000\n잘 가');
    expect(lines.map((l) => [l.start, l.end, l.ko])).toEqual([[1, 3.5, '안녕'], [60, 62, '잘 가']]);
  });
});
