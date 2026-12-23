import { describe, expect, it, test } from 'vitest';
import { cyrillic, pronounce, RULES } from '../src/lib/pronounce';

describe('правила чтения', () => {
  test.each([
    // связывание
    ['음악', '으막'], ['한국어', '한구거'], ['옷이', '오시'], ['읽어요', '일거요'], ['앉아요', '안자요'], ['있어요', '이써요'],
    // ㅎ
    ['좋아요', '조아요'], ['많이', '마니'], ['싫어요', '시러요'], ['좋다', '조타'], ['축하해요', '추카해요'], ['입학', '이팍'], ['많다', '만타'], ['그렇게', '그러케'],
    // ассимиляция
    ['합니다', '함니다'], ['작년', '장년'], ['거짓말', '거진말'], ['종로', '종노'], ['국립', '궁닙'], ['신라', '실라'], ['설날', '설랄'],
    // палатализация, напряжение, патчим
    ['같이', '가치'], ['굳이', '구지'], ['해돋이', '해도지'], ['닫히다', '다치다'], ['학교', '학꾜'], ['식당', '식땅'], ['듣기', '듣끼'], ['앉다', '안따'],
    ['꽃', '꼳'], ['부엌', '부억'], ['앞', '압'], ['값', '갑'], ['닭', '닥'],
  ])('%s → [%s]', (word, said) => { expect(pronounce(word).said).toBe(said); });

  it('в живой речи ㅎ ослабевает', () => {
    expect(pronounce('전화', { casual: true }).said).toBe('저놔');
    expect(pronounce('전화').said).toBe('전화');
  });

  it('пробелы и знаки остаются на месте', () => {
    expect(pronounce('네, 감사합니다!').said).toBe('네, 감사함니다!');
    expect(pronounce('').said).toBe('');
  });

  it('примеры каждого правила действительно показывают это правило', () => {
    for (const [id, r] of Object.entries(RULES)) for (const ex of r.examples) {
      expect(pronounce(ex, { casual: !!r.casual }).rules, `${id}: ${ex}`).toContain(id);
    }
  });

  it('кириллица', () => {
    expect(cyrillic('감사합니다')).toBe('камсахамнида');
    expect(cyrillic('한국')).toBe('хангук');
  });
});
