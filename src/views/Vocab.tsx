import { useEffect, useMemo, useState } from 'react';
import type { Lang, LangContent, VocabItem } from '../types';
import type { LangProgress, Progress } from '../lib/progress';
import { today, withDay } from '../lib/progress';
import { href } from '../lib/route';
import { dueItems, masteredCount, newItems, preview, Rating, review, whenAgain, type Grade } from '../lib/srs';
import { speak } from '../lib/speech';
import { BackLink, LevelHeading, LockedLevel, ProgressBar, RepeatButton, SpeakButton } from './common';
import { groupByLevel, isUnlocked, learnable, unlockedLevel, type Level } from '../lib/levels';

interface Props {
  content: LangContent;
  progress: Progress;
  updateLang: (lang: Lang, fn: (lp: LangProgress) => LangProgress) => void;
  unlock: (level: Level) => void;
  sub?: string;
  param?: string;
}

export function Vocab(props: Props) {
  if (props.sub === 'session') return <Session {...props} mode={(props.param as Mode) ?? 'mix'} />;
  return <Overview {...props} />;
}

function Overview({ content, progress, unlock }: Props) {
  const lp = progress.langs[content.lang];
  const due = dueItems(content.vocab, lp).length;
  const fresh = newItems(learnable(content, progress).vocab, lp).length;
  const top = unlockedLevel(content, progress);
  const learned = Object.keys(lp.cards).length;
  const mastered = masteredCount(lp);
  const newLeft = Math.min(Math.max(0, progress.settings.newPerDay - today(lp).newCards), fresh);

  const levels = useMemo(
    () =>
      groupByLevel(content.lang, content.vocab).map(([level, items]) => {
        const m = new Map<string, VocabItem[]>();
        for (const v of items) m.set(v.topic, [...(m.get(v.topic) ?? []), v]);
        return [level, items, [...m.entries()]] as const;
      }),
    [content],
  );

  return (
    <div className="page">
      <h1>Vokabeln {content.flag}</h1>
      <div className="stats">
        <div className="stat"><b>{due}</b><span>heute wiederholen</span></div>
        <div className="stat"><b>{learned}</b><span>schon gesehen</span></div>
        <div className="stat"><b>{mastered}</b><span>sitzen sicher</span></div>
        <div className="stat"><b>{fresh}</b><span>noch neu</span></div>
      </div>

      <div className="actions">
        <a className={`btn primary ${due + newLeft === 0 ? 'disabled' : ''}`} href={href({ tab: 'vocab', sub: 'session', param: 'mix' })}>
          {due + newLeft > 0 ? `Jetzt lernen (${startLabel(due, newLeft)})` : 'Für heute alles erledigt ✅'}
        </a>
        {due === 0 && newLeft === 0 && fresh > 0 && (
          <a className="btn" href={href({ tab: 'vocab', sub: 'session', param: 'extra' })}>
            5 Extra-Wörter lernen
          </a>
        )}
      </div>

      <div className="card hint">
        <strong>So funktioniert's:</strong> Du siehst ein deutsches Wort und überlegst, wie es auf {content.name} heißt. Dann deckst du auf
        und tippst <b>Gewusst</b> oder <b>Nicht gewusst</b>. Wörter, die du nicht wusstest, kommen gleich nochmal. Gewusste Wörter
        kommen erst nach ein paar Tagen wieder, und mit jedem Mal seltener.
      </div>

      <p className="muted small legend">
        <span><span className="dot new" /> neu</span>
        <span><span className="dot learn" /> am Lernen</span>
        <span><span className="dot weak" /> schon mal vergessen</span>
        <span><span className="dot good" /> sitzt sicher</span>
      </p>
      {levels.map(([level, all, topics]) => (
        <section key={level}>
          <LevelHeading level={level} extra={`${all.filter((v) => lp.cards[v.id]).length}/${all.length} Wörter`} />
          {isUnlocked(level, top) ? (
            <>
            {topics.map(([topic, items]) => {
              const n = items.filter((v) => lp.cards[v.id]).length;
              return (
                <details key={topic} className="card topic">
                  <summary>
                    <span>{topic}</span>
                    <span className="muted small">{n}/{items.length}</span>
                  </summary>
                  <ProgressBar value={n} max={items.length} />
                  <ul className="wordlist">
                    {items.map((v) => {
                      const c = lp.cards[v.id];
                      return (
                        <li key={v.id}>
                          <span className={`dot ${!c ? 'new' : c.stability >= 21 ? 'good' : c.lapses > 0 ? 'weak' : 'learn'}`} />
                          <span className="w-target">{v.target}</span>
                          <span className="w-de muted">{v.de}</span>
                          <SpeakButton text={v.target} lang={content.speechLang} rate={progress.settings.speechRate} />
                        </li>
                      );
                    })}
                  </ul>
                </details>
              );
            })}
            </>
          ) : (
            <LockedLevel content={content} progress={progress} level={level} what={`${all.length} Wörter`} onUnlock={unlock} />
          )}
        </section>
      ))}
    </div>
  );
}

