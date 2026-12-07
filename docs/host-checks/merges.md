# Pending merges

The pending merges (Issue #97): each open merge entry that makiba lists in
`merges` (makiba#1414) is drawn as a card after the answer cards: the
model's row (the pull request as its title, the "Needs you" tag and the
age), the method (and OWNER/NAME#N where the row does not say it), the
gate's reason ("Gate: …"), each warning in the blocked colour, and
"Approve exactly this": a control on a card whose entry the screen can
approve (Issue #103; what its press does is checked in merge-approve.md),
else a quiet label that presses nothing. Drawing the cards runs nothing.
An entry with makiba's plain words is drawn as merge-card.md says.

For checks 1 to 5, use the stand-in (stand-in.md) with a recording that
holds merges. No recording of makiba with merges exists yet, so make one
from the hand-built fixture, from the top of the repository:

```
python3 -c "import json,sys;d=json.load(open(sys.argv[1]));d['model']['merges']=json.load(open(sys.argv[2]))['model']['merges'];json.dump(d,open(sys.argv[3],'w'))" tests/fixtures/model-interface-2-rows-en.json tests/fixtures/model-merges-c51dc2f-en.json /abs/path/merges-model.json
```

and make the stand-in an executable file `/abs/path/stand-in-merges`
holding

```
#!/bin/sh
cat /abs/path/merges-model.json
```

Type its absolute path into **makiba program**, leave **prefix** empty,
and press **Refresh**. It lists four merge entries: 512 (example-org/loom-3,
two warnings), 513 (example-org/loom-2, no warning), 514 (no row, an
approve control makiba would not send) and 515 (fields that cannot be
read). Check 6 uses the real `makiba` program.

1. With the window narrow (one column): under the answer card "Approve the
   design?", four more cards follow, before the ranges. The first has the
   "Needs you" tag and "3 min" on its first line; under it the title
   "example-org/loom-3#1217", the small line "loom-3 · t3", "squash",
   "Gate: Text 21" in the quiet colour, and "Text 22" and "Text 23" in the
   blocked (red) colour; and at its foot, at the right, an "Approve exactly
   this" control. The second, "example-org/loom-2#1219", reads
   "merge" and "Gate: Text 24", with no red line, and its own "Approve
   exactly this" control. The third has the bold
   heading "example-org/loom-3#1220" with the ◆ mark, the line
   "example-org/loom-3#1220 · rebase", the red line "not readable:
   merges[2].approve" and no label. The fourth has the bold heading "#515"
   with the ◆ mark, then, in this order: "not readable:
   merges[3].row.title" (red), "Gate: Text 26" (quiet), "Text 27" (red, a
   warning), and the red lines "not readable: merges[3].pr", "not
   readable: merges[3].warnings[1]" and "not in the model:
   merges[3].approve"; no label.
2. Press **Tab** until the bold border has gone round all the controls: it
   stops once on "Approve exactly this" of the first card and once on that
   of the second, never on the third or fourth card. Click "Approve exactly
   this" on the first card: a confirmation opens in that card (checked in
   merge-approve.md, check 2), and nothing runs: the foot (the card with
   the secretary's line) shows no new line. Press its **Cancel**.
3. Switch herdr-app between a light and a dark theme: the cards read the
   same in both and the warnings stay red.
4. Widen the window to three columns: the four cards are in the centre
   column, right under the answer card, in the same order, with the same
   lines.
5. In three columns, choose "loom-3" in the left column's project dropdown:
   the cards of 512, 514 and 515 stay (515 names no project, so it is kept
   under every filter); the card "example-org/loom-2#1219" is gone. Press
   "loom-2": 513 and 515 stay. Press "All repositories": all four are back.
6. With the real `makiba` program (a makiba at or after makiba#1414, after
   the base was rebuilt and restarted), while a pull request of yours waits
   for your merge approval (`makiba pending` lists a merge entry): press
   **Refresh**. A card for it stands after the answer cards, titled
   OWNER/NAME#N of that pull request, with its method, the gate's reason
   and each warning `makiba merge approve <id>` would print, and "Approve
   exactly this". Approve it in your login shell with
   `makiba merge approve <id>` (or from the screen: merge-approve.md, check
   12), then press **Refresh**: the card is gone.
   With no merge entry waiting, no merge card is drawn.
