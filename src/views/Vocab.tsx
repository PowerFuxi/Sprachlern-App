import { useEffect, useMemo, useState } from 'react';
import type { Lang, LangContent, VocabItem } from '../types';
import type { LangProgress, Progress } from '../lib/progress';
import { today, withDay } from '../lib/progress';
import { href } from '../lib/route';
import { dueItems, formatInterval, masteredCount, newItems, preview, Rating, review, type Grade } from '../lib/srs';
import { speak } from '../lib/speech';
import { BackLink, ProgressBar, RepeatButton, SpeakButton } from './common';

interface Props {
  content: LangContent;
  progress: Progress;
  updateLang: (lang: Lang, fn: (lp: LangProgress) => LangProgress) => void;
  sub?: string;
  param?: string;
}

export function Vocab(props: Props) {
  if (props.sub === 'session') return <Session {...props} mode={(props.param as Mode) ?? 'mix'} />;
  return <Overview {...props} />;
}

function Overview({ content, progress }: Props) {
  const lp = progress.langs[content.lang];
  const due = dueItems(content.vocab, lp).length;
  const fresh = newItems(content.vocab, lp).length;
  const learned = Object.keys(lp.cards).length;
  const mastered = masteredCount(lp);
  const newLeft = Math.min(Math.max(0, progress.settings.newPerDay - today(lp).newCards), fresh);

  const topics = useMemo(() => {
    const m = new Map<string, VocabItem[]>();
    for (const v of content.vocab) m.set(v.topic, [...(m.get(v.topic) ?? []), v]);
    return [...m.entries()];
  }, [content]);

  return (
    <div className="page">
      <h1>Vokabeln {content.flag}</h1>
      <div className="stats">
        <div className="stat"><b>{due}</b><span>fällig</span></div>
        <div className="stat"><b>{learned}</b><span>gelernt</span></div>
        <div className="stat"><b>{mastered}</b><span>sicher</span></div>
        <div className="stat"><b>{fresh}</b><span>neu</span></div>
      </div>

      <div className="actions">
        <a className={`btn primary ${due + newLeft === 0 ? 'disabled' : ''}`} href={href({ tab: 'vocab', sub: 'session', param: 'mix' })}>
          {due + newLeft > 0 ? `Jetzt lernen (${due} + ${newLeft} neu)` : 'Für heute alles erledigt ✅'}
        </a>
        {due === 0 && newLeft === 0 && fresh > 0 && (
          <a className="btn" href={href({ tab: 'vocab', sub: 'session', param: 'extra' })}>
            5 Extra-Wörter lernen
          </a>
        )}
      </div>

      <p className="muted small">
        Die App fragt jedes Wort genau dann wieder ab, wenn du es sonst vergessen würdest (Spaced Repetition mit FSRS). Sei bei der Bewertung ehrlich, dann klappt das am besten.
      </p>

      <h2>Themen</h2>
      {topics.map(([topic, items]) => {
        const n = items.filter((v) => lp.cards[v.id]).length;
        return (
          <details key={topic} className="card topic">
            <summary>
              <span>{topic}</span>
              <span className="muted small">{n}/{items.length}</span>
            </summary>
            <ProgressBar value={n} max={items.length} />
            <ul className="wordlist">
              {items.map((v) => {
                const c = lp.cards[v.id];
                return (
                  <li key={v.id}>
                    <span className={`dot ${!c ? 'new' : c.stability >= 21 ? 'good' : c.lapses > 0 ? 'weak' : 'learn'}`} />
                    <span className="w-target">{v.target}</span>
                    <span className="w-de muted">{v.de}</span>
                    <SpeakButton text={v.target} lang={content.speechLang} rate={progress.settings.speechRate} />
                  </li>
                );
              })}
            </ul>
          </details>
        );
      })}
    </div>
  );
}

type Mode = 'mix' | 'review' | 'new' | 'extra';

function buildQueue(content: LangContent, progress: Progress, mode: Mode): VocabItem[] {
  const lp = progress.langs[content.lang];
  const due = dueItems(content.vocab, lp).slice(0, 100);
  const fresh = newItems(content.vocab, lp);
  const newLeft = Math.max(0, progress.settings.newPerDay - today(lp).newCards);
  const dueCount = due.length;
  const allowedNew = dueCount > 40 ? Math.min(newLeft, 3) : newLeft;
  switch (mode) {
    case 'review':
      return due;
    case 'new':
      return fresh.slice(0, allowedNew);
    case 'extra':
      return fresh.slice(0, 5);
    default:
      return [...due, ...fresh.slice(0, allowedNew)];
  }
}

