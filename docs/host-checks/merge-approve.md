# Approving a pending merge

Approving a pending merge from the screen (Issue #103): on a merge card
(merges.md) whose entry makiba offers for approval, the model's **Approve
exactly this** is a control. Its press opens a confirmation in that card:
"Approve merge entry N", then **Pull request**, **Head** (the full commit
id), **Method**, **Gate's verdict**, the gate's reason ("Gate: …"),
**Warnings** (each warning, or "none"), the approval text to sign when the
entry asks for one, makiba's "Type N to confirm", a field for the id, then
**Cancel** and **Send approval**. Only **Send approval** runs anything:
first `makiba screen confirm` with the text typed (it changes nothing),
then, only when makiba answers with the line `makiba merge approve N` for
that entry, that command with `--yes`, once, never retried. The screen
then reads the model once, in place (no "Loading…"), and shows "Approved
merge entry N." (quiet) or "Approve failed: " with makiba's first error
line (blocked colour) in that card, or once at the head of the merge cards
(right after the answer cards) when the card is no longer drawn, and in
the foot under the secretary's line. Under a failure line's copy in the foot,
**Dismiss** puts it away (Issue #125). What `makiba merge approve` prints on
standard output (the entry's text) is never shown. While a merge check or
approval is out, no Answer or range Approve button is drawn, and while an
answer or a range approval runs, no merge Approve button is drawn.
The confirmation of an entry with makiba's plain words is in merge-card.md.

Measured before it was built (H0 item 3, on the host, outside any sandbox,
with makiba 0.1.0, `hc exec` without `--on`): `makiba merge approve 999999
--yes` answered "makiba: no pending entry 999999 in state.db", exit 5,
both in the login shell and through herdr-core's exec; the exec's
environment held HC_SCOPE only (no MAKIBA_ACTOR, no CLAUDE* name);
standard input there reads end of file at once; `ssh-keygen` and the
approval key are reachable there (an acceptance-by-construction entry
signs its approval text with them); `makiba screen confirm` there gave
`makiba merge approve 999999` for the id typed. Check 12, a real approval,
is the last measurement (herdr-app's own path to the wsl machine).

For checks 1 to 10, use the stand-in (stand-in.md) with the merges model
of merges.md (`/abs/path/merges-model.json`), and, from the top of the
repository, a copy without entry 512 (as after its approval):

```
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));d['model']['merges']=[e for e in d['model']['merges'] if e.get('id')!=512];json.dump(d,open(sys.argv[2],'w'))" /abs/path/merges-model.json /abs/path/merges-approved.json
```

Then make the stand-in an executable file `/abs/path/stand-in-merge`,
with `/abs/path/to/makiba` the real makiba program (it answers `screen
confirm`, which reads no file and changes nothing), holding

```
#!/bin/sh
case "$1 $2" in
  "screen confirm") exec /abs/path/to/makiba "$@" ;;
  "merge approve") echo "Merge pull request example-org/loom-3#1217"; echo '{}'; touch /abs/path/merge-approved; exit 0 ;;
  *) if [ -e /abs/path/merge-approved ]; then cat /abs/path/merges-approved.json; else cat /abs/path/merges-model.json; fi ;;
esac
```

(remove `/abs/path/merge-approved` before each check, to start with entry
512 pending). For check 5, one `/abs/path/stand-in-merge-kept` with the
`"merge approve")` line replaced by (512 stays in the model)

```
  "merge approve") echo "Merge pull request example-org/loom-3#1217"; echo '{}'; exit 0 ;;
```

for check 7, one `/abs/path/stand-in-merge-refused`
with the `"merge approve")` line replaced by

```
  "merge approve") echo "Merge pull request example-org/loom-3#1217"; echo "makiba: conflict: pending merge entry $3 is approved, not open" >&2; exit 5 ;;
```

for check 8, one `/abs/path/stand-in-merge-slow` with it replaced by

```
  "merge approve") sleep 70; exit 0 ;;
```

for check 9, one `/abs/path/stand-in-merge-slow-check` with the `"screen
confirm")` line replaced by

```
  "screen confirm") sleep 10; exec /abs/path/to/makiba "$@" ;;
```

and for check 10, a model that also holds an answer card (entry 307) and
a proposed range (118), made from the top of the repository:

```
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));d['model']['merges']=json.load(open(sys.argv[2]))['model']['merges'];d['model']['answers']['entries']=json.load(open(sys.argv[3]))['model']['answers']['entries'];json.dump(d,open(sys.argv[4],'w'))" tests/fixtures/model-range-approve-eaa95bb-en.json tests/fixtures/model-merges-c51dc2f-en.json tests/fixtures/model-interface-2-answers-ranges.json /abs/path/three-acts.json
```

with one `/abs/path/stand-in-three` holding

```
#!/bin/sh
case "$1 $2" in
  "screen confirm") exec /abs/path/to/makiba "$@" ;;
  "screen model") cat /abs/path/three-acts.json ;;
  *) sleep 30; exit 0 ;;
esac
```

Type the stand-in's absolute path into **makiba program**, leave
**prefix** empty and pick the **wsl** machine. Checks 11 and 12 use the
real `makiba` program. The foot is the card with the secretary's line: in
one column above the answer cards, in columns at the bottom of the centre
column.

1. With `stand-in-merge`, press Refresh, with the window narrow (one
   column), then wide (three columns), in a light and a dark theme: the
   cards of 512 ("example-org/loom-3#1217") and 513
   ("example-org/loom-2#1219") each have an **Approve exactly this**
   button at their foot, at the right; the cards of 514 and 515 have none.
   It reads the same in both themes.
2. Click **Approve exactly this** on 512. The button goes; under a thin
   line in the card, in order: "Approve merge entry 512", "Pull request
   example-org/loom-3#1217", "Head" and forty zeros, "Method squash",
   "Gate's verdict warn", "Gate: Text 21", "Warnings" with "Text 22" and
   "Text 23" one under the other, "Type 512 to confirm", an empty field
   with the text cursor in it, then **Cancel** and **Send approval**. 513
   keeps its button. Nothing has run: the foot shows no "Approved" or
   "Approve failed" line. Click **Approve exactly this** on 513 instead:
   512's confirmation closes and 513's opens, with "Warnings none" and the
   line "Approval to sign: Text 25".
3. Click **Cancel**. The confirmation goes away and **Approve exactly
   this** is back on that card. Nothing ran.
4. Click **Approve exactly this** on 512, type `51` and click **Send
   approval**. For a moment "Checking entry 512…" stands in its place;
   then the confirmation is back with the field still holding `51` and
   the text cursor in it, and a line in the blocked colour reads "The id
   typed is not 512: nothing was run." Nothing was approved.
5. Correct the field to `512` and click **Send approval**. For a moment
   the card reads "Checking entry 512…", then "Approving entry 512…",
   with no Approve, Answer or Send button anywhere; then the screen reads
   the model once, in place. With `stand-in-merge-kept` (512 stays in the
   model), the card of 512 then holds, under its lines, the line
   "Approved merge entry 512." in the quiet colour, and the foot, under
   the secretary's line, reads the same. Pressing **Refresh** keeps both
   lines and runs nothing else.
6. With `stand-in-merge` as written (the approval removes 512): after the
   read, 512's card is gone, and "Approved merge entry 512." stands once
   right after the answer card, before 513's card, and in the foot.
   "Merge pull request …" (what makiba printed on standard output) is
   not shown.
7. With `stand-in-merge-refused`: Approve exactly this on 512, `512`, Send
   approval. After the read, 512 still has its button, and under it a line
   in the blocked colour reads "Approve failed: makiba: conflict: pending
   merge entry 512 is approved, not open"; the foot reads the same. Nothing
   runs again by itself (wait half a minute: the 15 s re-read reads the
   model, and nothing else).
8. With `stand-in-merge-slow`: Approve exactly this on 512, `512`, Send
   approval. "Approving entry 512…" stays, and no Approve button on 513,
   no Answer button and no range Approve button is drawn. After about
   60 s, in 512's card and in the foot, a line reads "Approve failed: the
   run did not complete: …" in the blocked colour; it is not run a second
   time.
9. With `stand-in-merge-slow-check`: Approve exactly this on 512, `512`,
   Send approval, and while "Checking entry 512…" stands, type a space at
   the end of **prefix** and delete it. The screen reads "Settings
   changed: press Refresh to read makiba with them."; wait 15 s and press
   Refresh: 512 still has **Approve exactly this**, nothing was approved
   and no "Approved" or "Approve failed" line is shown.
10. One at a time, with `stand-in-three`, in three columns: click **Answer
    yes** on the answer card, then **Approve exactly this** on 512's card:
    the answer's confirmation closes and the merge's opens. Click range
    118's **Approve exactly this**: the merge's closes and the range's
    opens; click 512's again: the range's closes. Then type `512` and
    **Send approval**: while "Approving entry 512…" stands (30 s), no
    **Answer yes**, no range **Approve exactly this** and no 513 button is
    drawn. After it ends, open the answer's confirmation and **Send yes**:
    while the answer's run is out (30 s), no merge **Approve exactly this**
    is drawn.
11. H0 item 3 again, when makiba or herdr-app is upgraded, on the host,
    outside any sandbox, with an id no pending entry has for 999999:

    ```
    makiba --version; makiba merge approve 999999 --yes; echo "exit=$?"
    hc exec makiba merge approve 999999 --yes; echo "exit=$?"
    hc exec env | grep -E '^(HC_|CLAUDE|MAKIBA_)' | cut -d= -f1 | sort
    hc exec sh -c 'read x; echo "read_exit=$? x=[$x]"'
    hc exec sh -c 'command -v ssh-keygen; k="${MAKIBA_APPROVAL_KEY:-$HOME/.config/makiba/approval.key}"; test -r "$k" && echo "approval key readable" || echo "approval key NOT readable"'
    hc exec makiba screen confirm --control '{"key":"range.approve","confirm":{"act":"merge_approve","id":"999999"}}' --typed 999999
    ```

    Each answers as recorded above: the same refusal and exit 5 in the
    login shell and through the exec, HC_SCOPE as the only name listed,
    `read_exit=1 x=[]`, a path to ssh-keygen and "approval key readable",
    and `{"interface":2,"line":"makiba merge approve 999999"}`.
12. With the real `makiba` program on the **wsl** machine, while a pull
    request waits for your merge approval (a merge entry the secretary
    arranged; `makiba pending` lists it): press **Refresh**. Its card has
    **Approve exactly this**. Click it and read the confirmation: the pull
    request, the full head, the method, the gate's verdict and reason,
    every warning, and, for an acceptance-by-construction entry, the
    approval text to sign; compare them with `makiba merge approve <id>`'s
    print in your login shell (answer `n` there). Type the entry's number,
    click **Send approval**: "Checking entry N…", then "Approving entry
    N…", then, within a few seconds, the card is gone and "Approved merge
    entry N." stands right after the answer cards and in the foot.
    `makiba status` no longer lists the entry. If it reads "Approve
    failed: " with a refusal naming HC_SCOPE, "no valid key" or "stale",
    nothing was approved: approve it in your login shell (`makiba merge
    approve N`) instead and report the line.
13. When the outcome line ends (Issue #121). After check 6 (512 gone after
    the read the approval owes), press **Refresh** once more: "Approved
    merge entry 512." is gone from the head of the merge cards and from
    the foot, and nothing ran. Repeat check 6 and press nothing: within
    half a minute (the 15 s re-read) both lines are gone by themselves.
    After check 5 (`stand-in-merge-kept`, 512 still listed), the lines stay
    through a Refresh and a re-read. After check 7, "Approve failed: …"
    stays through a Refresh and a re-read; a press of **Approve exactly
    this** removes it.
14. The line a typed id runs (Issue #136). With the `stand-in-merges` of
    merges.md (it only prints the model), press **Refresh**, then click
    **Approve exactly this** on 512's card. Under the empty field there is
    no line starting with "makiba". Type `5`, `1`: still none. Type `2`
    (the field holds `512`): at once, right under the field and above
    **Cancel**, the five words `makiba`, `merge`, `approve`, `512` and
    `--yes` are drawn in monospace, with a clear gap of about two characters
    between each pair: `512` and `--yes` above all must not touch.
    Type `0` (`5120`): they go. Press Backspace: they are back, gaps
    included. Click **Cancel**: the confirmation and the line are gone. Click **Approve
    exactly this** on 512 again: the field is empty and there is no line.
    The text cursor stays in the field while typing, and no "Checking",
    "Approving", "Approved" or "Approve failed" line appeared: nothing ran.
    Look at it with the window narrow (one column) and wide (three
    columns), in a light and a dark theme, at the usual zoom.
15. The id field looks like a field (Issue #100). Click a merge card's
    **Approve exactly this**: under the line that says what to type is a
    box across the confirmation with rounded corners and a bold border in
    the text's colour, since the keyboard is in it. Press **Tab**: the
    border is thin and grey. Click anywhere in the box: it is bold again.
    Click **Cancel**. Look in a dark and in a light theme.
16. Putting a failure line away (Issue #125). With
    `stand-in-merge-refused` (remove `/abs/path/merge-approved` first), in
    one column and then in three columns, in a light and a dark theme:
    Approve exactly this on 512, `512`, Send approval. In the foot, right
    under "Approve failed: makiba: conflict: pending merge entry 512 is
    approved, not open", an outlined **Dismiss** button stands at the right;
    the card's copy of the line has no button. Click **Dismiss**: both lines
    and the button are gone, 512 keeps **Approve exactly this**, and nothing
    is checked, approved or reloaded.
