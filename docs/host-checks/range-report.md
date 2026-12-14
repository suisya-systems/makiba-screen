# A range's report at its pause or end

The selected range's card in the range band (others.md, range-card.md)
shows the range's report when it paused or ended (Issue #221): makiba's
`ranges[].report` (makiba#1970). The report stands after the card's Issues
(its open tasks and groups) and before its footer (**Ask to change it** on
a range that has not ended). It is a grey heading, "Report at its end"
(終了時の報告) or "Report at its pause" (一時停止時の報告), followed by
" · " and the time as makiba gives it. Under it is the reason in the card's
text colour, when there is one. Then, for each list that has entries, a
grey sub-heading: "Landed" (取り込まれたもの), "Not landed"
(取り込まれなかったもの) and "Waits on you" (あなたを待っているもの). Each
entry reads "#<issue> · <text>", with " · PR #<pr>" when makiba knows the
pull request. Under an entry that did not land, its reason is grey; under
an entry that waits on you, what it asks is grey. Each "#<issue>" is a
control that opens the Issue's page on GitHub in the system's browser. When
the range's project has no repository recorded, the number is plain text.
A makiba without the report (before makiba#1970), or a range with none,
draws the card as before, with no heading.

For checks 1 to 4, use the stand-in (stand-in.md), with this file in place
of its `cat` line. It selects range 114 ("Title 91", ended, of loom-2) of
the English recording and gives it a report:

```
#!/bin/sh
node -e '
const d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
for (const r of d.model.ranges) r.selected = r.id === 114;
d.model.others = d.model.ranges.map((r) => r.id).filter((id) => id !== 114);
const g = d.model.ranges.find((r) => r.id === 114);
g.report = { trigger: "ended", reason: "used_up", at: "2026-12-12T00:39:03.911Z", language: "en",
  landed: [ { issue: 1957, pr: 1975, text: "A base-version test no longer fails on a slow runner." },
            { issue: 1962, pr: null, text: "The merge-state test no longer races the poller." } ],
  unlanded: [ { issue: 1598, text: "CI cache step is measured and shortened.", why: "it was not started before the range stopped" } ],
  waiting: [ { issue: 1945, text: "The door refuses an argument it does not know.", ask: "it waits for your answer" } ] };
process.stdout.write(JSON.stringify(d));
' /abs/path/makiba-screen/tests/fixtures/model-range-approve-eaa95bb-en.json
```

1. Press **Refresh** with the window wide (three columns). On range 114's
   card, under its Issues, a grey line reads "Report at its end ·
   2026-12-12T00:39:03.911Z", then "used_up". Under the grey "Landed",
   "#1957 · A base-version test no longer fails on a slow runner. · PR
   #1975" and "#1962 · The merge-state test no longer races the poller."
   Under the grey "Not landed", "#1598 · CI cache step is measured and
   shortened.", with "it was not started before the range stopped" in grey
   under it. Under the grey "Waits on you", "#1945 · The door refuses an
   argument it does not know.", with "it waits for your answer" in grey
   under it. Make the window narrower (two columns), then one column: the
   card reads the same. Switch herdr-app between a light and a dark theme:
   the headings and the lines under entries are grey in both.
2. Click "#1957": the system's browser opens
   https://github.com/example-org-2/loom-2/issues/1957 (a placeholder
   repository: the page itself may not exist). The screen stays as it was
   and shows no outcome line.
3. In the stand-in file, put `null` in place of the whole `{ trigger: ...
   }` value and press **Refresh**: the card reads as range-card.md shows
   it, with no report heading.
4. Put the report back. After `g.report = ...;` add the line
   `d.model.projects.find((p) => p.slug === "loom-2").repo = null;` and
   press **Refresh**. The lines read as in check 1, but the numbers are
   plain text: clicking them opens nothing.
5. Set **makiba program** back to the real `makiba`, built with
   makiba#1970. Select a range that paused or ended after that build: its
   card shows "Report at its pause" or "Report at its end" (一時停止時の報告
   or 終了時の報告 on a Japanese screen) with what it changed, in makiba's
   words. Clicking an Issue's number opens that Issue of the project's
   repository on GitHub. A range for which makiba sends no report has no
   heading.
