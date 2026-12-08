// Сравнение того, что вы услышали и напечатали, с правильным текстом.
// Слоги выравниваются как в diff, а «почти верные» слоги (ошибка в одной букве) засчитываются частично.
import { strokes } from './hangul.js';

const SKIP = /[\s.,!?~…·'"“”‘’()[\]\-–—:;]/;

function lev(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

/** 1 — одинаковые слоги, 0.67 — отличаются одной буквой из трёх и т.д. */
export function similarity(a, b) {
  if (a === b) return 1;
  const x = strokes(a), y = strokes(b);
  return 1 - lev(x, y) / Math.max(x.length, y.length);
}

/**
 * chars: [{ch, status: 'ok'|'near'|'wrong'|'missing'|'skip', typed}]
 * accuracy: 0..1, perfect: всё совпало
 */
export function compareLine(target, typed) {
  const tChars = [...target.normalize('NFC')];
  const tIdx = [];
  tChars.forEach((ch, i) => { if (!SKIP.test(ch)) tIdx.push(i); });
  const T = tIdx.map((i) => tChars[i]);
  const U = [...typed.normalize('NFC')].filter((ch) => !SKIP.test(ch));
  const n = T.length, m = U.length;

  const sim = Array.from({ length: n }, (_, i) => Array.from({ length: m }, (_, j) => similarity(T[i], U[j])));
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;
  for (let i = 1; i <= n; i++)
    for (let j = 1; j <= m; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (1 - sim[i - 1][j - 1]));

  const res = new Array(n);
  let extras = 0, i = n, j = m;
  const eq = (a, b) => Math.abs(a - b) < 1e-9;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && eq(dp[i][j], dp[i - 1][j - 1] + 1 - sim[i - 1][j - 1])) {
      const s = sim[i - 1][j - 1];
      res[i - 1] = { status: s === 1 ? 'ok' : s >= 0.5 ? 'near' : 'wrong', typed: U[j - 1], sim: s };
      i--; j--;
    } else if (i > 0 && eq(dp[i][j], dp[i - 1][j] + 1)) {
      res[i - 1] = { status: 'missing', typed: '', sim: 0 };
      i--;
    } else {
      extras++;
      j--;
    }
  }

  let credit = 0, ok = 0, near = 0, wrong = 0, missing = 0;
  res.forEach((r) => {
    if (r.status === 'ok') { credit += 1; ok++; }
    else if (r.status === 'near') { credit += 0.5; near++; }
    else if (r.status === 'wrong') wrong++;
    else missing++;
  });

  let k = 0;
  const chars = tChars.map((ch, idx) =>
    tIdx[k] === idx ? { ch, ...res[k++] } : { ch, status: 'skip', typed: '' },
  );

  return {
    chars,
    accuracy: n + extras ? credit / (n + extras) : 1,
    perfect: n > 0 && ok === n && extras === 0,
    ok, near, wrong, missing, extras, total: n,
  };
}
