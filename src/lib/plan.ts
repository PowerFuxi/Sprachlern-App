import type { GrammarLesson, Lang, LangContent, Situation } from '../types';
import { dayKey, daysBetween } from './dates';
import { lastActive, today, type Progress } from './progress';
import { dueItems, newItems, weakItems } from './srs';
import { COURSE, currentLevel, LEVEL_INFO, learnable, LEVELS, levelProgress, unlockedLevel, type Level } from './levels';

export type StepKind = 'review' | 'new' | 'grammar' | 'situation';

export interface PlanStep {
  kind: StepKind;
  title: string;
  reason: string;
  done: boolean;
  /** Lektion bzw. Situation, die empfohlen wird */
  targetId?: string;
  count?: number;
  /** Niveau des Inhalts (bei neuen Wörtern: des ersten neuen Worts) */
  level?: string;
}

export interface DailyPlan {
  steps: PlanStep[];
  tips: string[];
  dueCount: number;
  newCount: number;
}

export function pickGrammar(lessons: GrammarLesson[], p: Progress, lang: Lang, key = dayKey()): { lesson: GrammarLesson; reason: string } | undefined {
  const stats = p.langs[lang].grammar;
  const weak = lessons
    .filter((l) => stats[l.id] && stats[l.id].lastScore < 0.8)
    .sort((a, b) => stats[a.id].lastScore - stats[b.id].lastScore)[0];
  if (weak) {
    return { lesson: weak, reason: `Beim letzten Mal ${Math.round(stats[weak.id].lastScore * 100)} % richtig. Das festigen wir jetzt.` };
  }
  const next = lessons.find((l) => !stats[l.id]);
  if (next) return { lesson: next, reason: 'Das nächste neue Thema für dich.' };
  const oldest = [...lessons].sort((a, b) => stats[a.id].lastDone.localeCompare(stats[b.id].lastDone))[0];
  if (oldest) {
    const ago = daysBetween(stats[oldest.id].lastDone, key);
    return { lesson: oldest, reason: ago > 0 ? `Zuletzt vor ${ago} Tagen geübt. Zeit zum Auffrischen.` : 'Zum Auffrischen.' };
  }
  return undefined;
}

export function pickSituation(list: Situation[], p: Progress, lang: Lang, key = dayKey()): { situation: Situation; reason: string } | undefined {
  const stats = p.langs[lang].situations;
  const next = list.find((s) => !stats[s.id]);
  if (next) return { situation: next, reason: 'Neue Alltagssituation: Dialog hören, verstehen und nachsprechen.' };
  const weak = list.filter((s) => stats[s.id].lastScore < 1).sort((a, b) => stats[a.id].lastScore - stats[b.id].lastScore)[0];
  if (weak) return { situation: weak, reason: `Letztes Mal ${Math.round(stats[weak.id].lastScore * 100)} %. Noch einmal durchspielen.` };
  const oldest = [...list].sort((a, b) => stats[a.id].lastDone.localeCompare(stats[b.id].lastDone))[0];
  if (oldest) {
    const ago = daysBetween(stats[oldest.id].lastDone, key);
    return { situation: oldest, reason: `Vor ${ago} Tagen geübt. Diesmal: Sprich deine Rolle laut, ohne mitzulesen.` };
  }
  return undefined;
}

