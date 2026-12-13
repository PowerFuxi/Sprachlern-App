import { useState } from 'react';
import { canListen, canSpeak, listen, MicError, speak } from '../lib/speech';
import { similarity } from '../lib/answer';
import { LEVEL_INFO, levelProgress, previousLevel, UNLOCK_AT, type Level } from '../lib/levels';
import type { LangContent } from '../types';
import type { Progress } from '../lib/progress';

export function SpeakButton({ text, lang, rate, label }: { text: string; lang: string; rate: number; label?: string }) {
  if (!canSpeak) return null;
  return (
    <button
      type="button"
      className="icon-btn"
      aria-label={label ?? 'Vorlesen'}
      title={label ?? 'Vorlesen'}
      onClick={(e) => {
        e.stopPropagation();
        speak(text, lang, rate);
      }}
    >
      🔊
    </button>
  );
}

/** Nachsprechen: Mikrofon an, Erkanntes mit Zielsatz vergleichen. */
export function RepeatButton({ text, lang }: { text: string; lang: string }) {
  const [state, setState] = useState<'idle' | 'listening' | 'result' | 'error'>('idle');
  const [heard, setHeard] = useState('');
  const [score, setScore] = useState(0);
  const [err, setErr] = useState('');
  const [help, setHelp] = useState('');
  if (!canListen) return null;

  const start = async (e: React.MouseEvent) => {
    e.stopPropagation();
    setState('listening');
    try {
      const said = await listen(lang);
      setHeard(said);
      setScore(similarity(said, text));
      setState('result');
    } catch (ex) {
      setErr((ex as Error).message);
      setHelp(ex instanceof MicError ? (ex.help ?? '') : '');
      setState('error');
    }
  };

  return (
    <span className="repeat">
      <button type="button" className={`icon-btn ${state === 'listening' ? 'pulse' : ''}`} aria-label="Nachsprechen" title="Nachsprechen" onClick={start}>
        🎤
      </button>
      {state === 'result' && (
        <span className={`heard ${score >= 0.8 ? 'ok' : score >= 0.5 ? 'mid' : 'bad'}`}>
          {score >= 0.8 ? 'Super!' : score >= 0.5 ? 'Fast!' : 'Nochmal?'} „{heard}“
        </span>
      )}
      {state === 'listening' && <span className="heard">Ich höre zu … sprich jetzt.</span>}
      {state === 'error' && (
        <span className="heard bad" onClick={(e) => e.stopPropagation()}>
          🎤 {err}
          {help && <span className="heard-help">{help}</span>}
        </span>
      )}
    </span>
  );
}

export function ProgressBar({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.round((value / max) * 100) : 0;
  return (
    <div className="bar" role="progressbar" aria-valuenow={value} aria-valuemax={max}>
      <div className="bar-fill" style={{ width: `${pct}%` }} />
    </div>
  );
}

export function BackLink({ to, label = 'Zurück' }: { to: string; label?: string }) {
  return (
    <a className="back" href={to}>
      ‹ {label}
    </a>
  );
}

/** Überschrift einer Niveau-Gruppe, z. B. „B2 · Gute Mittelstufe“. */
export function LevelHeading({ level, extra }: { level: Level; extra?: string }) {
  return (
    <h2 className="level-head">
      <span className="lvl">{level}</span> {LEVEL_INFO[level].name}
      {extra && <span className="muted small"> · {extra}</span>}
    </h2>
  );
}

/** Gesperrtes Niveau: kurz sagen, wann es aufgeht, und Freischalten anbieten. */
export function LockedLevel({
  content,
  progress,
  level,
  what,
  onUnlock,
}: {
  content: LangContent;
  progress: Progress;
  level: Level;
  what: string;
  onUnlock: (level: Level) => void;
}) {
  const prev = previousLevel(content.lang, level);
  const share = prev ? levelProgress(content, progress.langs[content.lang], prev).share : 0;
  return (
    <div className="card locked">
      <p>
        🔒 <strong>{what}</strong>
      </p>
      <p className="muted small">
        {LEVEL_INFO[level].can}
        {prev && ` Geht automatisch auf, wenn ${prev} zu ${Math.round(UNLOCK_AT * 100)} % geschafft ist (jetzt ${Math.round(share * 100)} %).`}
      </p>
      <button type="button" className="btn small" onClick={() => onUnlock(level)}>
        Ich kann das schon – jetzt freischalten
      </button>
    </div>
  );
}
