# Versionen

Die Version des Spiels hat die Form **MAJOR.MINOR.PATCH** (z.B. `2.0.1`, seit 20.12.2026; bis 2.0 nur MAJOR.MINOR). Sie steht in `src/version.ts` (`APP_VERSION`), in `package.json` und als oberste Überschrift in `CHANGELOG.md`; `pls test` prüft, dass die drei zusammenpassen. Das Spiel zeigt sie im Menü und in der Debug-Ansicht.

Tokens (`game=2.0`) und Aufzeichnungen (`"game": "2.0"`) tragen nur **MAJOR.MINOR** (`GAME_VERSION`), die Version des Spielverhaltens. Wozu: Ändert sich das Spielverhalten, passen alte Tokens und Aufzeichnungen nicht mehr. Mit der Version weiss man, mit welchem Stand sie entstanden sind, und kann sie mit diesem Stand nachspielen. PATCH ändert am Spielablauf nichts, darum bleiben sie gültig.

## Wann was hochzählen

| Was ändert sich? | Version | Beispiel |
|---|---|---|
| **Spielregeln**, was ein Spieler merkt: Siegbedingung, neue Gebäude oder Gegenstände | **MAJOR**: 2.0.1 → 3.0.0 | Wonder & Diamonds Update (2.0) |
| **Verhalten, aber nicht die Regeln:** KI, Claudy, Balancing-Zahlen wie Kosten, Fehler im Spielablauf | **MINOR**: 2.0.1 → 2.1.0 | Claudy wird schlauer, die Burg kostet mehr Stein |
| **Nichts am Spielablauf:** Anzeige, Debug-Ansicht, Hilfe, Werkzeuge | **PATCH**: 2.0.0 → 2.0.1 | Umstellung auf pls (2.0.1), Player-Knöpfe |
| Nur Doku oder Code, den Spieler nie sehen | keine, kein Release nötig | README, `docs/` |

Faustregel: **Braucht der Regressionstest einen neuen Sollstand (`test/golden.json`), ist mindestens MINOR fällig.** Genau dann werden alte Tokens und Aufzeichnungen ungültig. Prüfen mit `git diff v<letzte Version> -- test/golden.json`.

PATCH gibt es, weil GitHub Pages nur noch über ein Release veröffentlicht: Ohne PATCH käme eine Änderung an der Anzeige nie auf die Seite, ausser man zählte MINOR hoch und machte damit alle Tokens ungültig.

## Veröffentlichen

Veröffentlicht wird mit `pls release` (Task-Runner, siehe `CLAUDE.md`). GitHub Pages baut nur, wenn sich der Branch `release` bewegt; jeder Push auf `main` wird geprüft (`.github/workflows/check.yml`), aber nicht veröffentlicht.

1. **Während der Arbeit** sammeln wir Einträge in `CHANGELOG.md` unter `## Unreleased`. Claude ergänzt eine Zeile, wenn ein Commit etwas ändert, das Spieler oder Mitentwickler merken. Ein grösseres Update darf schon seine Zielversion als Überschrift tragen (z.B. 2.0 während des Wonder & Diamonds Update).
2. **Vorbereiten** (ein Commit, z.B. `chore: prepare release 2.1.0`): Version nach der Tabelle oben wählen, in `src/version.ts` und `package.json` setzen, `## Unreleased` in `## 2.1.0 – Titel` umbenennen. `pls check` prüft, dass alles zusammenpasst.
3. **Dani** ruft im Terminal `pls release` auf. Es prüft (auf `main`, nichts offen, gleich wie `origin`, Version neu), lässt `pls check` laufen, fragt nach, erstellt den Tag `v2.1.0` mit Titel und Abschnitt als Nachricht und pusht `main`, Tag und `release` in einem Rutsch. Claude ruft `pls release` nie auf.

Einmalig auf GitHub nötig: Settings → Environments → github-pages → Deployment branches: `release` erlauben.

## Einen alten Stand ansehen oder vergleichen

```bash
git worktree add ../economy-v1.0 v1.0     # alter Stand in einem eigenen Ordner
cd ../economy-v1.0 && npm install
pls simulate --stats 100           # z.B. alt gegen neu vergleichen
pls simulate --replay ../economy1267/recordings/dani_vs_claudy_1.json
git worktree remove ../economy-v1.0       # danach wieder weg
```

Tokens einer älteren Version in der Dokumentation tragen `game=<Version>`. `scripts/checks.ts` prüft dann nur, dass sie lesbar sind, nicht ihre Prüfsumme.

## Bisherige Versionen

* **1.0** (Tag `v1.0`, 19.12.2026): Browser-Port mit Weltwunder-Countdown (beide Tore 120 s halten), Claudy, Aufzeichnungen.
* **2.0** (Tag `v2.0`, 19.12.2026): Wonder & Diamonds Update, siehe `docs/wonder-diamonds.md`. Sieg mit 10 Gold im Weltwunder statt Countdown, Gold klauen durch ein aufgebrochenes Tor, Burg als sicheres Lager (10 Stein), Arbeiter schürfen Gold, zwei versteckte Diamanten pro Karte (Dach des Weltwunders, Diamant-Picke, Diamant-Brechstange, Diamant-Tor), Eisen-Picke. Claudy spielt nach den neuen Regeln.
* **2.0.1** (20.12.2026): Task-Runner pls, Build nach `build/`, Veröffentlichen über den Branch `release`, Version mit PATCH. Am Spielablauf ändert sich nichts.
