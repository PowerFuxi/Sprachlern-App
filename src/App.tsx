import { useCallback, useEffect } from 'react';
import { CONTENT, LANGS } from './content';
import { href, useRoute, type Tab } from './lib/route';
import { useProgress } from './lib/useProgress';
import type { Settings } from './lib/progress';
import type { Lang } from './types';
import { rememberUnlocked, type Level } from './lib/levels';
import { Today } from './views/Today';
import { Vocab } from './views/Vocab';
import { Grammar } from './views/Grammar';
import { Situations } from './views/Situations';
import { ProgressView } from './views/ProgressView';
import { UpdatePrompt } from './UpdatePrompt';

const NAV: { tab: Tab; icon: string; label: string }[] = [
  { tab: 'today', icon: '🏠', label: 'Heute' },
  { tab: 'vocab', icon: '🃏', label: 'Vokabeln' },
  { tab: 'grammar', icon: '📐', label: 'Grammatik' },
  { tab: 'situations', icon: '💬', label: 'Alltag' },
  { tab: 'progress', icon: '📈', label: 'Fortschritt' },
];

export default function App() {
  const { progress, update, updateLang, replace } = useProgress();
  const route = useRoute();

  const setSettings = useCallback(
    (patch: Partial<Settings>) => update((p) => ({ ...p, settings: { ...p.settings, ...patch } })),
    [update],
  );

  // Erreichte Niveaus festhalten, damit neue Inhalte ein offenes Niveau nicht wieder sperren
  const remembered = progress ? rememberUnlocked(CONTENT, progress) : undefined;
  useEffect(() => {
    if (remembered) setSettings({ unlocked: remembered });
  }, [remembered?.en, remembered?.it, setSettings]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!progress) return <div className="loading">Lädt …</div>;

  const lang = progress.settings.activeLang;
  const content = CONTENT[lang];
  const unlock = (level: Level) => setSettings({ unlocked: { ...progress.settings.unlocked, [lang]: level } });
  const switchLang = (l: Lang) => {
    setSettings({ activeLang: l });
    // In einer Lektion/Situation zurück zur Liste, da Inhalte sprachabhängig sind
    if (route.sub && route.sub !== 'session') window.location.hash = href({ tab: route.tab });
  };

  return (
    <div className={`app lang-${lang}`}>
      <header className="topbar">
        <span className="brand">Parla &amp; Speak</span>
        <div className="lang-switch" role="tablist" aria-label="Sprache">
          {LANGS.map((l) => (
            <button
              key={l}
              type="button"
              role="tab"
              aria-selected={l === lang}
              className={l === lang ? 'active' : ''}
              onClick={() => switchLang(l)}
            >
              {CONTENT[l].flag} {CONTENT[l].name}
            </button>
          ))}
        </div>
      </header>

      <main>
        {route.tab === 'today' && <Today content={content} progress={progress} setLang={(l) => setSettings({ activeLang: l })} />}
        {route.tab === 'vocab' && (
          <Vocab key={lang + (route.sub ?? '') + (route.param ?? '')} content={content} progress={progress} updateLang={updateLang} unlock={unlock} sub={route.sub} param={route.param} />
        )}
        {route.tab === 'grammar' && <Grammar key={lang} content={content} progress={progress} updateLang={updateLang} unlock={unlock} sub={route.sub} />}
        {route.tab === 'situations' && <Situations key={lang} content={content} progress={progress} updateLang={updateLang} unlock={unlock} sub={route.sub} />}
        {route.tab === 'progress' && <ProgressView progress={progress} setSettings={setSettings} replace={replace} />}
      </main>

      <nav className="tabbar">
        {NAV.map((n) => (
          <a key={n.tab} href={href({ tab: n.tab })} className={route.tab === n.tab ? 'active' : ''}>
            <span className="tab-icon">{n.icon}</span>
            <span>{n.label}</span>
          </a>
        ))}
      </nav>
      <UpdatePrompt />
    </div>
  );
}
