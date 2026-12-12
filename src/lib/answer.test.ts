import { expect, it } from 'vitest';
import { checkAnswer, similarity } from './answer';

it('prüft Antworten tolerant', () => {
  expect(checkAnswer(' Haven’t finished ', ["haven't finished"])).toBe('correct');
  expect(checkAnswer('perche', ['perché'])).toBe('accent');
  expect(checkAnswer('went', ['gone'])).toBe('wrong');
});

it('misst Ähnlichkeit beim Nachsprechen', () => {
  expect(similarity('Il conto, per favore!', 'il conto per favore')).toBe(1);
  expect(similarity('How is it going', "How's it going")).toBeGreaterThan(0.7);
});
