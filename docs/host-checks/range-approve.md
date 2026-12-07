# Approving a proposed range

Approving a proposed range from the screen (Issue #96): on a range that
makiba offers for approval (a proposed range with a complete read), the
screen draws the model's **Approve exactly this** in the range's own card
among the answer cards, above the ranges (Issue #131, range-waiting.md).
Its press opens a confirmation in that card: "Approve range N", the read
("Read R · <time>"), "Merge approval mode: …", "Would start:" with each
Issue that would start, "Not now: K", "Replaces range M" when the proposal
replaces one, a sentence saying the approval also ends the project's other
active or paused ranges and its older proposals, makiba's "Type N to show
its line.", a field for the id, the line it stands for while the field
holds exactly that id (Issue #140), then **Cancel** and **Send approval**.
Only **Send approval** runs anything: first `makiba screen confirm` with
the text typed (it changes nothing), then, only when makiba answers with
the line `makiba range approve N --read R --mode M` for what was shown,
that command with `--yes`, once, never retried. The screen then reads the
model once. "Approved range N." (quiet) then stands under that range's
row, or once at the top of the ranges part when the range is no longer
drawn; "Approval failed: " with makiba's first error line (blocked colour)
stands in the card while the range still waits. Each stands in the foot
under the secretary's line too.

Measured before it was built (H0 item 2, on the host, outside any sandbox,
with makiba 0.1.0): through herdr-core's exec, `makiba range approve 999999
--read 1 --mode human --yes` answered "makiba: no range 999999 in
state.db", exit 5, as in the login shell; standard input there reads end
of file at once (`--yes` asks nothing); `makiba screen confirm` there gave
the line for the id typed. Check 11, a real approval, is the last
measurement.

For checks 1 to 10, use the stand-in (stand-in.md) with
`tests/fixtures/model-range-approve-eaa95bb-en.json`, whose range 118 is
proposed (read 100629, merge approval mode acceptance, replacing range
117) and stands among the other ranges. First make, from the top of the
repository, a copy in which range 118 has been approved:

```
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));g=[r for r in d['model']['ranges'] if r['id']==118][0];g.update(status='active',approve=None,proposal=None);json.dump(d,open(sys.argv[2],'w'))" tests/fixtures/model-range-approve-eaa95bb-en.json /abs/path/range-approved.json
```

Then make the stand-in an executable file `/abs/path/stand-in-range`,
with `/abs/path/to/makiba` the real makiba program (it answers `screen
confirm`, which reads no file and changes nothing), holding

```
#!/bin/sh
case "$1 $2" in
  "screen confirm") exec /abs/path/to/makiba "$@" ;;
  "range approve") echo "Range $3 of loom (proposed)"; echo '{}'; touch /abs/path/approved; exit 0 ;;
  *) if [ -e /abs/path/approved ]; then cat /abs/path/range-approved.json; else cat /abs/path/makiba-screen/tests/fixtures/model-range-approve-eaa95bb-en.json; fi ;;
esac
```

(remove `/abs/path/approved` before each check, to start with range 118
proposed). For check 8, a second one `/abs/path/stand-in-range-stale`
with the `"range approve")` line replaced by

```
  "range approve") echo "Range $3 of loom (proposed)"; echo "makiba: stale: range $3 was read again (read 100630) since the read shown (100629)" >&2; exit 5 ;;
```

for check 9, a third one `/abs/path/stand-in-range-slow` with it replaced
by

```
  "range approve") sleep 70; exit 0 ;;
```

and for check 10, a fourth one `/abs/path/stand-in-range-slow-check` with
the `"screen confirm")` line replaced by

```
  "screen confirm") sleep 10; exec /abs/path/to/makiba "$@" ;;
