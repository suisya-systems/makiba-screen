# Pending merges

The pending merges (Issue #97): each open merge entry that makiba lists in
`merges` (makiba#1414) is drawn as a card after the answer cards: the
model's row (the pull request as its title, the "Needs you" tag and the
age), the method (and OWNER/NAME#N where the row does not say it), the
gate's reason ("Gate: …"), each warning in the blocked colour, and
"Approve exactly this" as a quiet label. The label presses nothing and the
cards run nothing: approve a merge in your login shell
(`makiba merge approve <id>`) as before; approving from the screen is
Issue #103.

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
   title "example-org/loom-3#1217" over the small line "loom-3 · t3", the
   "Needs you" tag and "3 min" at the right with a quiet "Approve exactly
   this" label; under it "squash",
   "Gate: Text 21" in the quiet colour, and "Text 22" and "Text 23" in the
   blocked (red) colour. The second, "example-org/loom-2#1219", reads
   "merge" and "Gate: Text 24", with no red line. The third has the bold
   heading "example-org/loom-3#1220" with the ◆ mark, the line
   "example-org/loom-3#1220 · rebase", the red line "not readable:
   merges[2].approve" and no label. The fourth has the bold heading "#515"
   with the ◆ mark, then, in this order: "not readable:
   merges[3].row.title" (red), "Gate: Text 26" (quiet), "Text 27" (red, a
   warning), and the red lines "not readable: merges[3].pr", "not
   readable: merges[3].warnings[1]" and "not in the model:
   merges[3].approve"; no label.
2. Click "Approve exactly this" on the first card, and press **Tab** until
   the bold border has gone round all the controls: the label keeps its
   thin quiet outline and shows no press (no bold border, no hover,
   nothing changes), and Tab never stops on it.
   Nothing runs: the foot (the card with the secretary's line) shows no new
   line.
3. Switch herdr-app between a light and a dark theme: the cards read the
   same in both, the warnings stay red and the label quiet.
4. Widen the window to three columns: the four cards are in the centre
   column, right under the answer card, in the same order, with the same
   lines.
5. In three columns, press the project entry "loom-3" in the left column:
   the cards of 512, 514 and 515 stay (515 names no project, so it is kept
   under every filter); the card "example-org/loom-2#1219" is gone. Press
   "loom-2": 513 and 515 stay. Press "All repositories": all four are back.
6. With the real `makiba` program (a makiba at or after makiba#1414, after
   the base was rebuilt and restarted), while a pull request of yours waits
   for your merge approval (`makiba pending` lists a merge entry): press
   **Refresh**. A card for it stands after the answer cards, titled
   OWNER/NAME#N of that pull request, with its method, the gate's reason
   and each warning `makiba merge approve <id>` would print, and the quiet
   "Approve exactly this". Approve it in your login shell with
   `makiba merge approve <id>`, then press **Refresh**: the card is gone.
   With no merge entry waiting, no merge card is drawn.
