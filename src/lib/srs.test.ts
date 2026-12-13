import { describe, expect, it } from 'vitest';
import { Rating, review, whenAgain } from './srs';

const now = new Date('2026-01-10T10:00:00Z');
const at = (min: number) => new Date(now.getTime() + min * 60_000);

describe('whenAgain', () => {
  it('formuliert Abstände laienverständlich', () => {
    expect(whenAgain(at(1), now)).toBe('gleich nochmal');
    expect(whenAgain(at(30), now)).toBe('in 30 Minuten');
    expect(whenAgain(at(60), now)).toBe('in 1 Stunde');
    expect(whenAgain(at(24 * 60), now)).toBe('morgen');
    expect(whenAgain(at(4 * 24 * 60), now)).toBe('in 4 Tagen');
    expect(whenAgain(at(60 * 24 * 60), now)).toBe('in 2 Monaten');
  });
});

describe('review', () => {
  it('„Nicht gewusst“ bringt ein Wort früher zurück als „Gewusst“', () => {
    const card = review(undefined, Rating.Good, now);
    const later = card.due;
    const again = review(card, Rating.Again, later).due;
    const good = review(card, Rating.Good, later).due;
    expect(again.getTime()).toBeLessThan(good.getTime());
  });
});
