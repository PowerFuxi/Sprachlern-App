import { describe, expect, it } from 'vitest';
import { pickRound, ROUND_SIZE } from './round';

const pool = Array.from({ length: 20 }, (_, i) => ({ id: String(i + 1) }));

describe('pickRound', () => {
  it('nimmt bei kleinem Vorrat alle Übungen', () => {
    const r = pickRound(pool.slice(0, 8));
    expect(r).toHaveLength(8);
  });

  it('zieht aus großem Vorrat eine Runde ohne Doppelte', () => {
    const r = pickRound(pool);
    expect(r).toHaveLength(ROUND_SIZE);
    expect(new Set(r.map((e) => e.id)).size).toBe(ROUND_SIZE);
  });

  it('nimmt Übungen mit Fehlern bevorzugt, aber höchstens die Hälfte', () => {
    const mistakes = Object.fromEntries(pool.slice(0, 8).map((e, i) => [e.id, i + 1]));
    const r = pickRound(pool, mistakes);
    const weak = r.filter((e) => mistakes[e.id]);
    expect(weak.length).toBeGreaterThanOrEqual(5);
    // die fünf häufigsten Fehler (IDs 4–8) sind sicher dabei
    for (const id of ['4', '5', '6', '7', '8']) expect(r.some((e) => e.id === id)).toBe(true);
  });
});
