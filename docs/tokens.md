# Interessante Stellen (Tokens)

Jedes Token ist eine Stelle in einer Demo-Partie. Ansehen mit
`npm run view -- --state "<Token>"`, im Browser mit `index.html?<Token>`.
`scripts/checks.ts` prüft bei `npm test`, dass `chk` noch stimmt. Ändert sich das
Spielverhalten, zeigt der Test, welche Zeile veraltet ist (neuen Wert holt man mit
`npm run simulate -- --state "<Token>"`). Tokens mit `game=1.0` stammen aus Version 1.0 (Weltwunder mit Countdown) und lassen sich nur mit jenem Stand nachspielen (`docs/versioning.md`).

## Weltwunder: Materialschlacht

Spielfeld 96: Rot sucht Eisen und hat Pech (findet oft nur Stein, lange Wege).

- Mitte: Weltwunder von Spieler 2 mit einem kaputten Tor, Countdown steht bei 80 s:
  `v=1&type=demo&game=1.0&map=96&ai=762222&step=60000&chk=1964dc6a`
- Später: immer noch kaputt, der Countdown steht weiter bei 80 s:
  `v=1&type=demo&game=1.0&map=96&ai=762222&step=75000&chk=75fba6e6`
- Ende: Spieler 2 gewinnt nach 28 min:
  `v=1&type=demo&game=1.0&map=96&ai=762222&step=83874&chk=5136c5f5`

## Offene Fälle (Partie ohne Sieger nach 30 min)

- Spielfeld 73: Kein Eisen erreichbar, das kaputte Tor lässt sich nicht reparieren
  (Spieler 1 irrt mit der Picke umher):
  `v=1&type=demo&game=1.0&map=73&ai=580085&step=90000&chk=fa84bf8e`
- Spielfeld 59: Beide räumen minutenlang Platz und bauen nie ein Weltwunder:
  `v=1&type=demo&game=1.0&map=59&ai=469219&step=90000&chk=e664ea00`
