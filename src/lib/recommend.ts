import type { Lang, LangContent } from '../types';
import { dayKey, daysBetween } from './dates';
import { buildPlan, type DailyPlan, type PlanStep } from './plan';
import { lastActive, today, type LangProgress, type Progress } from './progress';
import { COURSE, LEVEL_INFO, levelProgress, type Level } from './levels';

/**
 * „Heute empfohlen“: genau EIN nächster Schritt über beide Sprachen hinweg,
 * mit Begründung in Alltagssprache.
 *
 * Leitlinien (aus der Lernforschung, bewusst einfach gehalten):
 * - Beide Sprachen am selben Tag sind in Ordnung. Wichtig ist, sie in
 *   getrennten Blöcken zu lernen und beim Wechsel kurz Pause zu machen.
 * - Fällige Wiederholungen kommen vor neuem Stoff.
 * - Lieber jeden Tag ein bisschen als selten viel: lange Pausen bei einer
 *   Sprache werden zuerst ausgeglichen.
 * - Die neuere, schwerere Sprache (Italienisch) zuerst, solange der Kopf frisch ist.
 */
export interface Recommendation {
  lang: Lang;
  /** undefined, wenn in beiden Sprachen alles erledigt ist */
  step?: PlanStep;
  /** Warum diese Sprache jetzt dran ist */
  why: string;
  /** Hinweis beim Sprachwechsel (Pause, bewusst umschalten) */
  switchHint?: string;
  /** Was danach sinnvoll ist */
  then?: string;
  /** Hinweis, wenn der Schritt das erste Mal ein neues Niveau betritt */
  levelNote?: string;
}

const NAME: Record<Lang, string> = { en: 'Englisch', it: 'Italienisch' };
const OTHER: Record<Lang, Lang> = { en: 'it', it: 'en' };
/** Sprache mit Vorrang, wenn sonst nichts dagegen spricht (Anfänger-Sprache). */
const FIRST: Lang = 'it';

function open(plan: DailyPlan): PlanStep[] {
  return plan.steps.filter((s) => !s.done);
}

function activeToday(lp: LangProgress, key: string): boolean {
  const d = today(lp, key);
  return d.reviews + d.newCards + d.exercises > 0;
}

/** Zeitpunkt der letzten Kartenbewertung, um zu erkennen, welche Sprache „gerade eben“ dran war. */
function lastTouch(lp: LangProgress): number {
  let t = 0;
  for (const c of Object.values(lp.cards)) {
    const r = c.last_review ? new Date(c.last_review).getTime() : 0;
    if (r > t) t = r;
  }
  return t;
}

function idleDays(lp: LangProgress, key: string): number | undefined {
  const last = lastActive(lp);
  return last ? daysBetween(last, key) : undefined;
}

function chooseLang(plans: Record<Lang, DailyPlan>, p: Progress, key: string): { lang: Lang; why: string } {
  const has = (l: Lang) => open(plans[l]).length > 0;
  const other = OTHER[FIRST];

  if (!has(FIRST) && !has(other)) {
    return { lang: p.settings.activeLang, why: 'Beide Tagespläne sind geschafft.' };
  }
  if (!has(FIRST)) return { lang: other, why: `${NAME[FIRST]} ist für heute erledigt. Jetzt ist ${NAME[other]} dran.` };
  if (!has(other)) return { lang: FIRST, why: `${NAME[other]} ist für heute erledigt. Jetzt ist ${NAME[FIRST]} dran.` };

  // 1. Angefangenen Block zu Ende bringen, statt hin und her zu springen
  for (const l of [FIRST, other]) {
    if (activeToday(p.langs[l], key) && !activeToday(p.langs[OTHER[l]], key)) {
      return { lang: l, why: `Du bist heute schon in ${NAME[l]} drin. Bring diesen Block zu Ende, bevor du die Sprache wechselst. So kommen sich die Sprachen weniger in die Quere.` };
    }
  }

  // 2. Großer Wiederholungsstapel geht vor
  for (const l of [FIRST, other]) {
    if (plans[l].dueCount > 40 && plans[l].dueCount >= plans[OTHER[l]].dueCount) {
      return { lang: l, why: `In ${NAME[l]} warten ${plans[l].dueCount} Wörter. Wenn du die jetzt wiederholst, gehen sie nicht verloren.` };
    }
  }

  // 3. Lange Pause bei einer Sprache ausgleichen
  const gapFirst = idleDays(p.langs[FIRST], key);
  const gapOther = idleDays(p.langs[other], key);
  if (gapOther !== undefined && gapOther >= 2 && (gapFirst === undefined || gapOther > gapFirst)) {
    return { lang: other, why: `${NAME[other]} hast du seit ${gapOther} Tagen nicht geübt. Jeden Tag ein bisschen bringt mehr als selten viel.` };
  }
  if (gapFirst !== undefined && gapFirst >= 2) {
    return { lang: FIRST, why: `${NAME[FIRST]} hast du seit ${gapFirst} Tagen nicht geübt. Jeden Tag ein bisschen bringt mehr als selten viel.` };
  }

  // 4. Standard: die neue Sprache zuerst, solange der Kopf frisch ist
  return { lang: FIRST, why: `${NAME[FIRST]} ist für dich noch neu und braucht die meiste Konzentration. Deshalb zuerst, ${NAME[other]} danach.` };
}

export function recommend(content: Record<Lang, LangContent>, p: Progress, now = new Date()): Recommendation {
  const key = dayKey(now);
  const plans: Record<Lang, DailyPlan> = { en: buildPlan(content.en, p, now), it: buildPlan(content.it, p, now) };
  const { lang, why } = chooseLang(plans, p, key);
  const steps = open(plans[lang]);
  const step = steps[0];
  if (!step) return { lang, why };

  const rec: Recommendation = { lang, step, why };
  const o = OTHER[lang];

  const lvl = step.level as Level | undefined;
  if (lvl && lvl !== COURSE[lang].start && step.kind !== 'review' && levelProgress(content[lang], p.langs[lang], lvl).share === 0) {
    rec.levelNote = `Neu: Niveau ${lvl} (${LEVEL_INFO[lvl].name}). ${LEVEL_INFO[lvl].can}`;
  }

  // Sprachwechsel: kam die letzte Übung heute aus der anderen Sprache?
  if (activeToday(p.langs[o], key) && lastTouch(p.langs[o]) > lastTouch(p.langs[lang])) {
    rec.switchHint = `Du kommst gerade aus dem ${NAME[o]}. Mach kurz 2–3 Minuten Pause und schalte dann bewusst um.`;
  }

  if (steps.length > 1) {
    rec.then = `Danach: ${steps[1].title}.`;
  } else if (open(plans[o]).length > 0) {
    rec.then = `Danach: ${NAME[o]} als eigener Block. Kurz Pause dazwischen.`;
  }
  return rec;
}
