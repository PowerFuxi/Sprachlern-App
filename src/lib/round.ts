import { shuffle } from './answer';

/** So viele Übungen hat eine Grammatik-Runde höchstens. */
export const ROUND_SIZE = 10;

/**
 * Stellt eine Runde aus dem Übungsvorrat eines Themas zusammen:
 * Bis zur Hälfte der Runde sind Übungen, bei denen schon Fehler passiert sind
 * (die häufigsten zuerst), der Rest wird zufällig aus den übrigen gezogen.
 */
export function pickRound<T extends { id: string }>(
  pool: T[],
  mistakes: Record<string, number> = {},
  size = ROUND_SIZE,
): T[] {
  if (pool.length <= size) return shuffle(pool);
  const weak = shuffle(pool.filter((e) => (mistakes[e.id] ?? 0) > 0))
    .sort((a, b) => (mistakes[b.id] ?? 0) - (mistakes[a.id] ?? 0))
    .slice(0, Math.floor(size / 2));
  const taken = new Set(weak.map((e) => e.id));
  const rest = shuffle(pool.filter((e) => !taken.has(e.id))).slice(0, size - weak.length);
  return shuffle([...weak, ...rest]);
}