```

Type the stand-in's absolute path into **makiba program**, leave
**prefix** empty and pick the **wsl** machine. Check 11 uses the real
`makiba` program. The foot is the card with the secretary's line: in one
column above the answer cards, in columns at the bottom of the centre
column.

1. With `stand-in-range`, press Refresh, with the window narrow (one
   column). The card of range 118, above the ranges, has a button that
   reads **Approve exactly this**; no row of the ranges part has it. Switch herdr-app between a light and a
   dark theme: it reads the same in both.
2. Widen the window to three columns: the same button stands in range 118's
   card, on top of the centre column. Press range 118's line in the ranges
   part to select it: the button stays in the card, and the selected
   range's row has only **Ask to change it**.
3. Click **Approve exactly this**. The button goes; under a thin line
   in the card, in order: "Approve range 118", "Read 100629 · " and
   the read's time, "Merge approval mode: acceptance", "Would start:" and one line
   per Issue (ref · title, and its detail when it has one), "Not now: "
   and a count, "Replaces range 117", the sentence "Approving also ends the project's other
   active or paused ranges and its older proposals.", "Type 118 to show its
   line.", an empty field with the text cursor in it, then **Cancel** and
   **Send approval**. Nothing has run: the foot shows no "Approved" or
   "Approval failed" line.
4. Click **Cancel**. The confirmation goes away and **Approve exactly
   this** is back. Nothing ran.
5. Press **Tab** until the bold border is on **Approve exactly this**,
   press **Enter**: the confirmation opens with the text cursor in the id
   field. Press **Enter** again: nothing happens (the confirmation stays,
   nothing runs). Type `118`, press **Tab** (the bold border is on
   **Cancel**), **Tab** again (on **Send approval**), **Enter**: it runs
   as in check 7. Remove `/abs/path/approved` afterwards.
6. Click **Approve exactly this**, type `1` and click **Send approval**.
   For a moment "Checking range 118…" stands in its place; then the
   confirmation is back with the field still holding `1` and the text
   cursor in it, and a line in the blocked colour reads "The id typed is
   not 118: nothing was run." Nothing was approved (no "Approved" line in
   the foot).
7. In one column, then again in three columns (removing
   `/abs/path/approved` between them), in a light and a dark theme:
   Approve exactly this, type `118`, Send approval. For a moment the card
   reads "Checking range 118…", then "Approving range 118…", with no
   Approve, Answer or Send button anywhere; then the screen reads the
   model once, in place (no "Loading…": Issue #104, reread.md). The card is gone, range
   118's row in the ranges part has no Approve button, and right under it a line reads
   "Approved range 118." in the quiet colour; the foot, under the
   secretary's line, reads the same. Pressing **Refresh** keeps both lines
   and runs nothing else.
8. With `stand-in-range-stale`: Approve exactly this, `118`, Send
   approval. After the read, the card of range 118 still has its **Approve exactly
   this** button, and in the card a line in the blocked colour reads
   "Approval failed: makiba: stale: range 118 was read again (read 100630)
   since the read shown (100629)"; the foot reads the same. "Range 118 of
   loom" (what makiba printed on standard output) is not shown. Nothing
   runs again by itself (wait a minute).
9. With `stand-in-range-slow`: Approve exactly this, `118`, Send approval.
   "Approving range 118…" stays and no Approve or Answer button is drawn;
   pressing Refresh meanwhile reads the model and still shows "Approving
   range 118…". After about 60 s, in range 118's card and in the foot, a line
   reads "Approval failed: the run did not complete: …" in the blocked
   colour; it is not run a second time.
10. With `stand-in-range-slow-check`: Approve exactly this, `118`, Send
    approval, and while "Checking range 118…" stands, type a space at the
    end of **prefix** and delete it. The screen reads "Settings changed:
    press Refresh to read makiba with them."; wait 15 s and press Refresh:
    range 118's card still has **Approve exactly this**, nothing was approved and
    no "Approved" or "Approval failed" line is shown.
11. With the real `makiba` program on the **wsl** machine, on a proposed
    range you mean to approve (one the secretary proposed for you, with
    **Approve exactly this**): click it, read the confirmation (the read,
    the mode, the Issues that would start), type the range's number and
    Send approval. Within a few seconds its card is gone, the range reads in
    progress and, under its row, a line reads "Approved range N."; the foot reads the same.
    If it reads "Approval failed: " with a refusal naming HC_SCOPE or "no
    valid key", nothing was approved: approve it in your login shell
    (`makiba range approve N`) instead and report the line.
12. The id field looks like a field (Issue #100). Click a proposed range's
    **Approve exactly this**: under the line that says what to type is a
    box across the confirmation with rounded corners and a bold border in
    the text's colour, since the keyboard is in it. Press **Tab**: the
    border is thin and grey. Click anywhere in the box: it is bold again.
    Click **Cancel**. Look in a dark and in a light theme.
13. The line a typed id runs (Issue #140). Use a stand-in that only prints
    `tests/fixtures/model-range-approve-eaa95bb-en.json` (stand-in.md), and
    never press **Send approval**. With the window wide (three columns),
    press **Refresh**, then click **Approve exactly this** on range 118's
    card. Under the empty field there is no line starting with "makiba".
    Type `1`, `1`: still none. Type `8` (the field holds `118`): at once,
    right under the field and above **Cancel**, the nine words `makiba`,
    `range`, `approve`, `118`, `--read`, `100629`, `--mode`, `acceptance`
    and `--yes` are drawn in monospace, with a clear gap of about two
    characters between each pair. Type `0` (`1180`): they go. Press
    Backspace: they are back. The text cursor stays in the field while
    typing. Click **Cancel**: the confirmation and the line are gone. Click
    **Approve exactly this** again: the field is empty and there is no
    line. Type `118` again and make the window narrow (one column): the
    line wraps between words, never inside one, its rows close together,
    and **Cancel** stands under the last row, covering none of it. Click
    **Cancel**. No "Checking", "Approving", "Approved" or "Approval failed"
    line appeared: nothing ran. Look in a dark and in a light theme.
