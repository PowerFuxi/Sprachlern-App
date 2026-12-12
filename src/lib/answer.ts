/** Vergleicht eine getippte Antwort tolerant (Groß/Klein, Apostrophe, Leerzeichen). */
export function normalize(s: string, stripAccents = false): string {
  let out = s.toLowerCase().trim().replace(/[’‘`´]/g, "'").replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
  if (stripAccents) out = out.normalize('NFD').replace(/[̀-ͯ]/g, '');
  return out;
}

export type Check = 'correct' | 'accent' | 'wrong';

export function checkAnswer(input: string, accepted: string[]): Check {
  const n = normalize(input);
  if (accepted.some((a) => normalize(a) === n)) return 'correct';
  const na = normalize(input, true);
  if (accepted.some((a) => normalize(a, true) === na)) return 'accent';
  return 'wrong';
}

export function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ähnlichkeit 0–1 (Levenshtein) für die Nachsprech-Übung. */
export function similarity(a: string, b: string): number {
  const x = normalize(a, true).replace(/[^a-z0-9' ]/g, '');
  const y = normalize(b, true).replace(/[^a-z0-9' ]/g, '');
  if (!x.length && !y.length) return 1;
  const dp = Array.from({ length: x.length + 1 }, (_, i) => [i, ...Array(y.length).fill(0)]);
  for (let j = 1; j <= y.length; j++) dp[0][j] = j;
  for (let i = 1; i <= x.length; i++) {
    for (let j = 1; j <= y.length; j++) {
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    }
  }
  return 1 - dp[x.length][y.length] / Math.max(x.length, y.length);
}
