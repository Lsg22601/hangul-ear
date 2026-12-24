// Прогресс хранится в браузере (localStorage) и копируется в облако аккаунта (lib/cloud.js).
import { useSyncExternalStore } from 'react';
import { DEMO_SONG } from '../data/demoSong';
import { LETTERS } from './hangul';
import { newSrs, schedule } from './srs';
import { MEMORY_POINTS } from './memory';

const KEY = 'hangul-ear-v1';
const SAVED_AT = 'hangul-ear-saved-at';
const fresh = () => ({
  version: 1, letters: {}, songs: [structuredClone(DEMO_SONG)], days: [], typingBest: 0,
  cards: [], cardDays: {}, cardSettings: { newPerDay: 10, mode: 'recognize', autoplay: true },
});

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? { ...fresh(), ...JSON.parse(raw) } : fresh();
  } catch {
    return fresh();
  }
}

let state = load();
const listeners = new Set();

function subscribe(cb) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useStore() {
  return useSyncExternalStore(subscribe, () => state);
}

export const getState = () => state;

export function update(mutator) {
  const draft = structuredClone(state);
  mutator(draft);
  state = draft;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    localStorage.setItem(SAVED_AT, String(Date.now()));
  } catch (e) {
    console.error('Не удалось сохранить прогресс', e);
  }
  listeners.forEach((l) => l());
}

export const fmtDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function markActive(d) {
  const t = fmtDay(new Date());
  if (!d.days.includes(t)) d.days.push(t);
}

/* ---------- Журнал по дням и цель ---------- */

// Очки за действия: так считается дневная цель и активность на календаре
export const POINTS = { card: 1, line: 2, letter: 1, speech: 1, grammar: 1, reading: 1, text: 2, drill: 1, talk: 2, memory: 1 };
export const LOG_LABELS = { card: 'карточки', line: 'строки диктанта', letter: 'алфавит', speech: 'произношение', grammar: 'грамматика', reading: 'правила чтения', text: 'тексты', drill: 'тренажёры', talk: 'диалог с ИИ', memory: 'песни по памяти' };

function bump(d, kind, n = 1) {
  const day = ((d.log ??= {})[fmtDay(new Date())] ??= {});
  day[kind] = (day[kind] || 0) + n;
  markActive(d);
}

/** Записать действие в журнал дня (вне других обновлений) */
export function logActivity(kind, n = 1) {
  update((d) => bump(d, kind, n));
}

/** Очки за день; для дней до появления журнала — по ответам карточек */
export function dayPoints(s, key) {
  const l = s.log?.[key];
  if (l) return Object.entries(l).reduce((a, [k, v]) => a + (POINTS[k] || 0) * v, 0);
  const c = s.cardDays?.[key]?.reviews || 0;
  return c || (s.days.includes(key) ? 5 : 0);
}

export const dailyGoal = (s) => s.goal ?? 30;

export function setGoal(n) {
  update((d) => { d.goal = n; });
}

