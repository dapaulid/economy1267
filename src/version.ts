/**
 * Version des Spiels, MAJOR.MINOR.PATCH (z.B. "2.0.1"). Steht im Menü und in der Debug-Ansicht, und
 * `pls release` taggt sie (`v2.0.1`). Wann welche Stelle hochgezählt wird: docs/versioning.md.
 *
 * Bei einem neuen Stand hier, in package.json und als oberste Überschrift in CHANGELOG.md setzen.
 * `scripts/checks.ts` prüft, dass die drei zusammenpassen.
 */
export const APP_VERSION = "2.0.1";

/**
 * Version des Spielverhaltens: MAJOR.MINOR von APP_VERSION. Nur sie steht in Tokens und Aufzeichnungen,
 * denn PATCH ändert nichts am Spielablauf (Anzeige, Debug-Ansicht, Werkzeuge), alte Tokens bleiben gültig.
 */
export const GAME_VERSION = APP_VERSION.split(".").slice(0, 2).join(".");

/**
 * Hinweis für eine abweichende Prüfsumme: Stammt das Token oder die Aufzeichnung aus einer anderen
 * Version, erklärt das die Abweichung, und man sieht, mit welchem Stand es sich nachspielen lässt.
 */
export function versionHint(game: string | undefined): string {
  if (!game) return "";
  if (game === GAME_VERSION) return ` Entstanden mit dieser Version (${GAME_VERSION}).`;
  return ` Entstanden mit Version ${game}, das ist Version ${GAME_VERSION}: Mit dem Stand v${game} lässt es sich nachspielen.`;
}
