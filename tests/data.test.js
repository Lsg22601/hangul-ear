// Содержимое сайта: у каждого теста есть верный ответ, ссылки и иконки существуют, ничего не повторяется.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/data/grammar';
import { LEVELS, levelQuestions, PER_LEVEL, PLACEMENT, TEST_TOP } from '../src/data/levels';
import { SOUND_GROUPS } from '../src/data/soundPairs';
import { TALKS } from '../src/data/talks';
import { TEXTS } from '../src/data/texts';
import { TOPICS } from '../src/data/topicDecks';
import { UPDATES } from '../src/data/updates';
import { ICONS } from '../src/components/Icon';
import { NAV } from '../src/nav';
import { fillBlank } from '../src/lib/hangul';

const HANGUL = /[가-힣]/;
const dupes = (list) => list.filter((x, i) => list.indexOf(x) !== i);
/** Проверить всё и показать сразу все нарушения, а не первое */
const none = (bad) => expect(bad).toEqual([]);
const badQuiz = (q) => !q.q || q.options.length < 2 || dupes(q.options).length > 0 || !(q.a >= 0 && q.a < q.options.length) || q.options.some((o) => !o);

describe('уроки', () => {
  it('id не повторяются', () => none(dupes(LESSONS.map((l) => l.id))));
  it('есть объяснение, примеры и тест', () => none(LESSONS.filter((l) => !l.title || !l.explain?.length || !l.examples?.length || !l.quiz?.length).map((l) => l.id)));
  it('у каждого вопроса есть верный ответ, варианты не повторяются', () => none(LESSONS.flatMap((l) => l.quiz.filter(badQuiz).map((q) => `${l.id}: ${q.q}`))));
  it('примеры на корейском и с переводом', () => none(LESSONS.flatMap((l) => l.examples.filter((e) => !HANGUL.test(e.ko) || !e.ru).map((e) => `${l.id}: ${e.ko}`))));
  it('верный ответ озвучивается без отдельной буквы', () => none(LESSONS.flatMap((l) => l.quiz.filter((q) => q.q.includes('___') && !q.q.includes('→'))
    .map((q) => fillBlank(q.q, q.options[q.a])).filter((x) => x.includes('_')).map((x) => `${l.id}: ${x}`))));
  it('шаблон поиска в песнях — рабочий', () => none(LESSONS.filter((l) => { try { return l.find && !new RegExp(l.find); } catch { return true; } }).map((l) => l.id)));
});

describe('вступительный тест', () => {
  it('вопросы верны и ссылаются на существующие уроки', () => {
    const ids = new Set(LESSONS.map((l) => l.id));
    none(PLACEMENT.filter((q) => badQuiz(q) || (q.lesson && !ids.has(q.lesson))).map((q) => `${q.level}: ${q.q} (${q.lesson})`));
  });
  it('на уровень приходится 10 вопросов, после перемешивания ответ тот же', () => {
    for (let n = 1; n <= TEST_TOP; n++) {
      const qs = levelQuestions(n);
      expect(qs).toHaveLength(PER_LEVEL);
      for (const q of qs) {
        const src = PLACEMENT.find((x) => x.level === n && x.q === q.q && x.options.includes(q.options[q.a]) && x.options[x.a] === q.options[q.a]);
        expect(src, q.q).toBeTruthy();
      }
    }
  });
});

describe('слова, тексты, звуки', () => {
  it('темы и слова не повторяются', () => {
    none(dupes(TOPICS.map((t) => t.id)));
    none(dupes(TOPICS.flatMap((t) => t.words.map((w) => w.ko))));
  });
  it('у слова есть хангыль, чтение и перевод', () => none(TOPICS.flatMap((t) => t.words.filter((w) => !HANGUL.test(w.ko) || !w.pron || !w.ru).map((w) => `${t.id}: ${w.ko}`))));
  it('тексты: id, перевод строк, вопросы', () => {
    none(dupes(TEXTS.map((t) => t.id)));
    none(TEXTS.flatMap((t) => [...t.lines.filter((l) => !HANGUL.test(l.ko) || !l.ru).map((l) => `${t.id}: ${l.ko}`), ...t.questions.filter(badQuiz).map((q) => `${t.id}: ${q.q}`)]));
  });
  it('в наборах похожих звуков варианты различаются', () => none(SOUND_GROUPS.flatMap((g) => g.sets.filter((x) => x.length < 2 || dupes(x).length))));
});

describe('диалоги с ИИ', () => {
  it('у каждой ситуации есть роль, начало, фразы и 3 задачи', () => {
    none(dupes(TALKS.map((t) => t.id)));
    none(TALKS.filter((t) => !t.role || !t.scene || !HANGUL.test(t.open?.ko) || !t.open.ru || t.goals.length !== 3 || t.phrases.length < 3
      || t.phrases.some((p) => !HANGUL.test(p.ko) || !p.ru) || !LEVELS.some((l) => l.n === t.level)).map((t) => t.id));
  });
});

describe('меню, обновления, иконки', () => {
  const pages = new Set([...NAV.filter((n) => n[0] !== 'sep').map((n) => n[0]), 'level', '']);
  it('обновления: свои id и рабочие ссылки', () => {
    none(dupes(UPDATES.map((u) => u.id)));
    none(UPDATES.flatMap((u) => u.items.filter((i) => i.to && !pages.has(i.to.split('/')[1])).map((i) => `${u.id}: ${i.to}`)));
  });
  it('все иконки нарисованы', () => {
    const files = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? files(p) : /\.jsx$/.test(p) ? [p] : []; });
    const used = [...NAV.filter((n) => n[0] !== 'sep').map((n) => n[1]), ...TOPICS.map((t) => t.icon), ...TALKS.map((t) => t.icon), ...UPDATES.flatMap((u) => u.items.map((i) => i.icon)),
      ...files('src').flatMap((f) => [...readFileSync(f, 'utf8').matchAll(/<Icon name="(\w+)"/g)].map((m) => m[1]))];
    none([...new Set(used)].filter((n) => !ICONS[n]));
  });
  it('у каждого пункта меню есть страница', () => {
    const app = readFileSync('src/App.jsx', 'utf8');
    none(NAV.filter((n) => n[0] !== 'sep' && !new RegExp(`\\b${n[0]}: \\(\\) => import\\(`).test(app)).map((n) => n[0]));
  });
});
