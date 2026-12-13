import { useState } from 'react';
import { canListen, canSpeak, listen, MicError, speak } from '../lib/speech';
import { similarity } from '../lib/answer';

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
