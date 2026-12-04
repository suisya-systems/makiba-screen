# Range part: other ranges

The range part's other ranges and their tasks not closed.

1. With makiba rebuilt at or after makiba commit 3e1262d (makiba #1192),
   the range part no longer shows "not in the model: runs not closed
   (ranges[])" nor 'not in the model: words for "and N more ranges"'.
   Instead, under the selected range's project line and under each other
   range's line, a quiet line gives makiba's words for its tasks not
   closed, for example "2 tasks not closed" (in Japanese "未完了のタスク
   2 件"); a range with none open shows no such line. When makiba shows
   other ranges beyond the three listed, a quiet last line gives its words,
   for example "2 more" ("ほか 2 件"); with no more, no line. No word
   "ranges" is added to the screen, and no new button. With an older
   makiba the two marks show as before.
2. Selecting another range (Issue #57), with the real `makiba` and at
   least two ranges approved: each other range's line under the selected
   range is now a button (unlike check 1's "no new button"). Press one:
   the range part at the top now shows that range (its heading, state,
   budget, project, Issues and, if it has not ended, "Ask to change it"),
   and the range shown before is the first of the other lines. The number
   of other lines and the last line ("and N more", when there is one) stay
   as they were.
3. Nothing is sent by such a press: the secretary's line and the line
   under it do not change, and makiba's ledger has no new message from
   the screen.
4. Press **Refresh**: the range you chose is still shown at the top.
5. With that range no longer in makiba's model (or after changing the
   program, prefix or machine), the screen shows makiba's own selected
   range again after **Refresh**.
6. With more than three other ranges, the last line ("and N more") is a
   button. Press it: a list of every range but the one shown takes the
   place of the other lines; with more than six lines it stands in a box
   that scrolls (check 10). Press a line in it: that range is shown at the
   top and the list closes.
7. Pick a range from that box, then another line: the range picked from
   the box is now the first of the other lines.
8. Keyboard only: Tab, Shift-Tab and Left/Right move the bold border onto
   each range line, the "and N more" button and each line of the open box
   (the box scrolls to the line under the border); Enter selects it as a
   press does. After Enter on "and N more" the border is on the box's
   first line, and after Enter on a range line it is on the line of the
   range shown before, never on "Ask to start" or another button.
9. A line marked as unreadable (for example "range N · not in the model")
   is not a button.
10. The full list's box (Issue #74). No recording opens a list of more
    than three lines, so make a copy with N more ranges. In a WSL
    terminal, from the top of this repository:

    ```
    node -e 'const fs=require("fs");const [src,dst,n]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(src,"utf8"));const m=a.model;const base=m.ranges.find(r=>!r.selected);for(let i=1;i<=+n;i++)m.ranges.push({...base,id:900+i,heading:"Approved work #"+(900+i)});m.others_more=+n;m.others_words={...m.others_words,more:"and "+n+" more ranges"};fs.writeFileSync(dst,JSON.stringify(a))' tests/fixtures/model-10705f3-others-en.json "$HOME/stand-in-ranges.json" 8
    ```

    Point the stand-in (stand-in.md) at `$HOME/stand-in-ranges.json` and
    press **Refresh**. The last line reads "and 8 more ranges"; press it.
    The 11 lines stand in a box about 240 px high that does not grow. Put
    the pointer over it and turn the wheel: the lines move inside the box
    and the last line, "Approved work #908 · …", comes into view.
11. Keyboard, in check 10's box: Tab through its lines, one key at a time
    and then holding Tab down. After every key the line with the bold
    border is fully in view inside the box; Shift-Tab back to the first
    line brings the box back to its top. Do this in one column and in
    three columns (layout.md, check 2).
12. Run check 10's command again with `3` in place of `8`, press
    **Refresh** and then "and 3 more ranges": the 6 lines stand under the
    selected range with no box of their own and no empty space below them.
    Afterwards remove the copy (`rm "$HOME/stand-in-ranges.json"`) and set
    the program back.