function startLabel(due: number, fresh: number): string {
  const parts: string[] = [];
  if (due > 0) parts.push(`${due} wiederholen`);
  if (fresh > 0) parts.push(`${fresh} neue`);
  return parts.join(' + ');
}

/** Kurzer Hinweis unter dem Knopf, was passiert. */
function hintFor(g: Grade, due: Date): string {
  if (g === Rating.Again) return 'kommt gleich nochmal';
  const min = (due.getTime() - Date.now()) / 60_000;
  // Neue Wörter fragt die App kurz darauf noch einmal ab, damit sie hängen bleiben.
  if (min < 20) return 'gleich nochmal zur Kontrolle';
  return `wieder ${whenAgain(due)}`;
}

const INTRO_KEY = 'vocab-intro-seen';

function introSeen(): boolean {
  try {
    return localStorage.getItem(INTRO_KEY) === '1';
  } catch {
    return false;
  }
}

function Intro({ langName, onClose }: { langName: string; onClose: () => void }) {
  return (
    <div className="card hint intro">
      <strong>So lernst du mit den Karten</strong>
      <ol>
        <li>Oben steht ein deutsches Wort. Überleg, wie es auf {langName} heißt, am besten laut.</li>
        <li>Tipp auf die Karte, um die Lösung zu sehen.</li>
        <li>
          Sag ehrlich, ob du es wusstest: <b>✅ Gewusst</b> oder <b>❌ Nicht gewusst</b>.
        </li>
      </ol>
      <p>Den Rest plant die App: Nicht gewusste Wörter kommen gleich nochmal. Gewusste kommen erst nach ein paar Tagen wieder (neue Wörter vorher noch einmal kurz zur Kontrolle).</p>
      <button type="button" className="btn primary wide" onClick={onClose}>
        Verstanden, los geht's
      </button>
    </div>
  );
}

type Mode = 'mix' | 'review' | 'new' | 'extra';

function buildQueue(content: LangContent, progress: Progress, mode: Mode): VocabItem[] {
  const lp = progress.langs[content.lang];
  const due = dueItems(content.vocab, lp).slice(0, 100);
  // Neue Wörter nur aus freigeschalteten Niveaus, leichtestes zuerst
  const fresh = newItems(learnable(content, progress).vocab, lp);
  const newLeft = Math.max(0, progress.settings.newPerDay - today(lp).newCards);
  const dueCount = due.length;
  const allowedNew = dueCount > 40 ? Math.min(newLeft, 3) : newLeft;
  switch (mode) {
    case 'review':
      return due;
    case 'new':
      return fresh.slice(0, allowedNew);
    case 'extra':
      return fresh.slice(0, 5);
    default:
      return [...due, ...fresh.slice(0, allowedNew)];
  }
}

