// The way to restart makiba, shown beside the binary_replaced fault (Issue #48).
//
// Plain JavaScript with no herdr-app import, so it runs under node (see
// tests/restart.test.js). main.js draws the hint under the band's row.
//
// The screen runs nothing here. makiba refuses `makiba down` and `makiba up`
// from herdr-core's environment (HC_SCOPE is set), which is the only way the
// screen runs a program, so the restart is left to the person's login shell,
// as the owner decided: the hint is constant text built from no record, with
// no control. A press that restarts makiba waits for a person-keyed
// `makiba restart` in makiba (a follow-up of #48).

/** The band row kind whose remedy is a restart: "runs a copy other than the one installed". */
export const RESTART_KIND = "binary_replaced";

/** What the screen shows under that row. */
export const RESTART_HINT = "To restart, type in your login shell: makiba down, then makiba up";

/**
 * The hint for a band row (frame.js readBand), or null: only a row whose own
 * kind is binary_replaced gets it.
 * @param {{kind?: string}|null|undefined} row
 * @returns {string|null}
 */
export function restartHint(row) {
  if (row === null || typeof row !== "object") return null;
  if (!Object.prototype.hasOwnProperty.call(row, "kind")) return null;
  return row.kind === RESTART_KIND ? RESTART_HINT : null;
}
