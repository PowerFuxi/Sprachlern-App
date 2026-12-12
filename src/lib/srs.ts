import { createEmptyCard, fsrs, generatorParameters, Rating, State, type Card, type Grade } from 'ts-fsrs';
import type { VocabItem } from '../types';
import type { LangProgress } from './progress';

const scheduler = fsrs(generatorParameters({ enable_fuzz: true, request_retention: 0.9 }));

export { Rating, State };
export type { Grade };

export function review(card: Card | undefined, grade: Grade, now = new Date()): Card {
  return scheduler.next(card ?? createEmptyCard(now), now, grade).card;
}

/** Vorschau, wann die Karte bei welcher Bewertung wiederkommt (für die Buttons). */
export function preview(card: Card | undefined, now = new Date()): Record<Grade, Date> {
  const log = scheduler.repeat(card ?? createEmptyCard(now), now);
  return {
    [Rating.Again]: log[Rating.Again].card.due,
    [Rating.Hard]: log[Rating.Hard].card.due,
    [Rating.Good]: log[Rating.Good].card.due,
    [Rating.Easy]: log[Rating.Easy].card.due,
  } as Record<Grade, Date>;
}

export function formatInterval(due: Date, now = new Date()): string {
  const min = Math.max(1, Math.round((due.getTime() - now.getTime()) / 60_000));
  if (min < 60) return `${min} Min`;
  const h = Math.round(min / 60);
  if (h < 24) return `${h} Std`;
  const d = Math.round(h / 24);
  if (d < 31) return `${d} T`;
  const mo = Math.round(d / 30);
  if (mo < 12) return `${mo} Mon`;
  return `${(d / 365).toFixed(1)} J`;
}

export function dueItems(vocab: VocabItem[], lp: LangProgress, now = new Date()): VocabItem[] {
  return vocab
    .filter((v) => {
      const c = lp.cards[v.id];
      return c && c.due.getTime() <= now.getTime();
    })
    .sort((a, b) => lp.cards[a.id].due.getTime() - lp.cards[b.id].due.getTime());
}

export function newItems(vocab: VocabItem[], lp: LangProgress): VocabItem[] {
  return vocab.filter((v) => !lp.cards[v.id]);
}

/** Wörter, die oft vergessen wurden (lapses) oder gerade wieder neu gelernt werden. */
export function weakItems(vocab: VocabItem[], lp: LangProgress, limit = 10): VocabItem[] {
  return vocab
    .filter((v) => {
      const c = lp.cards[v.id];
      return c && (c.lapses > 0 || c.state === State.Relearning);
    })
    .sort((a, b) => lp.cards[b.id].lapses - lp.cards[a.id].lapses)
    .slice(0, limit);
}

/** Als „sicher“ gilt eine Karte ab 21 Tagen Stabilität. */
export function masteredCount(lp: LangProgress): number {
  return Object.values(lp.cards).filter((c) => c.stability >= 21).length;
}
