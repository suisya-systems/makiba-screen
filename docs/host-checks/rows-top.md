# Rows: the top

With the stand-in (stand-in.md) printing `tests/fixtures/model-
interface-2-rows-en.json` (or `-ja.json`: the same rows with the model's
words in Japanese), the screen about 1440 px wide (three columns) and then
below 1024 px (one column), once in a dark theme (graphite) and once in
the light theme (paper). The fixtures add the fields of makiba#1262
(`top.tiles`, `top.updated_words`, `headings`, a `row` on each entry, a
`line` on each project and range) to the reference recording; the screen
draws the same parts as today from a model without them (the checks of
each part's own file).

1. Under the title and Refresh: the organization in large type with the
   model's "updated 4 s ago" small and monospace beside it; under them
   today's running words (in the blocked colour when makiba has stopped)
   and, when above 0, the unattended count; under those four cards, each
   with its mark, the model's label in 16 px monospace and the count in
   large light figures: Needs you 1, Failed 2, Running 3, Merged today 7.
2. With `tests/fixtures/model-interface-2-org-fault.json` (no tiles) the
   top line is today's one line (top-line.md).
3. The four cards of check 1 share the full width of the top row (Issue
   #85), with no empty space at the row's right, in both themes and with
   both fixtures. Drag the herdr-app window's right edge to change its
   width, then look at the cards after each step:
   1. About 1440 px wide (three columns): the four cards stand in one row
      from the left edge to the right edge, each about a quarter of the
      row (in English "Merged today" a few px wider; in Japanese all
      equal). The cards are as tall as before.
   2. About 900 px wide (one column): still one row of four cards that
      fills the width.
   3. About 600 px wide: three cards on the first row, sharing it, and
      "Merged today" alone on a second row, as wide as the whole row.
   4. About 400 px wide: two rows of two cards, each pair filling its row.
   5. At no width is a label cut or drawn on two lines inside its card.
