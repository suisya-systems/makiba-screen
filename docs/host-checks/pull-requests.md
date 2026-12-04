# Pull requests band

The pull requests band (Issue #44).

1. With makiba at or after 3e1262d, the pull requests band uses makiba's
   words in its language (Issue #44). Its heading reads "Pull requests · N"
   (in Japanese "プルリクエスト · N") in the ordinary text colour, in place
   of "not in the model: tab.prs · N". Under an open pull request that
   GitHub will not merge you see "GitHub blocks its merge" (or "can merge",
   "behind its base", "conflicts with its base", "not yet known whether it
   can merge", "draft"), quiet, in place of "not in the model:
   merge_state words · …". A pull request merged after another one shows
   "after pull request #N · merged" (or "after Issue #N"), with no event
   number, author or reason, in place of "not in the model: merge_order
   words · …". A pull request that belongs to more than one project shows
   "also under <project>"; one that belongs to its own project only shows
   no such line and no "not in the model: shared.also" mark. With no pull
   request the band says "No pull request". With an older makiba these
   "not in the model" marks still show.
Checks 2 to 4 (Issue #74) use the stand-in (stand-in.md). This recording
is older than makiba's words, so many names read "not in the model: …";
that is expected. The pull requests show only for **All** repositories:
a project picked in the left column hides the pull requests of the other
projects, and the project "notes" has none.

2. The rows' box in one column.
   - Load: point the stand-in at
     `tests/fixtures/model-interface-2-answers-ranges.json` (53 pull
     requests) and press **Refresh**.
   - Make the screen narrow enough for one column (layout.md, check 1).
   - Find: scroll the screen down to the heading "not in the model: tab.prs
     · 53". There is nothing to press.
   - See: the rows stand under the heading in a box about 320 px high.
   - Put the pointer over the rows and turn the wheel. The rows move inside
     the box while the heading stays and the box keeps its height. Keep
     turning: the last row comes fully into view.
3. The same box in the middle column.
   - Load: keep the same recording.
   - Make the screen about 1440 px wide, for three columns (layout.md,
     check 2).
   - Press, in the left column, its first entry: "All repositories" in
     makiba's words, and with this recording "not in the model: projects
     heading words ("All repositories"), each project's range, budget and
     state line". It turns grey; no project entry ("notes", "loom",
     "loom-screen") is grey.
   - Press, lower in the left column, the entry "not in the model: tab.prs"
     with "53" at its right ("Pull requests 53" in makiba's words). It
     turns grey.
   - See: the middle column now starts with the heading "not in the model:
     tab.prs · 53", and the rows stand under it in a box about 320 px high.
     If the heading ends in another number than 53 (for example "· 0"), a
     project is still picked: press the first entry again.
   - Put the pointer over the rows and turn the wheel. The rows move inside
     the box while the heading stays, and the last row can be reached.
   - Put the pointer on the middle column outside the box (for example on
     the heading) and turn the wheel. The column itself scrolls.
   - If the rows do not move inside the box, write that down: a box of
     fixed height does not scroll inside a column.
4. Four pull requests: no box.
   - Load: make a copy of the recording that keeps its first 4 pull
     requests. In a WSL terminal, from the top of this repository:

     ```
     node -e 'const fs=require("fs");const [src,dst]=process.argv.slice(1);const a=JSON.parse(fs.readFileSync(src,"utf8"));a.model.pull_requests=a.model.pull_requests.slice(0,4);a.model.views.pull_requests.count=4;fs.writeFileSync(dst,JSON.stringify(a))' tests/fixtures/model-interface-2-answers-ranges.json "$HOME/stand-in-prs4.json"
     ```

     Point the stand-in at `$HOME/stand-in-prs4.json` and press
     **Refresh**.
   - In three columns: press the left column's first entry as in check 3,
     then the entry "not in the model: tab.prs" with "4" at its right.
   - See: the heading "not in the model: tab.prs · 4" and its four rows,
     with no box of their own and no empty space under them.
   - In one column, the same heading and four rows stand in the screen
     with no box.
   - Afterwards remove the copy (`rm "$HOME/stand-in-prs4.json"`) and set
     the program back.
