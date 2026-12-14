// The name of the screen's own tab (Issue #217). herdr-app calls a tab nobody
// named after what is in it, so once the conversation panel shows the
// secretary's terminal there, the screen's tab read as that terminal. A tab
// of the screen's own is therefore named: tab.new's name from the palette
// (mod.json), else tab.rename (main.js).

export const TAB_NAME = "makiba screen";
const SCREEN_MOD = "makiba-screen";

// The ids of the tabs to name, from herdr-app's panes() and spaces(): nobody
// named them (`named` is false) and they hold nothing but the screen. A tab
// someone named, or one where the screen is split beside other work, is the
// person's.
export function tabsToName(panes, spaces) {
  if (!Array.isArray(panes) || !Array.isArray(spaces)) return [];
  return spaces
    .flatMap((s) => (Array.isArray(s?.tabs) ? s.tabs : []))
    .filter((tab) => {
      if (tab?.named !== false || typeof tab.id !== "string") return false;
      const held = panes.filter((p) => p?.tab === tab.id);
      return held.length > 0 && held.every((p) => p.mod === SCREEN_MOD);
    })
    .map((tab) => tab.id);
}
