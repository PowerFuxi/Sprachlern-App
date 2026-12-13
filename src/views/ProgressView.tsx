import { useRef, useState } from 'react';
import type { Lang } from '../types';
import { CONTENT, LANGS } from '../content';
import { addDays, dayKey } from '../lib/dates';
import { streak, type Progress, type Settings } from '../lib/progress';
import { masteredCount } from '../lib/srs';
import { exportFile, importFile } from '../lib/storage';
import { canListen, canSpeak, speak } from '../lib/speech';
import { ProgressBar } from './common';
import { courseLevels, LEVEL_INFO, levelProgress, unlockedLevel, isUnlocked, currentLevel, COURSE, UNLOCK_AT } from '../lib/levels';

interface Props {
  progress: Progress;
  setSettings: (patch: Partial<Settings>) => void;
  replace: (p: Progress) => void;
}

function activity(p: Progress, lang: Lang, key: string) {
  const d = p.langs[lang].history[key];
  return d ? d.reviews + d.newCards + d.exercises : 0;
}

export function ProgressView({ progress, setSettings, replace }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState('');
  const days = Array.from({ length: 14 }, (_, i) => addDays(dayKey(), i - 13));
  const max = Math.max(1, ...days.map((d) => activity(progress, 'en', d) + activity(progress, 'it', d)));

  return (
    <div className="page">
      <h1>Fortschritt</h1>
      <p className="streak">🔥 Serie: {streak(progress)} Tage</p>

      <div className="card">
        <h3>Letzte 14 Tage</h3>
        <div className="chart" aria-label="Aktivität der letzten 14 Tage">
          {days.map((d) => {
            const en = activity(progress, 'en', d);
            const it = activity(progress, 'it', d);
            return (
              <div key={d} className="col" title={`${d}: Englisch ${en}, Italienisch ${it}`}>
                <div className="stack">
                  <div className="seg it" style={{ height: `${(it / max) * 100}%` }} />
                  <div className="seg en" style={{ height: `${(en / max) * 100}%` }} />
                </div>
                <small>{Number(d.slice(8))}</small>
              </div>
            );
          })}
        </div>
        <p className="legend small">
          <span className="sw en" /> Englisch <span className="sw it" /> Italienisch
        </p>
      </div>

      {LANGS.map((lang) => {
        const c = CONTENT[lang];
        const lp = progress.langs[lang];
        const top = unlockedLevel(c, progress);
        const cur = currentLevel(c, progress).level;
        return (
          <div key={lang} className="card">
            <h3>
              {c.flag} {c.name}: dein Weg bis {COURSE[lang].goal}
            </h3>
            <ol className="ladder">
              {courseLevels(lang).map((l) => {
                const lv = levelProgress(c, lp, l);
                const open = isUnlocked(l, top);
                const done = open && lv.share >= UNLOCK_AT && l !== cur;
                return (
                  <li key={l} className={`rung ${l === cur ? 'current' : done ? 'done' : open ? '' : 'locked'}`}>
                    <span className="lvl" style={{ background: `var(--${lang})` }}>{l}</span>
                    <span className="rung-body">
                      <strong>
                        {LEVEL_INFO[l].name} {done ? '✅' : open ? '' : '🔒'}
                      </strong>
                      <span className="muted small">{LEVEL_INFO[l].can}</span>
                      {open && (
                        <>
                          <ProgressBar value={Math.round(lv.share * 100)} max={100} />
                          <span className="muted small">
                            {Math.round(lv.share * 100)} % · Wörter {lv.vocab[0]}/{lv.vocab[1]} · Grammatik {lv.grammar[0]}/{lv.grammar[1]} · Alltag {lv.situations[0]}/{lv.situations[1]}
                          </span>
                        </>
                      )}
                      {!open && l === courseLevels(lang)[courseLevels(lang).indexOf(top) + 1] && (
                        <button
                          type="button"
                          className="btn small"
                          onClick={() => setSettings({ unlocked: { ...progress.settings.unlocked, [lang]: l } })}
                        >
                          Ich kann das schon – freischalten
                        </button>
                      )}
                    </span>
                  </li>
                );
              })}
            </ol>
            <p className="muted small">
              Ein Niveau gilt ab {Math.round(UNLOCK_AT * 100)} % als geschafft, dann geht das nächste automatisch auf. Gesamt: {Object.keys(lp.cards).length} von {c.vocab.length} Wörtern gesehen, {masteredCount(lp)} sitzen sicher.
            </p>
          </div>
        );
      })}

      <h2>Einstellungen</h2>
      <div className="card settings">
        <label>
          Neue Wörter pro Tag und Sprache: <b>{progress.settings.newPerDay}</b>
          <input
            type="range"
            min={3}
            max={30}
            value={progress.settings.newPerDay}
            onChange={(e) => setSettings({ newPerDay: Number(e.target.value) })}
          />
        </label>
        <p className="muted small">Meine Empfehlung: 10. Mehr klingt verlockend, aber jedes neue Wort kommt in den nächsten Tagen mehrfach zurück.</p>
        <label>
          Sprechtempo Vorlesen: <b>{progress.settings.speechRate.toFixed(1)}×</b>
          <input
            type="range"
            min={0.5}
            max={1.2}
            step={0.1}
            value={progress.settings.speechRate}
            onChange={(e) => setSettings({ speechRate: Number(e.target.value) })}
          />
        </label>
        <div className="actions">
          <button type="button" className="btn small" onClick={() => speak('Nice to meet you!', 'en-GB', progress.settings.speechRate)}>🔊 Test 🇬🇧</button>
          <button type="button" className="btn small" onClick={() => speak('Piacere, mi chiamo Alex.', 'it-IT', progress.settings.speechRate)}>🔊 Test 🇮🇹</button>
        </div>
        <p className="muted small">
          Vorlesen: {canSpeak ? 'verfügbar' : 'nicht verfügbar'} · Nachsprechen (Mikrofon): {canListen ? 'verfügbar' : 'in diesem Browser nicht verfügbar (am besten Chrome auf Android)'}
        </p>
      </div>

      <h2>Sicherung</h2>
      <div className="card">
        <p className="small">
          Dein Fortschritt liegt nur auf diesem Gerät. Mach ab und zu eine Sicherung, vor allem bevor du das Handy wechselst oder den Browser-Speicher löschst.
        </p>
        <div className="actions">
          <button type="button" className="btn" onClick={() => exportFile(progress)}>⬇️ Exportieren</button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>⬆️ Importieren</button>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={async (e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            try {
              const p = await importFile(f);
              if (confirm('Aktuellen Fortschritt durch die Datei ersetzen?')) {
                replace(p);
                setMsg('Import erfolgreich ✓');
              }
            } catch (err) {
              setMsg(`Import fehlgeschlagen: ${(err as Error).message}`);
            }
            e.target.value = '';
          }}
        />
        {msg && <p className="small">{msg}</p>}
      </div>
      <p className="muted small center">Version {__APP_VERSION__}</p>
    </div>
  );
}
