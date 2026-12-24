// Семьи слов: каждое слово есть в темах, содержит свой слог, «чужие» слова действительно не из этой семьи.
import { describe, expect, it } from 'vitest';
import { FAMILIES, familiesOf } from '../src/data/families';
import { TOPICS } from '../src/data/topicDecks';
import { ICONS } from '../src/components/Icon';

const have = new Set(TOPICS.flatMap((t) => t.words.map((w) => w.ko)));
const none = (bad) => expect(bad).toEqual([]);

describe('семьи слов', () => {
  it('id не повторяются, иконки есть', () => {
    expect(new Set(FAMILIES.map((f) => f.id)).size).toBe(FAMILIES.length);
    none(FAMILIES.filter((f) => !ICONS[f.icon] || !/^\p{Script=Han}$/u.test(f.hanja)).map((f) => f.id));
  });
  it('слова есть в темах, содержат слог и не повторяются', () => none(FAMILIES.flatMap((f) => f.words
    .filter((w, i) => !have.has(w) || !w.includes(f.ko) || f.words.indexOf(w) !== i).map((w) => `${f.id}: ${w}`))));
  it('в семье не меньше четырёх слов', () => none(FAMILIES.filter((f) => f.words.length < 4).map((f) => f.id)));
  it('чужие слова: есть в темах, с тем же слогом, но не в семье', () => none(FAMILIES.flatMap((f) => f.not
    .filter(([w]) => !have.has(w) || !w.includes(f.ko) || f.words.includes(w)).map(([w]) => `${f.id}: ${w}`))));
  it('слово не попадает в две семьи с одним слогом', () => none([...new Set(FAMILIES.flatMap((f) => f.words))].filter((w) => {
    const ko = familiesOf(w).map((f) => f.ko);
    return new Set(ko).size !== ko.length;
  })));
});
