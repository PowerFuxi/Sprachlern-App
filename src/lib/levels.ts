import type { Lang, LangContent } from '../types';
import type { LangProgress, Progress } from './progress';

/**
 * Niveaus nach dem Europäischen Referenzrahmen, in Alltagssprache erklärt.
 *
 * Freischalten: Jede Sprache startet auf ihrem Einstiegsniveau. Das nächste Niveau
 * geht auf, sobald das aktuelle zu UNLOCK_AT geschafft ist. Wer schon weiter ist,
 * kann ein Niveau auch selbst freischalten (settings.unlocked).
 */
export const LEVELS = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'] as const;
export type Level = (typeof LEVELS)[number];

export const LEVEL_INFO: Record<Level, { name: string; can: string }> = {
  A1: { name: 'Einstieg', can: 'Einfache Sätze: sich vorstellen, bestellen, nach dem Weg fragen.' },
  A2: { name: 'Grundlagen', can: 'Über Alltag, Einkauf und Erlebtes in einfachen Sätzen sprechen.' },
  B1: { name: 'Mittelstufe', can: 'Im Urlaub und im Alltag gut zurechtkommen und von Erlebnissen erzählen.' },
  B2: { name: 'Gute Mittelstufe', can: 'Flüssig mitreden, deine Meinung begründen und diskutieren.' },
  C1: { name: 'Fortgeschritten', can: 'Im Job und in schwierigen Gesprächen sicher und gewandt sprechen.' },
  C2: { name: 'Fast wie Muttersprache', can: 'Feine Unterschiede, Ironie und Redewendungen mühelos verstehen und nutzen.' },
};

/** Einstieg und Ziel je Sprache. */
export const COURSE: Record<Lang, { start: Level; goal: Level }> = {
  en: { start: 'B1', goal: 'C2' },
  it: { start: 'A1', goal: 'C1' },
};

/** Ab diesem Anteil gilt ein Niveau als geschafft und das nächste geht auf. */
export const UNLOCK_AT = 0.7;

export function courseLevels(lang: Lang): Level[] {
  const { start, goal } = COURSE[lang];
  return LEVELS.slice(LEVELS.indexOf(start), LEVELS.indexOf(goal) + 1);
}

function rank(l: string): number {
  return LEVELS.indexOf(l as Level);
}

export interface LevelProgress {
  level: Level;
  /** 0–1, gewichtet: Vokabeln 50 %, Grammatik 30 %, Alltag 20 % */
  share: number;
  vocab: [done: number, total: number];
  grammar: [done: number, total: number];
  situations: [done: number, total: number];
}

export function levelProgress(content: LangContent, lp: LangProgress, level: Level): LevelProgress {
  const v = content.vocab.filter((x) => x.level === level);
  const g = content.grammar.filter((x) => x.level === level);
  const s = content.situations.filter((x) => x.level === level);
  const vocab: [number, number] = [v.filter((x) => lp.cards[x.id]).length, v.length];
  const grammar: [number, number] = [g.filter((x) => (lp.grammar[x.id]?.bestScore ?? 0) >= 0.8).length, g.length];
  const situations: [number, number] = [s.filter((x) => lp.situations[x.id]).length, s.length];
  const parts: [number, [number, number]][] = [
    [0.5, vocab],
    [0.3, grammar],
    [0.2, situations],
  ];
  let weight = 0;
  let sum = 0;
  for (const [w, [d, t]] of parts) {
    if (t === 0) continue;
    weight += w;
    sum += (w * d) / t;
  }
  return { level, share: weight > 0 ? sum / weight : 0, vocab, grammar, situations };
}

/** Höchstes freigeschaltetes Niveau dieser Sprache. */
export function unlockedLevel(content: LangContent, p: Progress): Level {
  const levels = courseLevels(content.lang);
  const manual = p.settings.unlocked?.[content.lang];
  let i = 0;
  while (i < levels.length - 1) {
    const next = levels[i + 1];
    const earned = levelProgress(content, p.langs[content.lang], levels[i]).share >= UNLOCK_AT;
    const chosen = manual !== undefined && rank(manual) >= rank(next);
    if (!earned && !chosen) break;
    i++;
  }
  return levels[i];
}

export function isUnlocked(level: string, unlocked: Level): boolean {
  return rank(level) <= rank(unlocked);
}

/** Niveau, an dem gerade gearbeitet wird: das niedrigste offene, das noch nicht geschafft ist. */
export function currentLevel(content: LangContent, p: Progress): LevelProgress {
  const top = unlockedLevel(content, p);
  const lp = p.langs[content.lang];
  const open = courseLevels(content.lang).filter((l) => isUnlocked(l, top));
  for (const l of open) {
    const lv = levelProgress(content, lp, l);
    if (lv.share < UNLOCK_AT) return lv;
  }
  return levelProgress(content, lp, top);
}

/**
 * Nur die Inhalte der freigeschalteten Niveaus, sortiert vom leichtesten zum schwersten.
 * Grundlage für Tagesplan und Empfehlung: Neues kommt immer zuerst aus dem niedrigsten offenen Niveau.
 */
export function learnable(content: LangContent, p: Progress): LangContent {
  const top = unlockedLevel(content, p);
  const byLevel = <T extends { level: string }>(xs: T[]) =>
    xs
      .map((x, i) => ({ x, i }))
      .filter(({ x }) => isUnlocked(x.level, top))
      .sort((a, b) => rank(a.x.level) - rank(b.x.level) || a.i - b.i)
      .map(({ x }) => x);
  return { ...content, vocab: byLevel(content.vocab), grammar: byLevel(content.grammar), situations: byLevel(content.situations) };
}

/** Inhalte nach Niveau gruppieren (für die Listen), in Kursreihenfolge. */
export function groupByLevel<T extends { level: string }>(lang: Lang, items: T[]): [Level, T[]][] {
  return courseLevels(lang)
    .map((l) => [l, items.filter((x) => x.level === l)] as [Level, T[]])
    .filter(([, xs]) => xs.length > 0);
}

export function previousLevel(lang: Lang, level: Level): Level | undefined {
  const ls = courseLevels(lang);
  const i = ls.indexOf(level);
  return i > 0 ? ls[i - 1] : undefined;
}

/**
 * Erreichte Niveaus merken: Kommen später neue Wörter zu einem Niveau dazu, sinkt dessen Anteil.
 * Ein einmal geöffnetes Niveau soll dadurch nicht wieder zugehen. Gibt die neuen Einstellungen zurück,
 * wenn sich etwas geändert hat, sonst undefined.
 */
export function rememberUnlocked(content: Record<Lang, LangContent>, p: Progress): Partial<Record<Lang, Level>> | undefined {
  const stored = { ...p.settings.unlocked };
  let changed = false;
  for (const lang of Object.keys(content) as Lang[]) {
    const now = unlockedLevel(content[lang], p);
    const before = stored[lang];
    if (before === undefined ? now !== COURSE[lang].start : rank(now) > rank(before)) {
      stored[lang] = now;
      changed = true;
    }
  }
  return changed ? stored : undefined;
}
