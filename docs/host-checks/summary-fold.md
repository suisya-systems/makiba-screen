# The summary of an Issue

Where makiba shows an Issue's title in your language, it also sends a
summary and the title as written on GitHub (`summary` and `original`). The
card or row of such an entry has a small button at the end of its detail
line, **概要 ▾** (**Summary ▾** in English), closed at first; where there
is no detail line it stands on a line of its own (Issue #167). A press shows
the two under that line, another hides them; it runs nothing. Until makiba
sends the word, the button reads `summary.open ▾`. An entry without
`original` looks as before.

Use the stand-in (stand-in.md) with a file made this way, from the top of
this repository in a WSL terminal:

```
node -e '
const fs = require("fs");
const read = (n) => JSON.parse(fs.readFileSync("tests/fixtures/" + n + ".json"));
const d = read("model-interface-2-rows-ja");
const m = d.model;
const put = (o) => o && Object.assign(o, { original: "The title as written on GitHub, long enough to wrap in a narrow column of the screen", summary: "概要の文です。カードや行の幅の中で折り返し、はみ出したり切れたりしないことを確かめるための長めの文章です。" });
m.summary_words = { open: "概要" };
const range = read("model-range-approve-eaa95bb-ja").model.ranges.find((g) => g.id === 118);
range.proposal.would_start.forEach(put);
m.ranges.push(range);
m.hand_merges = [{ repo: "example-org/loom", pr: 1205, title: "Title", reason: "理由", row: { title: "Title", detail: "loom", state: "needs_you", state_words: "判断待ち", age_words: null, bar: null } }];
put(m.hand_merges[0]);
put(m.answers.entries[0]);
put(m.failures.shown[0]);
m.ranges.forEach((g) => g.items.forEach(put));
m.ready.rows.forEach(put);
put(m.ready.not_ready[0]);
put(m.one_off[0]);
put(m.pull_requests[0]);
console.log(JSON.stringify(d));
' > "$HOME/summary-fold.json"
```

and a stand-in program that holds `cat <path>`, where `<path>` is what
`ls "$HOME/summary-fold.json"` prints. Do not send an approval or an answer
from this file's cards: the stand-in changes nothing, but check 6 ends with
cancel.

1. Press **Refresh** with the window wide (1440 px or more). The answer
   card, the ready rows, the range's tasks and the failure row each show a
   small **概要 ▾** right after the detail line's text, on that line, inside
   its card. No summary is shown yet.
2. Note how tall the first ready row is. Remove the line
   `m.ready.rows.forEach(put);` from the command above, run it again and
   press **Refresh**: the row, now without a button, is the same height.
   Put the line back, run the command and press **Refresh**.
3. Press the answer card's **概要 ▾**. The summary and, under it in grey,
   the title as written appear under the detail line, wrapped inside the
   card, nothing cut; the button looks selected. Press it again: they are
   gone. Nothing is sent and no line about sending appears.
4. The card that asks you to merge by hand has no detail line: its **概要 ▾**
   is on a line of its own under the title. Press it and see the two lines.
5. In the sidebar, choose the pull requests, then the one-off work: the
   first row of each has **概要 ▾** at the end of a line, and a press opens
   it. Press the issues entry's not-ready line: the first Issue of the list
   has the button too.
6. On the card of the range that waits for your approval, press its approve
   button. In the confirmation, each Issue that would start has **概要 ▾**.
   Open one: where the list has a box of its own it still scrolls, and the
   field and both buttons are still below it. Press the cancel button.
7. Narrow the window to one column (below 1024 px). Each button is still
   inside its card; a long detail line may wrap beside it. Open the answer
   card's: the text wraps inside the card.
8. In one column, click the screen's ground and press **Tab** until the
   cursor is on a **概要 ▾** of a ready row far down the list: the list
   scrolls that row into view. Press **Enter**: it opens. Press **Enter**
   again: it closes.
9. Open a ready row's summary and press **Refresh**: it is still open.
10. Switch the theme between light and dark: the button's words and border
    are readable in both.
11. Remove the line `m.summary_words = { open: "概要" };` from the command
    above, run it again and press **Refresh**: the buttons read
    `summary.open ▾`.
