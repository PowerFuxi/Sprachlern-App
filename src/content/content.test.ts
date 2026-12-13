import { describe, expect, it } from 'vitest';
import { CONTENT, LANGS } from './index';

describe.each(LANGS)('Inhalte %s', (lang) => {
  const c = CONTENT[lang];

  it('Vokabel-IDs sind eindeutig und vollständig', () => {
    const ids = new Set<string>();
    for (const v of c.vocab) {
      expect(v.id).toMatch(new RegExp(`^${lang}-v\\d{3,}$`));
      expect(ids.has(v.id)).toBe(false);
      ids.add(v.id);
      expect(v.de.trim()).not.toBe('');
      expect(v.target.trim()).not.toBe('');
      expect(v.topic.trim()).not.toBe('');
    }
    expect(c.vocab.length).toBeGreaterThan(50);
  });

  it('kein Wort kommt doppelt vor (auch nicht über Niveaus hinweg)', () => {
    const seen = new Set<string>();
    const doubles = c.vocab.map((v) => v.target).filter((t) => seen.has(t) || !seen.add(t));
    expect(doubles).toEqual([]);
  });

  it('Grammatikübungen haben gültige Lösungen', () => {
    const ids = new Set<string>();
    for (const g of c.grammar) {
      expect(ids.has(g.id)).toBe(false);
      ids.add(g.id);
      expect(g.explanation.length).toBeGreaterThan(0);
      const exIds = new Set(g.exercises.map((e) => e.id));
      expect(exIds.size).toBe(g.exercises.length);
      for (const e of g.exercises) {
        if (e.type === 'choice') expect(e.options).toContain(e.answer);
        else expect(e.answer.length).toBeGreaterThan(0);
        expect(e.prompt.split('___').length).toBe(2);
      }
    }
  });

  it('Situationen haben gültige Übungen', () => {
    for (const s of c.situations) {
      expect(s.lines.length).toBeGreaterThan(3);
      for (const q of s.practice) {
        expect(q.answer).toBeGreaterThanOrEqual(0);
        expect(q.answer).toBeLessThan(q.options.length);
      }
    }
  });
});
