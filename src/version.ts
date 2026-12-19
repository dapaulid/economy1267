/**
 * Version des Spiels, z.B. "1.0". Sie steht in Tokens (`game=`) und Aufzeichnungen (`game`), damit man
 * weiss, mit welchem Stand eine Partie entstanden ist: Ändert sich das Spielverhalten, passen alte Tokens
 * und Aufzeichnungen nicht mehr, lassen sich aber mit diesem Stand nachspielen (`git worktree add ../alt v1.0`).
 *
 * Bei einem neuen Stand hier und in package.json erhöhen und den Commit mit `v<Version>` taggen.
 * `scripts/checks.ts` prüft, dass package.json dazu passt.
 */
export const GAME_VERSION = "1.0";

/**
 * Hinweis für eine abweichende Prüfsumme: Stammt das Token oder die Aufzeichnung aus einer anderen
 * Version, erklärt das die Abweichung, und man sieht, mit welchem Stand es sich nachspielen lässt.
 */
export function versionHint(game: string | undefined): string {
  if (!game) return "";
  if (game === GAME_VERSION) return ` Entstanden mit dieser Version (${GAME_VERSION}).`;
  return ` Entstanden mit Version ${game}, das ist Version ${GAME_VERSION}: Mit dem Stand v${game} lässt es sich nachspielen.`;
}
