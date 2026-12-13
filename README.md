# Parla & Speak – Englisch & Italienisch lernen

Persönliche Lern-App (PWA) fürs Handy: Englisch (B1 → B2) und Italienisch (Anfänger).

## Was die App kann
- **Tagesplan mit Empfehlungen:** fällige Wörter, neue Wörter, empfohlene Grammatiklektion (schwächstes oder nächstes Thema) und Alltagssituation, dazu persönliche Tipps (häufig vergessene Wörter, Fehlerschwerpunkte, vernachlässigte Sprache).
- **Vokabeln** mit Spaced Repetition (FSRS über `ts-fsrs`), Vorlesen und Nachsprechen.
- **Grammatik:** kurze Erklärung auf Deutsch, Beispiele, Übungen (Auswahl und Eintippen).
- **Alltagssituationen:** Dialoge zum Anhören, Rollenspiel-Modus, wichtige Sätze, Quiz.
- **Fortschritt** lokal im Browser (IndexedDB), Export/Import als JSON.
- Offline-fähig und installierbar (Service Worker, Web-App-Manifest).

## Inhalte erweitern
Alle Inhalte liegen als JSON in `src/content/<sprache>/`:
- `vocab.json` – Vokabeln (IDs nie ändern, sonst geht der Lernstand verloren)
- `grammar.json` – Lektionen mit Übungen (`___` markiert die Lücke)
- `situations.json` – Dialoge, Schlüsselsätze, Quiz

`npm test` prüft die Inhalte auf Fehler (doppelte IDs, ungültige Lösungen).

## Entwicklung
```bash
npm install
npm run dev      # lokal starten
npm test         # Tests
npm run build    # Produktionsbuild
```

## Branches & Veröffentlichung
Es gibt nur einen Branch: `prod`. Er ist die Live-Version.
- Jeder Push bzw. Merge nach `prod` testet, baut und veröffentlicht die App über GitHub Actions auf GitHub Pages
  (`.github/workflows/deploy.yml`). Schlagen die Tests fehl, wird nichts veröffentlicht.
- Pull Requests nach `prod` (z. B. von Dependabot) werden vorab automatisch getestet (`.github/workflows/ci.yml`).
- Bei einem Fehler wird der betreffende Commit mit `git revert` rückgängig gemacht; der Revert wird wie jede Änderung sofort live.

Einmalig nötig: Repository → Settings → Pages → Source: **GitHub Actions**.
