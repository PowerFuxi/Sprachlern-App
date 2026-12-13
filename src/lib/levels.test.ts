import { describe, expect, it } from 'vitest';
import { CONTENT } from '../content';
import { courseLevels, currentLevel, learnable, levelProgress, rememberUnlocked, unlockedLevel } from './levels';
import { buildPlan } from './plan';
import { emptyProgress } from './progress';
import { Rating, review } from './srs';

const NOW = new Date('2026-12-10T12:00:00');

/** Ein Niveau komplett „durcharbeiten“ (alle Wörter gesehen, Grammatik und Alltag geübt). */
function finishLevel(p: ReturnType<typeof emptyProgress>, lang: 'en' | 'it', level: string) {
  const c = CONTENT[lang];
  const lp = p.langs[lang];
  for (const v of c.vocab.filter((x) => x.level === level)) lp.cards[v.id] = review(undefined, Rating.Good, NOW);
  for (const g of c.grammar.filter((x) => x.level === level)) lp.grammar[g.id] = { attempts: 1, lastScore: 1, bestScore: 1, lastDone: '2026-12-09', mistakes: {} };
  for (const s of c.situations.filter((x) => x.level === level)) lp.situations[s.id] = { times: 1, lastScore: 1, lastDone: '2026-12-09' };
}

describe('Niveaus', () => {
  it('Kursziele: Englisch bis C2, Italienisch bis C1; jedes Niveau hat Inhalte', () => {
    expect(courseLevels('en')).toEqual(['B1', 'B2', 'C1', 'C2']);
    expect(courseLevels('it')).toEqual(['A1', 'A2', 'B1', 'B2', 'C1']);
    for (const lang of ['en', 'it'] as const) {
      const c = CONTENT[lang];
      for (const x of [...c.vocab, ...c.grammar, ...c.situations]) expect(courseLevels(lang)).toContain(x.level);
      for (const l of courseLevels(lang)) {
        expect(c.vocab.filter((x) => x.level === l).length, `${lang} ${l} Vokabeln`).toBeGreaterThanOrEqual(40);
        expect(c.grammar.filter((x) => x.level === l).length, `${lang} ${l} Grammatik`).toBeGreaterThanOrEqual(5);
        expect(c.situations.filter((x) => x.level === l).length, `${lang} ${l} Alltag`).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('startet auf dem Einstiegsniveau, höhere Niveaus sind gesperrt', () => {
    const p = emptyProgress();
    expect(unlockedLevel(CONTENT.en, p)).toBe('B1');
    expect(unlockedLevel(CONTENT.it, p)).toBe('A1');
    const open = learnable(CONTENT.it, p);
    expect(open.vocab.every((v) => v.level === 'A1')).toBe(true);
    expect(open.grammar.every((g) => g.level === 'A1')).toBe(true);
  });

  it('schaltet das nächste Niveau frei, wenn das aktuelle geschafft ist', () => {
    const p = emptyProgress();
    finishLevel(p, 'it', 'A1');
    expect(levelProgress(CONTENT.it, p.langs.it, 'A1').share).toBe(1);
    expect(unlockedLevel(CONTENT.it, p)).toBe('A2');
    expect(currentLevel(CONTENT.it, p).level).toBe('A2');
    const plan = buildPlan(CONTENT.it, p, NOW);
    const g = plan.steps.find((s) => s.kind === 'grammar');
    expect(g?.level).toBe('A2');
    expect(plan.tips.some((t) => t.includes('Neues Niveau offen: A2'))).toBe(true);
  });

  it('lässt sich selbst freischalten, Neues kommt trotzdem zuerst vom leichteren Niveau', () => {
    const p = emptyProgress();
    p.settings.unlocked = { en: 'C1' };
    expect(unlockedLevel(CONTENT.en, p)).toBe('C1');
    const open = learnable(CONTENT.en, p);
    expect(open.vocab[0].level).toBe('B1');
    expect(open.vocab.some((v) => v.level === 'C1')).toBe(true);
    expect(open.vocab.some((v) => v.level === 'C2')).toBe(false);
  });

  it('merkt sich ein erreichtes Niveau, damit neue Wörter es nicht wieder sperren', () => {
    const p = emptyProgress();
    expect(rememberUnlocked(CONTENT, p)).toBeUndefined();
    finishLevel(p, 'it', 'A1');
    const saved = rememberUnlocked(CONTENT, p);
    expect(saved).toEqual({ it: 'A2' });
    // Inhalte wachsen: A1 ist plötzlich nur noch halb geschafft
    const a1 = CONTENT.it.vocab.filter((v) => v.level === 'A1');
    const copies = ['x', 'y', 'z'].flatMap((k) => a1.map((v) => ({ ...v, id: v.id + k, target: v.target + k })));
    const grown = { ...CONTENT.it, vocab: [...CONTENT.it.vocab, ...copies] };
    p.settings.unlocked = saved;
    expect(levelProgress(grown, p.langs.it, 'A1').share).toBeLessThan(0.7);
    expect(unlockedLevel(grown, p)).toBe('A2');
  });
});
