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
Checks 10 to 12 (Issue #74) use the stand-in (stand-in.md) with a copy of
`tests/fixtures/model-10705f3-others-en.json`. That recording holds only
the ranges, so the screen also shows red lines such as "top is absent
from the answer" and "Views unreadable: …"; they are expected. Do them in
three columns (about 1440 px wide, layout.md, check 2), where the range
part is the middle column. The left column also lists every range as its
own entry: it has no "and N more ranges" line, and pressing one of its
entries changes which range the middle column shows.

10. The full list's box.
    - Load: no recording opens a list of more than six lines, so make a
      copy with 8 more ranges. In a WSL terminal, from the top of this
      repository:

      ```
      node -e 'const fs=require("fs");const [src,dst,n]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(src,"utf8"));const m=a.model;const base=m.ranges.find(r=>!r.selected);for(let i=1;i<=+n;i++)m.ranges.push({...base,id:900+i,heading:"Approved work #"+(900+i)});m.others_more=+n;m.others_words={...m.others_words,more:"and "+n+" more ranges"};fs.writeFileSync(dst,JSON.stringify(a))' tests/fixtures/model-10705f3-others-en.json "$HOME/stand-in-ranges.json" 8
      ```

      Point the stand-in at `$HOME/stand-in-ranges.json` and press
      **Refresh**.
    - Find: in the middle column, the selected range ("Approved work #83 ·
      in progress · …", or the range you picked before), its project, then
      three buttons, one per other range ("Approved work #80 · …", "#82",
      "#84"), and last a button "and 8 more ranges". Before the press
      there is no box: the box comes only after it.
    - Press "and 8 more ranges".
    - See, at once: the three range buttons and "and 8 more ranges" are
      gone, and in their place stand 11 lines (every range but the one at
      the top: #80, #82, #84, #901 to #908; if you picked another range
      before, that one is left out and #83 is in) in a box about 240 px
      high, about six lines tall, that does not grow. Its first line is
      at the top of the box with the bold border. If the box shows its
      last lines at once instead, write that down.
    - Put the pointer over the box and turn the wheel down. The lines move
      inside the box, and the last line, "Approved work #908 · …", comes
      into view at its bottom. Turn the wheel up: the first line comes
      back.
11. Keyboard, in check 10's box.
    - Load: keep check 10's copy. The list stays open from check 10 (a
      Refresh keeps it open). Press one of its lines to close it, then
      press "and 8 more ranges" again: the bold border is on the box's
      first line.
    - Press Tab once at a time, ten times. After every key the bold border
      moves one line down, and the line with it is fully in view inside
      the box: the box scrolls when the border would leave it.
    - Press Shift-Tab back to the first line: the box comes back to its
      top.
    - Then hold Tab down from the first line. The border runs down the
      lines, and the box keeps the bordered line in view until the border
      leaves the box.
    - Do it again in one column (layout.md, check 1), where the range part
      stands in the screen's body: close the list by pressing one of its
      lines, press "and 8 more ranges", and Tab as above.
12. A short list: no box.
    - Load: run check 10's command again with `3` in place of `8` and
      press **Refresh**. Make the screen about 1440 px wide again (three
      columns).
    - Close the list if it is still open: a Refresh keeps it open. If the
      middle column shows a list of range lines and no "and 3 more ranges"
      button, press one of the lines; the list closes.
    - Find: in the middle column, under the selected range's three other
      range buttons, the button "and 3 more ranges". Press it first.
    - See, after the press: in place of the three buttons stand 6 lines
      (every range but the one at the top, the first with the bold border)
      with no box of their own and no empty space below them.
    - Afterwards remove the copy (`rm "$HOME/stand-in-ranges.json"`) and
      set the program back.
