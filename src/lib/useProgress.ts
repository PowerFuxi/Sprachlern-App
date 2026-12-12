import { useCallback, useEffect, useRef, useState } from 'react';
import type { Lang } from '../types';
import type { LangProgress, Progress } from './progress';
import { loadProgress, requestPersistence, saveProgress } from './storage';

export function useProgress() {
  const [progress, setProgress] = useState<Progress | null>(null);
  const latest = useRef<Progress | null>(null);

  useEffect(() => {
    loadProgress().then((p) => {
      latest.current = p;
      setProgress(p);
    });
    requestPersistence();
  }, []);

  const update = useCallback((fn: (p: Progress) => Progress) => {
    if (!latest.current) return;
    const next = fn(latest.current);
    latest.current = next;
    setProgress(next);
    saveProgress(next).catch((e) => console.error('Speichern fehlgeschlagen', e));
  }, []);

  const updateLang = useCallback(
    (lang: Lang, fn: (lp: LangProgress) => LangProgress) =>
      update((p) => ({ ...p, langs: { ...p.langs, [lang]: fn(p.langs[lang]) } })),
    [update],
  );

  const replace = useCallback((p: Progress) => update(() => p), [update]);

  return { progress, update, updateLang, replace };
}
