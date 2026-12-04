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
2. The rows' box (Issue #74), in one column (layout.md, check 1), with the
   stand-in (stand-in.md) and
   `tests/fixtures/model-interface-2-answers-ranges.json` (53 pull
   requests). The rows stand in a box about 320 px high under the
   heading. Put the pointer over the rows and turn the wheel: the rows
   move inside the box while the heading stays, and the box keeps its
   height. Keep turning: the last row comes fully into view.
3. The same box in a column (Issue #74). Make the screen about 1440 px
   wide (three columns), keep the same recording, and press **Pull
   requests** among the left column's views. Put the pointer over the rows
   and turn the wheel: the rows move inside their 320 px box while the
   heading stays, and the last row can be reached. Then put the pointer
   on the middle column outside the box and turn the wheel: the column
   itself scrolls. If the rows do not move inside the box, write that
   down: a box of fixed height does not scroll inside a column.
4. With `tests/fixtures/model-pull-requests-words-en.json` (4 pull
   requests): the four rows stand under the heading with no box of their
   own and no empty space under them.
