# The project dropdown

The project entries are one control that opens a list (Issue #108). Where
another part says to press a project or "All repositories", press the
control first. Nothing in this part sends anything or runs a makiba verb
other than the Refresh you press.

Checks 1 to 9 use the real `makiba` program with two or more projects, the
screen about 1440 px wide (three columns, layout.md). Checks 10 and 11 use a
recording with 23 projects, made from the top of the repository (it writes
`long.json` into the folder named at the end, which must exist):

```
python3 - /abs/path <<'EOF'
import json, sys
d = json.load(open("tests/fixtures/model-interface-2-rows-en.json"))
first = d["model"]["projects"][0]
for i in range(20):
    d["model"]["projects"].append({**first, "slug": f"extra-{i}", "line": {**first["line"], "name": f"extra-{i}"}})
json.dump(d, open(f"{sys.argv[1]}/long.json", "w"))
EOF
```

1. Press **Refresh**. At the top of the left column stands one control:
   "All repositories" (すべてのリポジトリ) and ▾. No list of projects stands
   under it; the range entries come right after it.
2. Press it. The list opens over the left column, under the control: "All
   repositories", highlighted, then one entry per project with the same
   words as before this change. The control now ends in ▴. The entries below
   the list do not move, and the list is inside the window and not cut off at
   the column's edge.
3. Press a project that has ranges, on a spot where a range entry or a view
   lies under the list. Only the project is chosen: the list closes, the
   control reads the project's name and ▾, the line with its name and
   repository stands on top of the middle column, and the range or view that
   was under your pointer was **not** pressed (the middle column did not
   switch to it). If it was, stop here and report it.
4. Open the list and press an empty spot of the list's own frame, between two
   entries: nothing below is pressed. Press outside the list (for example on
   the middle column's empty space): it closes. Open it and press the control
   itself: it closes and stays closed.
5. Open the list and press Refresh: it is closed after the read, and the
   chosen project is still chosen. Open it, choose "All repositories":
   everything is shown again.
6. Keyboard (see conversation.md for moving onto the screen): Tab moves the
   bold border to the control. Enter opens the list with the border on the
   current choice. ↓ and ↑ move the border through the entries and wrap
   around; Tab and Shift-Tab do the same and never leave the list. Neither
   the column nor the screen scrolls away under the arrows.
7. With the list open, press Escape: it closes, nothing changes, and the
   border is on the control. herdr-app itself does nothing with that Escape.
8. Open the list, move to a project and press Enter (then, again, with
   Space): the list closes, that project is chosen, the border is on the
   control.
9. With the keyboard still on the screen (check 6), open the list with the
   mouse, then press ↓ and Enter: the keys still act on the list, and the
   entry with the border is chosen.
10. With `long.json` (stand-in.md), **Refresh**, open the list: it is a box
    about 320 px high that scrolls with the wheel to the last entry,
    "extra-19", while the column behind it stays where it is.
11. Close it, open it with the keyboard and press ↑: the border goes to
    "extra-19" and the box scrolls so that it is in view. Hold ↓: the border
    stays in view all the way. Press Enter on an entry low in the list, then
    open again: the list opens showing that entry.
12. Make the window narrower than 1024 px (the real `makiba` or the
    stand-in): the same control stands in a card of its own under the
    program, prefix and machine fields, and no list of projects is left near
    the bottom. Open it: the list lies over what is below, inside the window.
13. In the one column choose a project: its name and repository stand under
    the control; the failures, the ranges, the ready part, the one-off tasks
    and the pull requests show that project's only; the top line and the red
    band of the whole organization do not change; a muted line "All
    repositories" stands above the views' counts. Choose "All repositories":
    everything is back.
14. Choose a project, widen to three columns: the same project is chosen and
    the list is closed. Open the list and narrow the window: it closes.
