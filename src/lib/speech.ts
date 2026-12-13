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

const isAndroid = typeof navigator !== 'undefined' && /android/i.test(navigator.userAgent);

/** Fehler mit laienverständlicher Erklärung, was man tun kann. */
export class MicError extends Error {
  constructor(
    message: string,
    public help?: string,
  ) {
    super(message);
  }
}

const SETTINGS_HELP = isAndroid
  ? 'So geht es: 1) Die Seite in Chrome öffnen, auf das Schloss-Symbol neben der Adresse tippen → Berechtigungen → Mikrofon → Zulassen. ' +
    '2) In den Handy-Einstellungen → Apps → Chrome → Berechtigungen → Mikrofon → „Bei Nutzung der App zulassen“. ' +
    '3) Die App danach ganz schließen (auch aus den zuletzt geöffneten Apps wischen) und neu öffnen.'
  : 'Erlaube das Mikrofon in den Website-Einstellungen des Browsers (Schloss-Symbol neben der Adresse) und lade die Seite danach neu.';

export function micErrorFor(code: string | undefined): MicError {
  switch (code) {
    case 'not-allowed':
    case 'NotAllowedError':
    case 'SecurityError':
      return new MicError('Die App darf das Mikrofon gerade nicht benutzen.', SETTINGS_HELP);
    case 'service-not-allowed':
      return new MicError(
        'Die Spracherkennung des Handys ist blockiert.',
        isAndroid
          ? 'Prüfe in den Handy-Einstellungen → Apps → Google → Berechtigungen, ob das Mikrofon erlaubt ist. Die Spracherkennung läuft über die Google-App. Danach die App neu öffnen.'
          : SETTINGS_HELP,
      );
    case 'audio-capture':
    case 'NotFoundError':
    case 'NotReadableError':
    case 'AbortError':
      return new MicError(
        'Das Mikrofon ist gerade nicht verfügbar.',
        'Vielleicht benutzt eine andere App es gerade (z. B. ein Anruf oder eine Sprachnachricht). Schließ die andere App und versuch es noch einmal.',
      );
    case 'network':
      return new MicError('Für die Spracherkennung braucht es Internet.', 'Prüfe deine Verbindung und versuch es noch einmal.');
    case 'language-not-supported':
      return new MicError(
        'Diese Sprache kann dein Handy noch nicht erkennen.',
        isAndroid ? 'In den Handy-Einstellungen unter „Spracheingabe“ bzw. „Google Spracherkennung“ kannst du die Sprache hinzufügen.' : undefined,
      );
    case 'unsupported':
      return new MicError('Nachsprechen klappt in diesem Browser leider nicht.', 'Am besten funktioniert es in Chrome.');
    default:
      return new MicError('Nichts verstanden. Tipp aufs Mikrofon und sprich direkt danach.');
  }
}

/**
 * Fragt das Mikrofon einmal über getUserMedia an. Das löst zuverlässig die Erlaubnis-Abfrage aus
 * und liefert genauere Fehler als die Spracherkennung allein.
 */
async function ensureMicPermission(): Promise<void> {
  try {
    const perm = await navigator.permissions?.query({ name: 'microphone' as PermissionName });
    if (perm?.state === 'granted') return;
  } catch {
    /* permissions-API fehlt oder kennt „microphone“ nicht: einfach weiter */
  }
  if (!navigator.mediaDevices?.getUserMedia) return;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((t) => t.stop());
  } catch (e) {
    throw micErrorFor((e as DOMException).name);
  }
}

/** Hört einmal zu und gibt den erkannten Text zurück. */
export async function listen(lang: string): Promise<string> {
  const Ctor = recognitionCtor();
  if (!Ctor) throw micErrorFor('unsupported');
  // Vorlesen stoppen, sonst blockiert die Sprachausgabe auf Android das Mikrofon.
  stopSpeaking();
  await ensureMicPermission();

  return new Promise((resolve, reject) => {
    const r = new Ctor();
    r.lang = lang;
    r.interimResults = false;
    r.maxAlternatives = 3;
    let done = false;
    const finish = (fn: () => void) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      fn();
    };
    const timer = setTimeout(() => {
      finish(() => reject(micErrorFor('no-speech')));
      try {
        r.abort();
      } catch {
        /* egal */
      }
    }, 12_000);
    r.onresult = (e: AnyRecognition) => finish(() => resolve(e.results[0][0].transcript as string));
    r.onerror = (e: AnyRecognition) => finish(() => reject(micErrorFor(e.error)));
    r.onend = () => finish(() => reject(micErrorFor('no-speech')));
    try {
      r.start();
    } catch {
      finish(() => reject(micErrorFor('audio-capture')));
    }
  });
}
