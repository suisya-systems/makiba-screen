# What a waiting range will change

The card of a range that waits for the person's approval (range-waiting.md)
says what approving it will change (Issue #218): makiba's statement
(`ranges[].statement`, makiba#1970). The statement stands under the card's
"#N · project · ..." line and above **Turn it down** and **Approve exactly
this**. It is a grey heading "What it will change" (変わること), then one line
per Issue, "#<issue> · <text>", with makiba's text as given. A line made
only from the Issue's title is grey and ends in "· from its title"
(タイトルより). Each "#<issue>" is a control that opens the Issue's page on
GitHub in the system's browser. When the range's project has no repository
recorded, the number is plain text. A makiba without the statement (before
makiba#1970) draws the card as before, with no heading.

For checks 1 to 4, use the stand-in (stand-in.md), with this file in place
of its `cat` line. It adds a statement to range 118 ("Title 103", of
loom-2) of the English recording:

```
#!/bin/sh
node -e '
const d = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"));
const g = d.model.ranges.find((r) => r.id === 118);
g.statement = { language: "en", lines: [
  { issue: 1422, text: "Adds a pause button to the list of work", from: "words" },
  { issue: 1423, text: "Title 104", from: "title" } ] };
process.stdout.write(JSON.stringify(d));
' /abs/path/makiba-screen/tests/fixtures/model-range-approve-eaa95bb-en.json
```

Do not press **Send approval** or **Turn down now** here.

1. Press **Refresh** with the window wide (three columns). In range 118's
   card, under "#118 · loom-2 · Would start: 1", a grey line reads "What
   it will change". Under it, "#1422 · Adds a pause button to the list of
   work" is in the card's normal colour, and "#1423 · Title 104 · from its
   title" is grey. **Turn it down** and **Approve exactly this** stand
   below these lines. Narrow the window to one column: the card reads the
   same. Switch herdr-app between a light and a dark theme: the heading and
   the title line are grey in both, and the other line is in the card's
   text colour.
2. Click "#1422": the system's browser opens
   https://github.com/example-org-2/loom-2/issues/1422 (a placeholder
   repository: the page itself may not exist). The screen stays as it was
   and shows no outcome line. Press Tab from the card's top: the keyboard
   stops on "#1422" and on "#1423" before **Turn it down**, and Enter on
   "#1422" opens the same page.
3. In the stand-in file, put `null` in place of the whole `{ language: ...
   ] }` value (from `{ language` to `] }`) and press **Refresh**: the card
   reads as range-waiting.md shows it, with no "What it will change"
   heading.
4. Put the statement back. After `g.statement = ...;` add the line
   `d.model.projects.find((p) => p.slug === "loom-2").repo = null;` and
   press **Refresh**. The two lines read as in check 1, but "#1422" and
   "#1423" are plain text: clicking them opens nothing, and Tab skips them.
5. Set **makiba program** back to the real `makiba`, built with
   makiba#1970. When a range is next proposed for you, its card shows
   "What it will change" (変わること on a Japanese screen) and one line per
   Issue of the range, in makiba's words. Clicking an Issue's number opens
   that Issue of the project's repository on GitHub. A proposed range for
   which makiba sends no statement has no heading.
