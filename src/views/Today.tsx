import type { Lang, LangContent } from '../types';
import { CONTENT } from '../content';
import { buildPlan, type PlanStep } from '../lib/plan';
import { recommend } from '../lib/recommend';
import { streak, type Progress } from '../lib/progress';
import { href } from '../lib/route';
import { currentLevel, LEVEL_INFO } from '../lib/levels';

const ICON: Record<PlanStep['kind'], string> = { review: '🔁', new: '✨', grammar: '📐', situation: '💬' };
const LABEL: Record<PlanStep['kind'], string> = { review: 'Wiederholen', new: 'Neue Wörter', grammar: 'Grammatik', situation: 'Alltagssituation' };

function stepHref(s: PlanStep): string {
  switch (s.kind) {
    case 'review':
      return href({ tab: 'vocab', sub: 'session', param: 'review' });
    case 'new':
      return href({ tab: 'vocab', sub: 'session', param: 'new' });
    case 'grammar':
      return href({ tab: 'grammar', sub: s.targetId });
    case 'situation':
      return href({ tab: 'situations', sub: s.targetId });
  }
}

function isStandalone() {
  return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;
}

export function Today({ content, progress, setLang }: { content: LangContent; progress: Progress; setLang: (l: Lang) => void }) {
  const plan = buildPlan(content, progress);
  const rec = recommend(CONTENT, progress);
  const recContent = CONTENT[rec.lang];
  const s = streak(progress);
  const done = plan.steps.filter((x) => x.done).length;
  const hour = new Date().getHours();
  const lvl = currentLevel(content, progress);
  const hello = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hallo' : 'Guten Abend';

  return (
    <div className="page">
      <section className="hero">
        <h1>{hello}!</h1>
        <p>
          {done === plan.steps.length
            ? `Tagesplan ${content.name} geschafft. Stark! 🎉`
            : `Dein Plan für ${content.name} heute: ${done} von ${plan.steps.length} erledigt.`}
        </p>
        <a className="level-chip" href={href({ tab: 'progress' })}>
          {content.flag} Niveau <b>{lvl.level}</b> · {LEVEL_INFO[lvl.level].name} · {Math.round(lvl.share * 100)} % geschafft
        </a>
        {s > 0 && <p className="streak">🔥 {s} {s === 1 ? 'Tag' : 'Tage'} in Folge</p>}
      </section>

      <section className={`card rec rec-${rec.lang}`} aria-label="Heute empfohlen">
        <small className="rec-label">⭐ Heute empfohlen</small>
        {rec.step ? (
          <>
            <strong className="rec-title">
              {recContent.flag} {recContent.name}: {rec.step.title}
            </strong>
            {rec.levelNote && <p className="rec-level">🎉 {rec.levelNote}</p>}
            <p className="rec-why">{rec.why}</p>
            {rec.switchHint && <p className="rec-switch">🔄 {rec.switchHint}</p>}
            <a
              className="btn primary rec-go"
              href={stepHref(rec.step)}
              onClick={() => rec.lang !== progress.settings.activeLang && setLang(rec.lang)}
            >
              Los geht&apos;s
            </a>
            {rec.then && <p className="muted rec-then">{rec.then}</p>}
          </>
        ) : (
          <>
            <strong className="rec-title">Für heute ist alles geschafft 🎉</strong>
            <p className="rec-why">
              Mehr Pensum bringt jetzt wenig. Wenn du Lust hast: Sprich einen Dialog aus „Alltag“ laut, ohne mitzulesen. Morgen geht es weiter.
            </p>
          </>
        )}
        <details className="rec-info">
          <summary>Englisch und Italienisch am selben Tag – ist das klug?</summary>
          <p>
            <strong>Ja.</strong> Beides am selben Tag ist gut, solange du die Sprachen in <strong>getrennten Blöcken</strong> lernst:
            erst die eine fertig, kurz Pause, dann die andere. So kommen sie sich kaum in die Quere.
          </p>
          <p>
            Italienisch zuerst, solange der Kopf frisch ist. Englisch kannst du dann entspannter dranhängen.
            Dass dir beim Italienisch-Sprechen mal ein englisches Wort rausrutscht, ist normal und kein schlechtes Zeichen.
          </p>
          <p>Wichtiger als die Reihenfolge: jeden Tag ein bisschen, und fällige Wiederholungen vor neuen Wörtern.</p>
        </details>
      </section>

      <h2>Tagesplan {content.flag} {content.name}</h2>
      <ol className="plan">
        {plan.steps.map((st) => (
          <li key={st.kind} className={st.done ? 'done' : ''}>
            <a href={stepHref(st)} className="card plan-step">
              <span className="step-icon">{st.done ? '✅' : ICON[st.kind]}</span>
              <span className="step-body">
                <small>
                  {LABEL[st.kind]}
                  {st.level && st.kind !== 'review' && <span className="lvl small-lvl">{st.level}</span>}
                </small>
                <strong>{st.title}</strong>
                <span className="muted">{st.reason}</span>
              </span>
              <span className="chev">›</span>
            </a>
          </li>
        ))}
      </ol>

      <h2>Meine Empfehlungen</h2>
      <ul className="tips">
        {plan.tips.map((t) => (
          <li key={t} className="card tip">💡 {t}</li>
        ))}
      </ul>

      {!isStandalone() && (
        <div className="card hint">
          📱 <strong>Tipp:</strong> Füge die App zum Startbildschirm hinzu, dann startet sie wie eine normale App und funktioniert auch offline.
          Android/Chrome: Menü ⋮ → „Zum Startbildschirm hinzufügen“. iPhone/Safari: Teilen-Symbol → „Zum Home-Bildschirm“.
        </div>
      )}
    </div>
  );
}
