# Rows: the ranges

With the stand-in (stand-in.md) printing `tests/fixtures/model-
interface-2-rows-en.json` (or `-ja.json`: the same rows with the model's
words in Japanese), the screen about 1440 px wide (three columns) and then
below 1024 px (one column), once in a dark theme (graphite) and once in
the light theme (paper). The fixtures add the fields of makiba#1262
(`top.tiles`, `top.updated_words`, `headings`, a `row` on each entry, a
`line` on each project and range) to the reference recording; the screen
draws the same parts as today from a model without them (the checks of
each part's own file).

1. The part's heading is the model's "Ranges" with the count of ranges
   drawn. The selected range's first line has a round state tag with its
   mark and the model's words and, at the right end, a bar of thin cells
   (one per Issue, in its state's colour). Under it the title in bold; a
   small monospace detail line, readable in both themes; the open-runs line;
   its open tasks as indented rows, each with its tag first (Needs you
   filled, In progress black or near-white); the folded groups; and last, at
   the right, **Ask to change it**.
2. The other ranges are drawn the same way, each a control with its own
   **Ask to change it** under it at the right while it has not ended: a press selects that
   range as today (other-ranges.md); the ended ranges here all have tasks
   still open, so their tags read "finishing started tasks" with ●
   (range-label.md).
3. In the sidebar each range is one line: a mark, the name and, at the
   right end, the count (a yellow-green pill when it needs you, otherwise
   small and grey).