export function buildPlan(fullContent: LangContent, p: Progress, now = new Date()): DailyPlan {
  // Nur freigeschaltete Niveaus, leichtestes zuerst
  const content = learnable(fullContent, p);
  const lang = content.lang;
  const key = dayKey(now);
  const lp = p.langs[lang];
  const day = today(lp, key);
  const steps: PlanStep[] = [];
  const tips: string[] = [];

  const dueCount = dueItems(content.vocab, lp, now).length;
  const fresh = newItems(content.vocab, lp);
  const available = fresh.length;
  let newCount = Math.min(Math.max(0, p.settings.newPerDay - day.newCards), available);
  if (dueCount > 40) newCount = Math.min(newCount, 3);

  if (dueCount > 0 || day.reviews > 0) {
    steps.push({
      kind: 'review',
      title: dueCount > 0 ? `${dueCount} Wörter wiederholen` : 'Wiederholung erledigt',
      reason: dueCount > 40
        ? 'Ziemlich viele Wörter zum Wiederholen. Heute zuerst die wiederholen, dafür weniger neue Wörter.'
        : 'Diese Wörter würdest du sonst bald vergessen. Genau jetzt ist der beste Moment.',
      done: dueCount === 0,
      count: dueCount,
    });
  }

  if (available > 0 || day.newCards > 0) {
    steps.push({
      kind: 'new',
      title: newCount > 0 ? `${newCount} neue Wörter lernen` : 'Neue Wörter erledigt',
      reason: day.newCards === 0
        ? `Dein Tagesziel sind ${p.settings.newPerDay} neue Wörter. Wenig, aber jeden Tag, bringt am meisten.`
        : `Heute schon ${day.newCards} neue Wörter gelernt.`,
      done: newCount === 0,
      count: newCount,
      level: fresh[0]?.level,
    });
  }

  const g = pickGrammar(content.grammar, p, lang, key);
  if (g) {
    const doneToday = Object.values(lp.grammar).some((s) => s.lastDone === key);
    steps.push({ kind: 'grammar', title: g.lesson.title, reason: g.reason, done: doneToday, targetId: g.lesson.id, level: g.lesson.level });
  }

  const s = pickSituation(content.situations, p, lang, key);
  if (s) {
    const doneToday = Object.values(lp.situations).some((st) => st.lastDone === key);
    steps.push({ kind: 'situation', title: s.situation.title, reason: s.reason, done: doneToday, targetId: s.situation.id, level: s.situation.level });
  }

  // --- Empfehlungen ---
  const top = unlockedLevel(fullContent, p);
  if (top !== COURSE[lang].start && levelProgress(fullContent, lp, top).share === 0) {
    tips.push(`Neues Niveau offen: ${top} (${LEVEL_INFO[top].name}). ${LEVEL_INFO[top].can} Neue Wörter, Grammatik und Dialoge kommen ab jetzt auch von dort.`);
  }
  const weak = weakItems(content.vocab, lp, 3);
  if (weak.length > 0) {
    tips.push(`Diese Wörter vergisst du öfter: ${weak.map((w) => `„${w.target}“`).join(', ')}. Bilde heute einen eigenen Satz damit und sag ihn laut.`);
  }

  let worstLesson: { title: string; n: number } | undefined;
  for (const lesson of content.grammar) {
    const st = lp.grammar[lesson.id];
    if (!st) continue;
    const n = Object.values(st.mistakes).reduce((a, b) => a + b, 0);
    if (n >= 3 && (!worstLesson || n > worstLesson.n)) worstLesson = { title: lesson.title, n };
  }
  if (worstLesson) {
    tips.push(`Bei „${worstLesson.title}“ passieren dir die meisten Fehler (${worstLesson.n}×). Lies die Erklärung noch einmal in Ruhe.`);
  }

  const other: Lang = lang === 'en' ? 'it' : 'en';
  const otherLast = lastActive(p.langs[other]);
  if (otherLast) {
    const gap = daysBetween(otherLast, key);
    if (gap >= 3) {
      tips.push(`Du hast seit ${gap} Tagen kein ${other === 'en' ? 'Englisch' : 'Italienisch'} geübt. Schon 5 Minuten Wiederholung halten die Wörter frisch.`);
    }
  }

  const doneSituations = Object.keys(lp.situations).length;
  if (doneSituations >= 2) {
    tips.push(lang === 'en'
      ? `Sprech-Tipp: Erzähl dir abends in 3–4 englischen Sätzen, was du heute gemacht hast. Das trainiert genau das freie Sprechen, das dir für ${nextOf(currentLevel(fullContent, p).level)} hilft.`
      : 'Sprech-Tipp: Sag beim Einkaufen oder Kochen leise die italienischen Wörter für das, was du siehst. So bleiben sie im Kopf.');
  } else if (lang === 'en') {
    tips.push('Mit deinem Englisch verstehst du schon viel. Am schnellsten wirst du besser, wenn du die Dialoge laut mitsprichst, nicht nur liest.');
  } else {
    tips.push('Italienisch wird fast so ausgesprochen, wie es geschrieben wird. Hör dir jedes neue Wort an und sprich es direkt nach.');
  }

  return { steps, tips, dueCount, newCount };
}

function nextOf(l: Level): Level {
  return LEVELS[Math.min(LEVELS.length - 1, LEVELS.indexOf(l) + 1)];
}
