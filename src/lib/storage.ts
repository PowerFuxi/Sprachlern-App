import { get, set } from 'idb-keyval';
import { emptyProgress, reviveProgress, type Progress } from './progress';

const KEY = 'progress-v1';

export async function loadProgress(): Promise<Progress> {
  try {
    const raw = await get(KEY);
    return raw ? reviveProgress(raw) : emptyProgress();
  } catch (e) {
    console.error('Fortschritt konnte nicht geladen werden', e);
    return emptyProgress();
  }
}

export async function saveProgress(p: Progress): Promise<void> {
  await set(KEY, p);
}

/** Bittet den Browser, die Daten nicht automatisch zu löschen (wichtig auf iOS/Android). */
export async function requestPersistence(): Promise<boolean> {
  if (navigator.storage?.persist) {
    try {
      return await navigator.storage.persist();
    } catch {
      return false;
    }
  }
  return false;
}

export function exportFile(p: Progress): void {
  const blob = new Blob([JSON.stringify(p, null, 1)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `sprachlern-fortschritt-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function importFile(file: File): Promise<Progress> {
  const text = await file.text();
  return reviveProgress(JSON.parse(text));
}