function Session({ content, progress, updateLang, mode }: Props & { mode: Mode }) {
  const [queue, setQueue] = useState<VocabItem[]>(() => buildQueue(content, progress, mode));
  const [total] = useState(queue.length);
  const [doneCount, setDoneCount] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [stats, setStats] = useState({ again: 0, ok: 0 });
  const lp = progress.langs[content.lang];
  const item = queue[0];
  const card = item ? lp.cards[item.id] : undefined;
  const rate = progress.settings.speechRate;

  useEffect(() => {
    if (revealed && item) speak(item.target, content.speechLang, rate);
  }, [revealed, item, content.speechLang, rate]);

  if (!item) {
    return (
      <div className="page center">
        <h1>Geschafft! 🎉</h1>
        {total > 0 ? (
          <p>
            {total} Wörter geschafft.{' '}
            {stats.again > 0
              ? `${stats.again}× „Nochmal“: Diese Wörter kommen in den nächsten Tagen öfter dran.`
              : 'Ohne ein einziges „Nochmal“. Stark!'}
          </p>
        ) : (
          <p>Gerade ist nichts fällig. Komm später wieder oder schau dir eine Grammatiklektion an.</p>
        )}
        <a className="btn primary" href={href({ tab: 'today' })}>Zurück zum Tagesplan</a>
      </div>
    );
  }

  const intervals = preview(card);
  const isNew = !card;

  const grade = (g: Grade) => {
    const now = new Date();
    const next = review(card, g, now);
    updateLang(content.lang, (cur) =>
      withDay({ ...cur, cards: { ...cur.cards, [item.id]: next } }, isNew ? { newCards: 1 } : { reviews: 1 }),
    );
    setStats((s) => (g === Rating.Again ? { ...s, again: s.again + 1 } : { ...s, ok: s.ok + 1 }));
    const soon = next.due.getTime() - now.getTime() < 20 * 60_000;
    setQueue((q) => (soon ? [...q.slice(1), item] : q.slice(1)));
    if (!soon) setDoneCount((n) => n + 1);
    setRevealed(false);
  };

  const buttons: { g: Grade; label: string; cls: string }[] = [
    { g: Rating.Again, label: 'Nochmal', cls: 'again' },
    { g: Rating.Hard, label: 'Schwer', cls: 'hard' },
    { g: Rating.Good, label: 'Gut', cls: 'good' },
    { g: Rating.Easy, label: 'Leicht', cls: 'easy' },
  ];

  return (
    <div className="page session">
      <div className="session-top">
        <BackLink to={href({ tab: 'vocab' })} label="Beenden" />
        <span className="muted small">{doneCount}/{total}</span>
      </div>
      <ProgressBar value={doneCount} max={total} />

      <div className="flash card" onClick={() => setRevealed(true)}>
        <div className="flash-meta">
          {isNew && <span className="badge">Neu</span>}
          <span className="muted small">{item.topic}</span>
        </div>
        <div className="flash-front">{item.de}</div>
        {revealed ? (
          <div className="flash-back">
            <div className="flash-target">
              {item.target}
              <SpeakButton text={item.target} lang={content.speechLang} rate={rate} />
              <RepeatButton text={item.target} lang={content.speechLang} />
            </div>
            {item.example && (
              <div className="flash-example">
                <span>
                  {item.example}
                  <SpeakButton text={item.example} lang={content.speechLang} rate={rate} label="Beispiel vorlesen" />
                </span>
                <span className="muted">{item.exampleDe}</span>
              </div>
            )}
          </div>
        ) : (
          <p className="muted small tap">Überleg dir die Übersetzung, am besten laut. Dann tippen zum Aufdecken.</p>
        )}
      </div>

      {revealed ? (
        <div className="rate">
          {buttons.map((b) => (
            <button key={b.g} type="button" className={`rate-btn ${b.cls}`} onClick={() => grade(b.g)}>
              <span>{b.label}</span>
              <small>{formatInterval(intervals[b.g])}</small>
            </button>
          ))}
        </div>
      ) : (
        <button type="button" className="btn primary wide" onClick={() => setRevealed(true)}>
          Aufdecken
        </button>
      )}
    </div>
  );
}
