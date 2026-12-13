import { useEffect, useMemo, useState } from 'react';
import type { Lang, LangContent, Situation } from '../types';
import { shuffle } from '../lib/answer';
import { dayKey } from '../lib/dates';
import { pickSituation } from '../lib/plan';
import type { LangProgress, Progress } from '../lib/progress';
import { withDay } from '../lib/progress';
import { href } from '../lib/route';
import { canSpeak, speak, stopSpeaking } from '../lib/speech';
import { BackLink, LevelHeading, LockedLevel, RepeatButton, SpeakButton } from './common';
import { groupByLevel, isUnlocked, learnable, unlockedLevel, type Level } from '../lib/levels';

interface Props {
  content: LangContent;
  progress: Progress;
  updateLang: (lang: Lang, fn: (lp: LangProgress) => LangProgress) => void;
  unlock: (level: Level) => void;
  sub?: string;
}

export function Situations(props: Props) {
  const s = props.content.situations.find((x) => x.id === props.sub);
  if (s) return <Detail key={s.id} {...props} situation={s} />;
  return <List {...props} />;
}

function List({ content, progress, unlock }: Props) {
  const stats = progress.langs[content.lang].situations;
  const rec = pickSituation(learnable(content, progress).situations, progress, content.lang);
  const top = unlockedLevel(content, progress);
  return (
    <div className="page">
      <h1>Alltagssituationen {content.flag}</h1>
      <p className="muted">Echte Gespräche aus dem Alltag. Hören, verstehen, deine Rolle laut sprechen.</p>
      {groupByLevel(content.lang, content.situations).map(([level, list]) => {
        const done = list.filter((s) => stats[s.id]).length;
        return (
          <section key={level}>
            <LevelHeading level={level} extra={`${done}/${list.length} geübt`} />
            {isUnlocked(level, top) ? (
              <ul className="list">
                {list.map((s) => {
                  const st = stats[s.id];
                  return (
                    <li key={s.id}>
                      <a className="card list-item" href={href({ tab: 'situations', sub: s.id })}>
                        <span className="li-body">
                          <strong>{s.title}</strong>
                          <span className="muted small">{s.goal}</span>
                          {rec?.situation.id === s.id && <span className="badge rec">Empfohlen</span>}
                        </span>
                        <span className={`score ${st ? (st.lastScore >= 1 ? 'ok' : 'weak') : ''}`}>{st ? `${st.times}×` : 'neu'}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <LockedLevel content={content} progress={progress} level={level} what={`${list.length} Alltagssituationen`} onUnlock={unlock} />
            )}
          </section>
        );
      })}
    </div>
  );
}

function Detail({ content, progress, updateLang, situation }: Props & { situation: Situation }) {
  const [showDe, setShowDe] = useState(false);
  const [roleplay, setRoleplay] = useState(false);
  const [uncovered, setUncovered] = useState<Set<number>>(new Set());
  const [playing, setPlaying] = useState(false);
  const rate = progress.settings.speechRate;
  const lang = content.speechLang;

  const playAll = async () => {
    if (playing) {
      stopSpeaking();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    for (const l of situation.lines) {
      if (!window.speechSynthesis) break;
      await speak(l.text, lang, rate);
      await new Promise((r) => setTimeout(r, roleplay && l.you ? 2500 : 300));
    }
    setPlaying(false);
  };

  return (
    <div className="page">
      <BackLink to={href({ tab: 'situations' })} label="Alle Situationen" />
      <h1>{situation.title}</h1>
      <div className="card setting">
        <p>📍 {situation.setting}</p>
        <p>🎯 {situation.goal}</p>
      </div>

      <div className="toolbar">
        {canSpeak && (
          <button type="button" className="btn small" onClick={playAll}>
            {playing ? '⏹ Stopp' : '▶️ Ganzes Gespräch'}
          </button>
        )}
        <label className="toggle">
          <input type="checkbox" checked={showDe} onChange={(e) => setShowDe(e.target.checked)} /> Deutsch
        </label>
        <label className="toggle">
          <input
            type="checkbox"
            checked={roleplay}
            onChange={(e) => {
              setRoleplay(e.target.checked);
              setUncovered(new Set());
            }}
          />{' '}
          Rollenspiel
        </label>
      </div>
      {roleplay && (
        <p className="muted small">
          Rollenspiel: Deine Sätze sind versteckt. Sprich sie zuerst laut (die deutsche Übersetzung hilft dir), dann tippe zum Prüfen.
        </p>
      )}

      <ul className="dialog">
        {situation.lines.map((l, i) => {
          const hidden = roleplay && l.you && !uncovered.has(i);
          return (
            <li key={i} className={`bubble ${l.you ? 'me' : 'them'}`} onClick={() => hidden && setUncovered(new Set(uncovered).add(i))}>
              <small>{l.speaker}</small>
              {hidden ? (
                <>
                  <span className="hidden-line">Tippen zum Aufdecken</span>
                  <span className="muted small">{l.de}</span>
                </>
              ) : (
                <>
                  <span>
                    {l.text}
                    <SpeakButton text={l.text} lang={lang} rate={rate} />
                    {l.you && <RepeatButton text={l.text} lang={lang} />}
                  </span>
                  {(showDe || (roleplay && l.you)) && <span className="muted small">{l.de}</span>}
                </>
              )}
            </li>
          );
        })}
      </ul>

      <h2>Wichtige Sätze</h2>
      <ul className="examples">
        {situation.phrases.map((p) => (
          <li key={p.target} className="card">
            <span>
              <strong>{p.target}</strong>
              <SpeakButton text={p.target} lang={lang} rate={rate} />
              <RepeatButton text={p.target} lang={lang} />
            </span>
            <span className="muted">{p.de}</span>
          </li>
        ))}
      </ul>

      <h2>Was sagst du?</h2>
      <Practice
        situation={situation}
        speechLang={lang}
        rate={rate}
        onDone={(score) =>
          updateLang(content.lang, (lp) => {
            const prev = lp.situations[situation.id];
            return withDay(
              {
                ...lp,
                situations: {
                  ...lp.situations,
                  [situation.id]: { times: (prev?.times ?? 0) + 1, lastScore: score, lastDone: dayKey() },
                },
              },
              { exercises: situation.practice.length },
            );
          })
        }
      />
    </div>
  );
}

function Practice({ situation, speechLang, rate, onDone }: { situation: Situation; speechLang: string; rate: number; onDone: (score: number) => void }) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [saved, setSaved] = useState(false);
  const order = useMemo(
    () => Object.fromEntries(situation.practice.map((q) => [q.id, shuffle(q.options.map((_, i) => i))])),
    [situation],
  );
  const allDone = situation.practice.every((q) => answers[q.id] !== undefined);
  const correct = situation.practice.filter((q) => answers[q.id] === q.answer).length;

  useEffect(() => {
    if (allDone && !saved) {
      setSaved(true);
      onDone(correct / situation.practice.length);
    }
  }, [allDone, saved, correct, situation, onDone]);

  return (
    <div className="practice">
      {situation.practice.map((q) => {
        const a = answers[q.id];
        return (
          <div key={q.id} className="card exercise">
            <p className="prompt">{q.prompt}</p>
            <div className="options">
              {order[q.id].map((i) => (
                <button
                  key={i}
                  type="button"
                  disabled={a !== undefined}
                  className={`option ${a !== undefined && i === q.answer ? 'right' : ''} ${a === i && i !== q.answer ? 'wrong' : ''}`}
                  onClick={() => {
                    setAnswers({ ...answers, [q.id]: i });
                    if (i === q.answer) speak(q.options[i], speechLang, rate);
                  }}
                >
                  {q.options[i]}
                </button>
              ))}
            </div>
            {a !== undefined && q.explain && <p className="muted small">{q.explain}</p>}
          </div>
        );
      })}
      {allDone && (
        <div className="card result">
          <p>
            <strong>
              {correct} von {situation.practice.length} richtig.
            </strong>{' '}
            {correct === situation.practice.length ? 'Du bist bereit für die echte Situation! 🎉' : 'Spiel den Dialog noch einmal im Rollenspiel durch.'}
          </p>
          <a className="btn primary wide" href={href({ tab: 'today' })}>
            Gespeichert ✓ Zum Tagesplan
          </a>
        </div>
      )}
    </div>
  );
}
