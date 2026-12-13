import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { emptyProgress, withDay } from './progress';
import { recommend } from './recommend';
import { Rating, review } from './srs';

const NOW = new Date('2026-12-10T12:00:00');

describe('Heute empfohlen', () => {
  it('startet neu mit Italienisch und kündigt Englisch nicht als Wechsel an', () => {
    const r = recommend(CONTENT, emptyProgress(), NOW);
    expect(r.lang).toBe('it');
    expect(r.step?.kind).toBe('new');
    expect(r.switchHint).toBeUndefined();
  });

  it('bleibt in der Sprache, mit der heute schon begonnen wurde', () => {
    const p = emptyProgress();
    p.langs.en = withDay(p.langs.en, { reviews: 3 }, '2026-12-10');
    const r = recommend(CONTENT, p, NOW);
    expect(r.lang).toBe('en');
    expect(r.why).toContain('Block');
  });

  it('wechselt nach erledigtem Block und rät zur Pause', () => {
    const p = emptyProgress();
    const t = new Date('2026-12-10T11:30:00');
    p.langs.en.cards['en-v001'] = review(undefined, Rating.Easy, t);
    p.langs.en = withDay(p.langs.en, { reviews: 1, newCards: 10, exercises: 2 }, '2026-12-10');
    p.langs.en.grammar[CONTENT.en.grammar[0].id] = { attempts: 1, lastScore: 1, bestScore: 1, lastDone: '2026-12-10', mistakes: {} };
    p.langs.en.situations[CONTENT.en.situations[0].id] = { times: 1, lastScore: 1, lastDone: '2026-12-10' };
    const r = recommend(CONTENT, p, NOW);
    expect(r.lang).toBe('it');
    expect(r.switchHint).toContain('Pause');
  });

  it('holt eine vernachlässigte Sprache zuerst nach', () => {
    const p = emptyProgress();
    p.langs.it = withDay(p.langs.it, { reviews: 5 }, '2026-12-09');
    p.langs.en = withDay(p.langs.en, { reviews: 5 }, '2026-12-05');
    const r = recommend(CONTENT, p, NOW);
    expect(r.lang).toBe('en');
    expect(r.why).toContain('5 Tagen');
  });

  it('zieht einen großen Wiederholungsstapel vor', () => {
    const p = emptyProgress();
    const past = new Date('2026-10-01T10:00:00');
    for (const v of CONTENT.en.vocab.slice(0, 45)) p.langs.en.cards[v.id] = review(undefined, Rating.Good, past);
    const r = recommend(CONTENT, p, NOW);
    expect(r.lang).toBe('en');
    expect(r.step?.kind).toBe('review');
  });
});
