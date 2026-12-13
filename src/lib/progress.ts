import type { Card } from 'ts-fsrs';
import type { Lang } from '../types';
import type { Level } from './levels';
import { addDays, dayKey } from './dates';

export interface GrammarStat {
  attempts: number;
  /** Ergebnis des letzten Durchgangs, 0–1 */
  lastScore: number;
  bestScore: number;
  lastDone: string;
  /** Übungs-ID → wie oft falsch */
  mistakes: Record<string, number>;
}

export interface SituationStat {
  times: number;
  lastScore: number;
  lastDone: string;
}

export interface DayStat {
  reviews: number;
  newCards: number;
  exercises: number;
  minutes: number;
}

export interface LangProgress {
  cards: Record<string, Card>;
  grammar: Record<string, GrammarStat>;
  situations: Record<string, SituationStat>;
  history: Record<string, DayStat>;
}

export interface Settings {
  activeLang: Lang;
  newPerDay: number;
  speechRate: number;
  /** Selbst freigeschaltetes Niveau je Sprache (wenn man schon weiter ist) */
  unlocked?: Partial<Record<Lang, Level>>;
}

export interface Progress {
  version: 1;
  settings: Settings;
  langs: Record<Lang, LangProgress>;
}

export function emptyLang(): LangProgress {
  return { cards: {}, grammar: {}, situations: {}, history: {} };
}

export function emptyProgress(): Progress {
  return {
    version: 1,
    settings: { activeLang: 'it', newPerDay: 10, speechRate: 0.9 },
    langs: { en: emptyLang(), it: emptyLang() },
  };
}

export function today(lp: LangProgress, key = dayKey()): DayStat {
  return lp.history[key] ?? { reviews: 0, newCards: 0, exercises: 0, minutes: 0 };
}

export function withDay(lp: LangProgress, patch: Partial<DayStat>, key = dayKey()): LangProgress {
  const cur = today(lp, key);
  const next: DayStat = {
    reviews: cur.reviews + (patch.reviews ?? 0),
    newCards: cur.newCards + (patch.newCards ?? 0),
    exercises: cur.exercises + (patch.exercises ?? 0),
    minutes: cur.minutes + (patch.minutes ?? 0),
  };
  return { ...lp, history: { ...lp.history, [key]: next } };
}

function active(d: DayStat | undefined): boolean {
  return !!d && d.reviews + d.newCards + d.exercises > 0;
}

/** Tage in Folge mit Aktivität (egal welche Sprache). Heute zählt, wenn schon gelernt wurde. */
export function streak(p: Progress, key = dayKey()): number {
  const any = (k: string) => active(p.langs.en.history[k]) || active(p.langs.it.history[k]);
  let n = 0;
  let k = any(key) ? key : addDays(key, -1);
  while (any(k)) {
    n++;
    k = addDays(k, -1);
  }
  return n;
}

export function lastActive(lp: LangProgress): string | undefined {
  return Object.keys(lp.history)
    .filter((k) => active(lp.history[k]))
    .sort()
    .pop();
}

/** Karten aus JSON (Export/Import) haben Datumsangaben als Strings → zurückwandeln. */
export function reviveProgress(raw: unknown): Progress {
  const base = emptyProgress();
  if (!raw || typeof raw !== 'object') return base;
  const r = raw as Partial<Progress>;
  if (r.version !== 1 || !r.langs) throw new Error('Unbekanntes Dateiformat');
  const out: Progress = {
    version: 1,
    settings: { ...base.settings, ...(r.settings ?? {}) },
    langs: { en: emptyLang(), it: emptyLang() },
  };
  for (const lang of ['en', 'it'] as Lang[]) {
    const lp = r.langs[lang];
    if (!lp) continue;
    const cards: Record<string, Card> = {};
    for (const [id, c] of Object.entries(lp.cards ?? {})) {
      cards[id] = {
        ...c,
        due: new Date(c.due),
        last_review: c.last_review ? new Date(c.last_review) : undefined,
      };
    }
    out.langs[lang] = {
      cards,
      grammar: lp.grammar ?? {},
      situations: lp.situations ?? {},
      history: lp.history ?? {},
    };
  }
  return out;
}
