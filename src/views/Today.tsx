import type { LangContent } from '../types';
import { buildPlan, type PlanStep } from '../lib/plan';
import { streak, type Progress } from '../lib/progress';
import { href } from '../lib/route';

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

export function Today({ content, progress }: { content: LangContent; progress: Progress }) {
  const plan = buildPlan(content, progress);
  const s = streak(progress);
  const done = plan.steps.filter((x) => x.done).length;
  const hour = new Date().getHours();
  const hello = hour < 11 ? 'Guten Morgen' : hour < 18 ? 'Hallo' : 'Guten Abend';

  return (
    <div className="page">
      <section className="hero">
        <h1>{hello}, Stefan!</h1>
        <p>
          {done === plan.steps.length
            ? `Tagesplan ${content.name} geschafft. Stark! 🎉`
            : `Dein Plan für ${content.name} heute: ${done} von ${plan.steps.length} erledigt.`}
        </p>
        {s > 0 && <p className="streak">🔥 {s} {s === 1 ? 'Tag' : 'Tage'} in Folge</p>}
      </section>

      <h2>Tagesplan</h2>
      <ol className="plan">
        {plan.steps.map((st) => (
          <li key={st.kind} className={st.done ? 'done' : ''}>
            <a href={stepHref(st)} className="card plan-step">
              <span className="step-icon">{st.done ? '✅' : ICON[st.kind]}</span>
              <span className="step-body">
                <small>{LABEL[st.kind]}</small>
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