/** Сколько дней подряд вы занимаетесь (сегодня ещё можно успеть) */
export function streak(s) {
  const set = new Set(s.days);
  const d = new Date();
  if (!set.has(fmtDay(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(fmtDay(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export function recordLetter(ch, ok) {
  update((d) => {
    const st = (d.letters[ch] ??= { ok: 0, bad: 0 });
    if (ok) st.ok++;
    else st.bad++;
    bump(d, 'letter');
  });
}

/** Буква выучена: минимум 5 верных ответов и не меньше 80% точности */
export const isLearned = (st) => !!st && st.ok >= 5 && st.ok / (st.ok + st.bad) >= 0.8;

export const lettersLearned = (s) => LETTERS.filter((l) => l.basic && isLearned(s.letters[l.ch])).length;

export function setTypingBest(n) {
  update((d) => {
    if (n > (d.typingBest || 0)) d.typingBest = n;
    markActive(d);
  });
}

export function saveLineProgress(songId, idx, patch) {
  update((d) => {
    const song = d.songs.find((x) => x.id === songId);
    if (!song) return;
    song.progress ??= {};
    const was = song.progress[idx] || {};
    // для «Тренировки дня»: сколько строк сегодня записано до конца (или открыто)
    if ((patch.solved || patch.revealed) && !was.solved && !was.revealed && d.today?.day === fmtDay(new Date())) d.today.lines = (d.today.lines || 0) + 1;
    song.progress[idx] = { ...was, ...patch };
    if (patch.attempts) bump(d, 'line');
    else markActive(d);
  });
}

export function upsertSong(song) {
  update((d) => {
    const i = d.songs.findIndex((x) => x.id === song.id);
    if (i >= 0) d.songs[i] = song;
    else d.songs.push(song);
  });
}

export function deleteSong(id) {
  update((d) => {
    d.songs = d.songs.filter((x) => x.id !== id);
    if (d.memory) delete d.memory[id];
  });
}

export function resetSongProgress(id) {
  update((d) => {
    const s = d.songs.find((x) => x.id === id);
    if (s) s.progress = {};
  });
}

export function songStats(song) {
  const p = Object.values(song.progress || {});
  const done = p.filter((x) => x.solved || x.revealed).length;
  const best = p.map((x) => x.best).filter((x) => x != null);
  return {
    done,
    total: song.lines.length,
    avg: best.length ? best.reduce((a, b) => a + b, 0) / best.length : null,
  };
}

/* ---------- Карточки слов ---------- */

export const cardKey = (ko) => (ko || '').trim().normalize('NFC');

/** Добавляет карточки, пропуская уже существующие слова. Возвращает число добавленных */
export function addCards(items) {
  let added = 0;
  update((d) => {
    d.cards ??= [];
    const have = new Set(d.cards.map((c) => cardKey(c.ko)));
    for (const it of items) {
      const ko = cardKey(it.ko);
      if (!ko || have.has(ko)) continue;
      have.add(ko);
      d.cards.push({
        id: 'c-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        ko,
        ru: (it.ru || '').trim(),
        en: (it.en || '').trim(),
        pron: (it.pron || '').trim(),
        example: (it.example || '').trim(),
        exampleRu: (it.exampleRu || '').trim(),
        note: (it.note || '').trim(),
        source: it.source || 'manual',
        created: Date.now() + added, // сохраняет порядок добавления
        srs: newSrs(),
      });
      added++;
    }
  });
  return added;
}

export function updateCard(id, patch) {
  update((d) => {
    const c = d.cards.find((x) => x.id === id);
    if (c) Object.assign(c, patch);
  });
}

export function deleteCard(id) {
  update((d) => {
    d.cards = d.cards.filter((x) => x.id !== id);
  });
}

/** Удалить сразу несколько карточек (например, целую тему) */
export function deleteCards(ids) {
  const set = new Set(ids);
  update((d) => {
    d.cards = d.cards.filter((x) => !set.has(x.id));
  });
}

export function gradeCard(id, grade) {
  update((d) => {
    const c = d.cards.find((x) => x.id === id);
    if (!c) return;
    const wasNew = c.srs.state === 'new';
    c.srs = schedule(c.srs, grade);
    const day = ((d.cardDays ??= {})[fmtDay(new Date())] ??= { new: 0, reviews: 0 });
    if (wasNew) day.new++;
    day.reviews++;
    if (grade === 1) c.fails = (c.fails || 0) + 1;
    bump(d, 'card');
  });
}

/* ---------- Тренажёры (похожие звуки, спряжение) ---------- */

/** Ответ в тренажёре: kind — 'sounds' | 'conj', key — группа звуков или форма */
export function recordDrill(kind, key, ok) {
  update((d) => {
    const st = (((d.drills ??= {})[kind] ??= {})[key] ??= { ok: 0, bad: 0 });
    if (ok) st.ok++;
    else st.bad++;
    bump(d, 'drill');
  });
}

/* ---------- Тренировка дня ---------- */

/** План тренировки на сегодня: создаётся при первом открытии, хранит отметки шагов */
export function ensureToday(make) {
  const day = fmtDay(new Date());
  if (state.today?.day === day) return state.today;
  update((d) => { d.today = { day, ...make(d) }; });
  return state.today;
}

export function markTodayStep(id) {
  update((d) => {
    if (d.today?.day !== fmtDay(new Date())) return;
    (d.today.done ??= {})[id] = true;
  });
}

/** Счётчик журнала за сегодня (сколько карточек, строк и т.п.) */
export const todayLog = (s, kind) => s.log?.[fmtDay(new Date())]?.[kind] || 0;

/* ---------- Ошибки диктанта ---------- */

/** Сколько раз слово записано с ошибкой, прежде чем оно само станет карточкой */
export const MISTAKE_LIMIT = 2;

/**
 * Отметить слова, записанные в диктанте с ошибкой (по разу на строку).
 * Возвращает слова, которые только что набрали MISTAKE_LIMIT ошибок.
 */
export function recordMistakes(words, info) {
  const hit = [];
  update((d) => {
    const m = (d.mistakes ??= {});
    for (const w of words) {
      const e = (m[w] ??= { n: 0 });
      e.n++;
      e.last = Date.now();
      e.songId = info.songId;
      e.songTitle = info.songTitle;
      e.line = info.line;
      e.lineRu = info.lineRu || '';
      if (e.n === MISTAKE_LIMIT) hit.push(w);
    }
  });
  return hit;
}

/** Слово уже есть в карточках: вернуть его в повторение сегодня */
export function bringCardBack(id) {
  update((d) => {
    const c = d.cards.find((x) => x.id === id);
    if (c && c.srs.state === 'review' && c.srs.due > Date.now()) c.srs = { ...c.srs, due: Date.now() };
  });
}

export function setCardSettings(patch) {
  update((d) => {
    d.cardSettings = { ...d.cardSettings, ...patch };
  });
}

export function todayCardStats(s) {
  return s.cardDays?.[fmtDay(new Date())] || { new: 0, reviews: 0 };
}

/** Сколько новых карточек ещё можно начать сегодня */
export const newLeftToday = (s) => Math.max(0, (s.cardSettings?.newPerDay ?? 10) - todayCardStats(s).new);

export function exportData() {
  return JSON.stringify(state, null, 2);
}

export function importData(json) {
  const data = JSON.parse(json);
  if (!data || !Array.isArray(data.songs)) throw new Error('Это не файл прогресса 한글 Ear');
  update((d) => {
    Object.assign(d, fresh(), data);
  });
}

/* ---------- Уроки грамматики ---------- */

/** Результат теста урока: лучший счёт сохраняется */
export function saveGrammarResult(id, score, total) {
  update((d) => {
    const g = ((d.grammar ??= {})[id] ??= { best: 0, total, tries: 0 });
    g.best = Math.max(g.best, score);
    g.total = total;
    g.tries++;
    g.at = Date.now();
    markActive(d);
  });
}

/** Урок пройден: тест решён хотя бы на 80% */
export const lessonDone = (g) => !!g && g.best / g.total >= 0.8;

/** Урок засчитан: тест урока сдан или тема подтверждена вступительным тестом */
export const isLessonDone = (s, id) => lessonDone(s.grammar?.[id]) || !!s.placement?.known?.includes(id);

/* ---------- Тексты и диалоги ---------- */

/** Результат вопросов к тексту: лучший счёт сохраняется */
export function saveTextResult(id, score, total) {
  update((d) => {
    const t = ((d.texts ??= {})[id] ??= { best: 0, total, tries: 0 });
    t.best = Math.max(t.best, score);
    t.total = total;
    t.tries++;
    t.at = Date.now();
    markActive(d);
  });
}

/** Диктант по тексту: прогресс строки (как у песен: solved / revealed / best / attempts) */
export function saveTextLine(id, idx, patch) {
  update((d) => {
    const t = ((d.texts ??= {})[id] ??= { best: 0, total: 0, tries: 0 });
    const dict = (t.dict ??= {});
    const was = dict[idx] || {};
    if ((patch.solved || patch.revealed) && !was.solved && !was.revealed && d.today?.day === fmtDay(new Date())) d.today.lines = (d.today.lines || 0) + 1;
    dict[idx] = { ...was, ...patch };
    if (patch.attempts) bump(d, 'line');
    else markActive(d);
  });
}

/** Сколько строк текста записано в диктанте (верно или с показанным ответом) */
export const textDictDone = (t, text) => text.lines.filter((_, i) => t?.dict?.[i]?.solved || t?.dict?.[i]?.revealed).length;

/** Текст пройден: на вопросы ответили хотя бы на 80% */
export const textDone = (t) => !!t && t.best / t.total >= 0.8;

/* ---------- Диалог с ИИ ---------- */
// talks[id]: draft — незаконченный разговор {at, level, lines, goals, hints, ended}, last — последний с разбором, n — сколько закончено

export function startTalk(id, level, open) {
  update((d) => {
    ((d.talks ??= {})[id] ??= { n: 0 }).draft = { at: Date.now(), level, lines: [{ who: 'ai', ...open }], goals: [], hints: [], ended: false };
  });
}

/** Реплика ученика и ответ ИИ — вместе: если запрос не удался, в переписке ничего не остаётся */
export function addTalkTurn(id, at, text, turn) {
  update((d) => {
    const t = d.talks?.[id]?.draft;
    if (!t || t.at !== at) return; // пока ждали ответ, разговор начали заново
    t.lines.push({ who: 'me', ko: text }, { who: 'ai', ko: turn.ko, ru: turn.ru });
    t.goals = [...new Set([...t.goals, ...turn.goals])];
    t.hints = turn.hints;
    t.ended = turn.finished;
    bump(d, 'talk');
  });
}

export function finishTalk(id, at, review) {
  update((d) => {
    const t = d.talks?.[id];
    if (t?.draft?.at !== at) return;
    const { hints, ended, ...rest } = t.draft;
    t.last = { ...rest, review };
    t.n++;
    delete t.draft;
    markActive(d);
  });
}

/* ---------- Песня по памяти ---------- */

/** Шаг пройден. memory[songId]: step — самый дальний шаг, days[шаг] — день последнего прохождения (очки раз в день) */
export function finishMemory(songId, step) {
  update((d) => {
    const m = ((d.memory ??= {})[songId] ??= { step: -1, days: {} });
    const day = fmtDay(new Date());
    m.step = Math.max(m.step, step);
    if (m.days[step] !== day) bump(d, 'memory', MEMORY_POINTS);
    m.days[step] = day;
  });
}

/** Рекорд «Дождя слов» */
export function setRainBest(n) {
  update((d) => { if (n > (d.rainBest || 0)) d.rainBest = n; });
}

/** Итог недели закрыт: week — понедельник недели, в которую его закрыли */
export function hideWeek(week) {
  update((d) => { d.weekSeen = week; });
}

/** «Неделя вместе»: имя для других или null, если вы не участвуете */
export function setTeam(team) {
  update((d) => { d.team = team; });
}

/** Подсказки новичку: выключить или вернуть */
export function setTipsOff(off) {
  update((d) => { d.tipsOff = off; });
}

/* ---------- Уровень (급) ---------- */

/** Выбрать уровень вручную (без теста) */
export function setLevel(n) {
  update((d) => {
    d.level = n;
    d.levelAt = Date.now();
  });
}

/** Сохранить итог вступительного теста: уровень, проценты, знакомые и слабые темы */
export function savePlacement(res) {
  update((d) => {
    d.level = res.level;
    d.levelAt = Date.now();
    d.placement = { ...res, at: Date.now() };
    markActive(d);
  });
}

/* ---------- Облако ---------- */

export const STORE_KEY = KEY;
export const subscribeStore = subscribe;
/** Когда прогресс последний раз менялся на этом устройстве (мс) */
export const localSavedAt = () => Number(localStorage.getItem(SAVED_AT) || 0);

/** Подменить весь прогресс (данные из облака); не считается локальной правкой */
export function replaceState(data, savedAt = Date.now()) {
  state = { ...fresh(), ...(data || {}) };
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    localStorage.setItem(SAVED_AT, String(savedAt));
  } catch (e) {
    console.error('Не удалось сохранить прогресс', e);
  }
  listeners.forEach((l) => l());
}

export const freshState = fresh;
