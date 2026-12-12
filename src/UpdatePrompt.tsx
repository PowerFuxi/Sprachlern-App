import { useRegisterSW } from 'virtual:pwa-register/react';

/** Zeigt einen Hinweis, wenn eine neue Version der App bereitsteht. */
export function UpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, reg) {
      // Stündlich nach Updates schauen, falls die App lange offen bleibt
      if (reg) setInterval(() => reg.update(), 60 * 60 * 1000);
    },
  });

  if (!needRefresh) return null;
  return (
    <div className="toast">
      <span>Neue Version verfügbar (z. B. neue Inhalte).</span>
      <button type="button" className="btn primary small" onClick={() => updateServiceWorker(true)}>
        Aktualisieren
      </button>
      <button type="button" className="btn small" onClick={() => setNeedRefresh(false)}>
        Später
      </button>
    </div>
  );
}
