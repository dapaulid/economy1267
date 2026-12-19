# Versionen

Die Version des Spiels hat die Form **MAJOR.MINOR** (z.B. `2.0`). Sie steht in `src/version.ts` (`GAME_VERSION`) und in `package.json` (dort mit `.0` am Ende, `npm test` prüft, dass beide passen). Das Spiel zeigt sie im Menü und in der Debug-Ansicht, Tokens (`game=2.0`) und Aufzeichnungen (`"game": "2.0"`) tragen sie mit.

Wozu: Ändert sich das Spielverhalten, passen alte Tokens und Aufzeichnungen nicht mehr. Mit der Version weiss man, mit welchem Stand sie entstanden sind, und kann sie mit diesem Stand nachspielen.

## Wann was hochzählen

| Was ändert sich? | Version | Beispiel |
|---|---|---|
| **Spielregeln**, was ein Spieler merkt: Siegbedingung, neue Gebäude oder Gegenstände | **MAJOR**: 2.0 → 3.0 | Wonder & Diamonds Update (2.0) |
| **Verhalten, aber nicht die Regeln:** KI, Claudy, Balancing-Zahlen wie Kosten, Fehler im Spielablauf | **MINOR**: 2.0 → 2.1 | Claudy wird schlauer, die Burg kostet mehr Stein |
| **Nichts am Spielablauf:** Anzeige, Debug-Ansicht, Doku, Umbau ohne Verhaltensänderung | keine | Player-Knöpfe, README |

Faustregel: **Braucht der Regressionstest einen neuen Sollstand (`test/golden.json`), ist mindestens MINOR fällig.** Genau dann werden alte Tokens und Aufzeichnungen ungültig.

## Wann hochzählen und taggen

* **Beim Veröffentlichen**, nicht bei jedem Commit. Vor dem Push auf `main` (GitHub Pages) prüfen, ob sich der Sollstand seit dem letzten Tag geändert hat (`git diff v<letzte Version> -- test/golden.json`). Wenn ja, Version erhöhen, committen und taggen.
* Ein grösseres Update trägt während der Arbeit schon seine Zielversion (z.B. 2.0 während des Wonder & Diamonds Update). Getaggt wird erst beim Veröffentlichen.
* Dani taggt und pusht:

  ```bash
  git tag -a v2.0 -m "Wonder & Diamonds update"
  git push origin v2.0
  ```

## Einen alten Stand ansehen oder vergleichen

```bash
git worktree add ../economy-v1.0 v1.0     # alter Stand in einem eigenen Ordner
cd ../economy-v1.0 && npm install
npm run simulate -- --stats 100           # z.B. alt gegen neu vergleichen
npm run simulate -- --replay ../economy1267/recordings/dani_vs_claudy_1.json
git worktree remove ../economy-v1.0       # danach wieder weg
```

Tokens einer älteren Version in der Dokumentation tragen `game=<Version>`. `scripts/checks.ts` prüft dann nur, dass sie lesbar sind, nicht ihre Prüfsumme.

## Bisherige Versionen

* **1.0** (Tag `v1.0`, 19.12.2026): Browser-Port mit Weltwunder-Countdown (beide Tore 120 s halten), Claudy, Aufzeichnungen.
* **2.0** (Tag `v2.0`, 19.12.2026): Wonder & Diamonds Update, siehe `docs/wonder-diamonds.md`. Sieg mit 10 Gold im Weltwunder statt Countdown, Gold klauen durch ein aufgebrochenes Tor, Burg als sicheres Lager (10 Stein), Arbeiter schürfen Gold, zwei versteckte Diamanten pro Karte (Dach des Weltwunders, Diamant-Picke, Diamant-Brechstange, Diamant-Tor), Eisen-Picke. Claudy spielt nach den neuen Regeln.
