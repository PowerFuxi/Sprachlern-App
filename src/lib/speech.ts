let voicesCache: SpeechSynthesisVoice[] = [];

function loadVoices() {
  if ('speechSynthesis' in window) voicesCache = window.speechSynthesis.getVoices();
}
if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

export const canSpeak = typeof window !== 'undefined' && 'speechSynthesis' in window;

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  if (!voicesCache.length) loadVoices();
  const base = lang.slice(0, 2);
  return (
    voicesCache.find((v) => v.lang.replace('_', '-') === lang && v.localService) ??
    voicesCache.find((v) => v.lang.replace('_', '-') === lang) ??
    voicesCache.find((v) => v.lang.startsWith(base))
  );
}

export function speak(text: string, lang: string, rate = 0.9): Promise<void> {
  return new Promise((resolve) => {
    if (!canSpeak) return resolve();
    // Text in Klammern / Platzhalter nicht vorlesen
    const clean = text.replace(/\(.*?\)/g, '').replace(/…/g, '').trim();
    const u = new SpeechSynthesisUtterance(clean);
    u.lang = lang;
    u.rate = rate;
    const v = pickVoice(lang);
    if (v) u.voice = v;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    window.speechSynthesis.speak(u);
  });
}

export function stopSpeaking() {
  if (canSpeak) window.speechSynthesis.cancel();
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyRecognition = any;

function recognitionCtor(): (new () => AnyRecognition) | undefined {
  const w = window as unknown as Record<string, unknown>;
  return (w.SpeechRecognition ?? w.webkitSpeechRecognition) as (new () => AnyRecognition) | undefined;
}

export const canListen = typeof window !== 'undefined' && !!recognitionCtor();

/** Hört einmal zu und gibt den erkannten Text zurück. */
export function listen(lang: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const Ctor = recognitionCtor();
    if (!Ctor) return reject(new Error('Spracherkennung wird von diesem Browser nicht unterstützt.'));
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = false;
    r.maxAlternatives = 3;
    let done = false;
    r.onresult = (e: AnyRecognition) => {
      done = true;
      resolve(e.results[0][0].transcript as string);
    };
    r.onerror = (e: AnyRecognition) => {
      done = true;
      reject(new Error(e.error === 'not-allowed' ? 'Mikrofon-Zugriff wurde nicht erlaubt.' : 'Nichts verstanden. Versuch es noch einmal.'));
    };
    r.onend = () => {
      if (!done) reject(new Error('Nichts verstanden. Versuch es noch einmal.'));
    };
    r.start();
  });
}