function Session({ content, progress, updateLang, mode }: Props & { mode: Mode }) {
  const [queue, setQueue] = useState<VocabItem[]>(() => buildQueue(content, progress, mode));
  const [total] = useState(queue.length);
  const [doneCount, setDoneCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [stats, setStats] = useState({ again: 0, ok: 0 });
  const [showIntro, setShowIntro] = useState(() => !introSeen());
  const closeIntro = () => {
    try {
      localStorage.setItem(INTRO_KEY, '1');
    } catch {
      /* egal, dann kommt die Erklärung eben nochmal */
    }
    setShowIntro(false);
  };
  const lp = progress.langs[content.lang];
  const item = queue[0];
  const card = item ? lp.cards[item.id] : undefined;
  const rate = progress.settings.speechRate;

  useEffect(() => {
    if (revealed && item) speak(item.target, content.speechLang, rate);
  }, [revealed, item, content.speechLang, rate]);

  if (!item) {
    return (
      <div className="page center">
        <h1>Geschafft! 🎉</h1>
        {total > 0 ? (
          <p>
            {total} {total === 1 ? 'Wort' : 'Wörter'} geschafft.{' '}
            {stats.again > 0
              ? `${stats.again}× „Nicht gewusst“. Kein Problem: Diese Wörter kommen in den nächsten Tagen öfter dran, bis sie sitzen.`
              : 'Alles gewusst. Stark!'}
          </p>
        ) : (
          <p>Gerade gibt es nichts zu wiederholen. Komm später wieder oder schau dir eine Grammatiklektion an.</p>
        )}
        <a className="btn primary" href={href({ tab: 'today' })}>Zurück zum Tagesplan</a>
      </div>
    );
  }

  const intervals = preview(card);
  const isNew = !card;

  const grade = (g: Grade) => {
    const now = new Date();
    const next = review(card, g, now);
    updateLang(content.lang, (cur) =>
      withDay({ ...cur, cards: { ...cur.cards, [item.id]: next } }, isNew ? { newCards: 1 } : { reviews: 1 }),
    );
    setStats((s) => (g === Rating.Again ? { ...s, again: s.again + 1 } : { ...s, ok: s.ok + 1 }));
    const soon = next.due.getTime() - now.getTime() < 20 * 60_000;
    setQueue((q) => (soon ? [...q.slice(1), item] : q.slice(1)));
    if (!soon) setDoneCount((n) => n + 1);
    setRevealed(false);
  };

  // Bewusst nur zwei Knöpfe: „Gewusst“ oder „Nicht gewusst“. Intern sind das die FSRS-Bewertungen „Again“ und „Good“.
  const buttons: { g: Grade; label: string; cls: string }[] = [
    { g: Rating.Again, label: '❌ Nicht gewusst', cls: 'again' },
    { g: Rating.Good, label: '✅ Gewusst', cls: 'good' },
  ];

  return (
    <div className="page session">
      <div className="session-top">
        <BackLink to={href({ tab: 'vocab' })} label="Beenden" />
        <span className="session-right">
          <span className="muted small">{doneCount} von {total} geschafft</span>
          {!showIntro && (
            <button type="button" className="help-btn" aria-label="Erklärung anzeigen" onClick={() => setShowIntro(true)}>
              ?
            </button>
          )}
        </span>
      </div>
      <ProgressBar value={doneCount} max={total} />

      {showIntro && <Intro langName={content.name} onClose={closeIntro} />}

      <div className="flash card" onClick={() => setRevealed(true)}>
        <div className="flash-meta">
          {isNew && <span className="badge">Neues Wort</span>}
          <span className="muted small">{item.topic}</span>
        </div>
        <div className="muted small">Wie heißt das auf {content.name}?</div>
        <div className="flash-front">{item.de}</div>
        {revealed ? (
          <div className="flash-back">
            <div className="flash-target">
              {item.target}
              <SpeakButton text={item.target} lang={content.speechLang} rate={rate} />
              <RepeatButton text={item.target} lang={content.speechLang} />
            </div>
            {item.example && (
              <div className="flash-example">
                <span>
                  {item.example}
                  <SpeakButton text={item.example} lang={content.speechLang} rate={rate} label="Beispiel vorlesen" />
                </span>
                <span className="muted">{item.exampleDe}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="muted small tap">Kurz überlegen, gern laut. Dann auf die Karte tippen.</p>
        )}
      </div>

      {revealed ? (
        <>
          <p className="rate-question">Wusstest du es?</p>
          <div className="rate">
            {buttons.map((b) => (
              <button key={b.g} type="button" className={`rate-btn ${b.cls}`} onClick={() => grade(b.g)}>
                <span>{b.label}</span>
                <small>{hintFor(b.g, intervals[b.g])}</small>
              </button>
            ))}
          </div>
        </>
      ) : (
        <button type="button" className="btn primary wide" onClick={() => setRevealed(true)}>
          Lösung zeigen
        </button>
      )}
    </div>
  );
}
