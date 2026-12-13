import { useMemo, useState } from 'react';
import type { Exercise, GrammarLesson, Lang, LangContent } from '../types';
import { checkAnswer, shuffle, type Check } from '../lib/answer';
import { pickRound, ROUND_SIZE } from '../lib/round';
import { dayKey } from '../lib/dates';
import { pickGrammar } from '../lib/plan';
import type { LangProgress, Progress } from '../lib/progress';
import { withDay } from '../lib/progress';
import { href } from '../lib/route';
import { BackLink, LevelHeading, LockedLevel, ProgressBar, SpeakButton } from './common';
import { groupByLevel, isUnlocked, learnable, unlockedLevel, type Level } from '../lib/levels';

interface Props {
  content: LangContent;
  progress: Progress;
  updateLang: (lang: Lang, fn: (lp: LangProgress) => LangProgress) => void;
  unlock: (level: Level) => void;
  sub?: string;
}

export function Grammar(props: Props) {
  const lesson = props.content.grammar.find((g) => g.id === props.sub);
  if (lesson) return <Lesson key={lesson.id} {...props} lesson={lesson} />;
  return <List {...props} />;
}

function List({ content, progress, unlock }: Props) {
  const stats = progress.langs[content.lang].grammar;
  const rec = pickGrammar(learnable(content, progress).grammar, progress, content.lang);
  const top = unlockedLevel(content, progress);
  return (
    <div className="page">
      <h1>Grammatik {content.flag}</h1>
      <p className="muted">Kurz erklärt auf Deutsch, dann direkt üben. Unter 80 % empfehle ich dir das Thema noch einmal.</p>
      {groupByLevel(content.lang, content.grammar).map(([level, lessons]) => {
        const done = lessons.filter((g) => (stats[g.id]?.bestScore ?? 0) >= 0.8).length;
        return (
          <section key={level}>
            <LevelHeading level={level} extra={`${done}/${lessons.length} sicher`} />
            {isUnlocked(level, top) ? (
              <ul className="list">
                {lessons.map((g) => {
                  const st = stats[g.id];
                  return (
                    <li key={g.id}>
                      <a className="card list-item" href={href({ tab: 'grammar', sub: g.id })}>
                        <span className="li-body">
                          <strong>{g.title}</strong>
                          <span className="muted small">{g.summary}</span>
                          {rec?.lesson.id === g.id && <span className="badge rec">Empfohlen</span>}
                        </span>
                        <span className={`score ${!st ? '' : st.lastScore >= 0.8 ? 'ok' : 'weak'}`}>{st ? `${Math.round(st.lastScore * 100)} %` : 'neu'}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <LockedLevel content={content} progress={progress} level={level} what={`${lessons.length} Grammatikthemen`} onUnlock={unlock} />
            )}
          </section>
        );
      })}
    </div>
  );
}

function Lesson({ content, progress, updateLang, lesson }: Props & { lesson: GrammarLesson }) {
  const [phase, setPhase] = useState<'learn' | 'quiz' | 'result'>('learn');
  const mistakes = progress.langs[content.lang].grammar[lesson.id]?.mistakes;
  const exercises = useMemo(() => pickRound(lesson.exercises, mistakes), [lesson, phase === 'learn']);
  const [idx, setIdx] = useState(0);
  const [wrong, setWrong] = useState<string[]>([]);
  const rate = progress.settings.speechRate;

  const finish = (wrongIds: string[]) => {
    const score = (exercises.length - wrongIds.length) / exercises.length;
    updateLang(content.lang, (lp) => {
      const prev = lp.grammar[lesson.id];
      const mistakes = { ...(prev?.mistakes ?? {}) };
      for (const id of wrongIds) mistakes[id] = (mistakes[id] ?? 0) + 1;
      return withDay(
        {
          ...lp,
          grammar: {
            ...lp.grammar,
            [lesson.id]: {
              attempts: (prev?.attempts ?? 0) + 1,
              lastScore: score,
              bestScore: Math.max(score, prev?.bestScore ?? 0),
              lastDone: dayKey(),
              mistakes,
            },
          },
        },
        { exercises: exercises.length },
      );
    });
    setPhase('result');
  };

  if (phase === 'learn') {
    return (
      <div className="page">
        <BackLink to={href({ tab: 'grammar' })} label="Alle Themen" />
        <h1>{lesson.title}</h1>
        <div className="card explain">
          {lesson.explanation.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <h2>Beispiele</h2>
        <ul className="examples">
          {lesson.examples.map((e) => (
            <li key={e.target} className="card">
              <span>
                <strong>{e.target}</strong>
                <SpeakButton text={e.target} lang={content.speechLang} rate={rate} />
              </span>
              <span className="muted">{e.de}</span>
            </li>
          ))}
        </ul>
        <button type="button" className="btn primary wide" onClick={() => { setIdx(0); setWrong([]); setPhase('quiz'); }}>
          {Math.min(lesson.exercises.length, ROUND_SIZE)} Übungen starten
        </button>
        {lesson.exercises.length > ROUND_SIZE && (
          <p className="muted small center">Jede Runde mischt andere Aufgaben, deine Fehler kommen öfter dran.</p>
        )}
      </div>
    );
  }

  if (phase === 'result') {
    const score = Math.round(((exercises.length - wrong.length) / exercises.length) * 100);
    return (
      <div className="page center">
        <h1>{score >= 80 ? 'Sehr gut! 🎉' : score >= 50 ? 'Gut gemacht 👍' : 'Dranbleiben 💪'}</h1>
        <p className="big">{score} %</p>
        <p>
          {score >= 80
            ? 'Das sitzt. Ich frage das Thema in ein paar Tagen zum Auffrischen wieder ab.'
            : 'Lies die Erklärung noch einmal und versuch es morgen erneut. Ich setze das Thema auf deinen Tagesplan.'}
        </p>
        <div className="actions">
          <button type="button" className="btn" onClick={() => setPhase('learn')}>Erklärung ansehen</button>
          <a className="btn primary" href={href({ tab: 'today' })}>Zum Tagesplan</a>
        </div>
      </div>
    );
  }

  const ex = exercises[idx];
  return (
    <div className="page session">
      <div className="session-top">
        <BackLink to={href({ tab: 'grammar' })} label="Beenden" />
        <span className="muted small">{idx + 1}/{exercises.length}</span>
      </div>
      <ProgressBar value={idx} max={exercises.length} />
      <ExerciseCard
        key={ex.id + idx}
        ex={ex}
        speechLang={content.speechLang}
        rate={rate}
        onNext={(ok) => {
          const w = ok ? wrong : [...wrong, ex.id];
          setWrong(w);
          if (idx + 1 >= exercises.length) finish(w);
          else setIdx(idx + 1);
        }}
      />
    </div>
  );
}

function fill(prompt: string, answer: string) {
  return prompt.replace('___', answer);
}

function ExerciseCard({ ex, speechLang, rate, onNext }: { ex: Exercise; speechLang: string; rate: number; onNext: (ok: boolean) => void }) {
  const [result, setResult] = useState<Check | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const options = useMemo(() => (ex.type === 'choice' ? shuffle(ex.options) : []), [ex]);
  const solution = ex.type === 'choice' ? ex.answer : ex.answer[0];

  const submit = (value: string) => {
    if (result) return;
    if (ex.type === 'choice') {
      setChosen(value);
      setResult(value === ex.answer ? 'correct' : 'wrong');
    } else {
      setResult(checkAnswer(value, ex.answer));
    }
  };

  return (
    <div className="card exercise">
      <p className="prompt">{ex.prompt}</p>
      {ex.type === 'choice' ? (
        <div className="options">
          {options.map((o) => (
            <button
              key={o}
              type="button"
              className={`option ${result && o === ex.answer ? 'right' : ''} ${result && o === chosen && o !== ex.answer ? 'wrong' : ''}`}
              onClick={() => submit(o)}
              disabled={!!result}
            >
              {o}
            </button>
          ))}
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (input.trim()) submit(input);
          }}
        >
          <input
            className={`text-input ${result ?? ''}`}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Deine Antwort"
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            disabled={!!result}
            autoFocus
          />
          {!result && <button className="btn primary wide" type="submit" disabled={!input.trim()}>Prüfen</button>}
        </form>
      )}

      {result && (
        <div className={`feedback ${result}`}>
          <strong>
            {result === 'correct' ? '✅ Richtig!' : result === 'accent' ? '🟡 Fast, achte auf den Akzent.' : '❌ Leider nicht.'}
          </strong>
          <p>
            {fill(ex.prompt, solution)}
            <SpeakButton text={fill(ex.prompt, solution)} lang={speechLang} rate={rate} />
          </p>
          {ex.explain && <p className="muted">{ex.explain}</p>}
          <button type="button" className="btn primary wide" onClick={() => onNext(result !== 'wrong')}>
            Weiter
          </button>
        </div>
      )}
    </div>
  );
}
