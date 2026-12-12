import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { buildPlan, pickGrammar } from './plan';
import { emptyProgress, reviveProgress, streak, withDay } from './progress';
import { Rating, review } from './srs';

describe('Tagesplan', () => {
  it('schlägt für Neulinge neue Wörter, erste Lektion und erste Situation vor', () => {
    const p = emptyProgress();
    const plan = buildPlan(CONTENT.it, p);
    expect(plan.dueCount).toBe(0);
    expect(plan.newCount).toBe(10);
    expect(plan.steps.map((s) => s.kind)).toEqual(['new', 'grammar', 'situation']);
    expect(plan.steps[1].targetId).toBe(CONTENT.it.grammar[0].id);
  });

  it('empfiehlt die schwächste Grammatiklektion', () => {
    const p = emptyProgress();
    const [a, b] = CONTENT.en.grammar;
    p.langs.en.grammar[a.id] = { attempts: 1, lastScore: 0.9, bestScore: 0.9, lastDone: '2026-01-01', mistakes: {} };
    p.langs.en.grammar[b.id] = { attempts: 1, lastScore: 0.5, bestScore: 0.5, lastDone: '2026-01-01', mistakes: {} };
    expect(pickGrammar(CONTENT.en.grammar, p, 'en')?.lesson.id).toBe(b.id);
  });

  it('zählt fällige Wörter und drosselt neue Wörter bei großem Stapel', () => {
    const p = emptyProgress();
    const past = new Date('2026-01-01T10:00:00');
    for (const v of CONTENT.it.vocab.slice(0, 45)) p.langs.it.cards[v.id] = review(undefined, Rating.Good, past);
    const plan = buildPlan(CONTENT.it, p, new Date('2026-03-01T10:00:00'));
    expect(plan.dueCount).toBe(45);
    expect(plan.newCount).toBeLessThanOrEqual(3);
  });

  it('erinnert an die vernachlässigte Sprache', () => {
    const p = emptyProgress();
    p.langs.en = withDay(p.langs.en, { reviews: 5 }, '2026-12-01');
    const plan = buildPlan(CONTENT.it, p, new Date('2026-12-10T12:00:00'));
    expect(plan.tips.some((t) => t.includes('kein Englisch'))).toBe(true);
  });
});

describe('Fortschritt', () => {
  it('berechnet die Serie über beide Sprachen', () => {
    let p = emptyProgress();
    p.langs.en = withDay(p.langs.en, { reviews: 1 }, '2026-12-08');
    p.langs.it = withDay(p.langs.it, { reviews: 1 }, '2026-12-09');
    p.langs.en = withDay(p.langs.en, { reviews: 1 }, '2026-12-10');
    expect(streak(p, '2026-12-10')).toBe(3);
    expect(streak(p, '2026-12-11')).toBe(3);
    expect(streak(p, '2026-12-12')).toBe(0);
  });

  it('übersteht Export und Import (Datumswerte)', () => {
    const p = emptyProgress();
    p.langs.en.cards['en-v001'] = review(undefined, Rating.Good);
    const back = reviveProgress(JSON.parse(JSON.stringify(p)));
    expect(back.langs.en.cards['en-v001'].due).toBeInstanceOf(Date);
    expect(back.langs.en.cards['en-v001'].due.getTime()).toBe(p.langs.en.cards['en-v001'].due.getTime());
  });
});
