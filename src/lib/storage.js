// Весь прогресс хранится в браузере (localStorage). Сервер не нужен.
import { useSyncExternalStore } from 'react';
import { DEMO_SONG } from '../data/demoSong';
import { LETTERS } from './hangul';

const KEY = 'hangul-ear-v1';
const fresh = () => ({ version: 1, letters: {}, songs: [structuredClone(DEMO_SONG)], days: [], typingBest: 0 });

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

export function update(mutator) {
  const draft = structuredClone(state);
  mutator(draft);
  state = draft;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error('Не удалось сохранить прогресс', e);
  }
  listeners.forEach((l) => l());
}

const fmtDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

function markActive(d) {
  const t = fmtDay(new Date());
  if (!d.days.includes(t)) d.days.push(t);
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
    markActive(d);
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
    song.progress[idx] = { ...song.progress[idx], ...patch };
    markActive(d);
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
