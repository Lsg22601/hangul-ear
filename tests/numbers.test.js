import { describe, expect, it, test } from 'vitest';
import { checkNumber, digits, native, NUMBER_KINDS, sino } from '../src/lib/numbers';

describe('числа', () => {
  test.each([[0, '영'], [1, '일'], [10, '십'], [16, '십육'], [21, '이십일'], [100, '백'], [365, '삼백육십오'], [1000, '천'],
    [2026, '이천이십육'], [10000, '만'], [15000, '만 오천'], [120000, '십이만'], [99999, '구만 구천구백구십구']])('сино-корейское %i', (n, ko) => {
    expect(sino(n)).toBe(ko);
  });

  test.each([[1, '하나', '한'], [3, '셋', '세'], [4, '넷', '네'], [10, '열', '열'], [12, '열둘', '열두'], [20, '스물', '스무'],
    [21, '스물하나', '스물한'], [35, '서른다섯', '서른다섯'], [99, '아흔아홉', '아흔아홉']])('исконное %i', (n, ko, counter) => {
    expect(native(n)).toBe(ko);
    expect(native(n, true)).toBe(counter);
  });

  it('понимает разные записи ответа', () => {
    expect(digits('15 000')).toBe('15000');
    for (const x of ['3:05', '3.05', '03:05', '3:5', '305']) expect(checkNumber('time', x, '305'), x).toBe(true);
    expect(checkNumber('time', '7', '700')).toBe(true);
    expect(checkNumber('time', '3:50', '305')).toBe(false);
    expect(checkNumber('date', '25.12', '2512')).toBe(true);
    expect(checkNumber('date', '12.25', '2512')).toBe(false);
    expect(checkNumber('phone', '010-1234-5678', '01012345678')).toBe(true);
    expect(checkNumber('phone', '10-1234-5678', '01012345678')).toBe(false);
    expect(checkNumber('price', '', '500')).toBe(false);
  });

  it('верный ответ, показанный ученику, всегда засчитывается', () => {
    for (const k of NUMBER_KINDS) for (let i = 0; i < 300; i++) {
      const t = k.make(1 + (i % 2));
      expect(checkNumber(k.id, k.id === 'native' ? t.answer : t.show, t.answer), `${k.id}: ${t.show}`).toBe(true);
      expect(t.ko).toMatch(/^[가-힣 ,]+$/);
    }
  });

  it('июнь и октябрь — 유월 и 시월', () => {
    const date = NUMBER_KINDS.find((k) => k.id === 'date');
    for (let i = 0; i < 500; i++) expect(date.make().ko).not.toMatch(/육월|십월/);
  });
});
