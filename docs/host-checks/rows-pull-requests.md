# Rows: pull requests

With the stand-in (stand-in.md) printing `tests/fixtures/model-
interface-2-rows-en.json` (or `-ja.json`: the same rows with the model's
words in Japanese), the screen about 1440 px wide (three columns) and then
below 1024 px (one column), once in a dark theme (graphite) and once in
the light theme (paper). The fixtures add the fields of makiba#1262
(`top.tiles`, `top.updated_words`, `headings`, a `row` on each entry, a
`line` on each project and range) to the reference recording; the screen
draws the same parts as today from a model without them (the checks of
each part's own file).

1. Open the Pull requests view. Its heading is the model's words with the
   count 12; each pull request is a row in three layers: the title in bold;
   under it a small monospace detail line, readable in both themes; at the
   right end a round state tag with its mark and the model's words, and the
   age in small monospace; an open one has a one-cell bar of its checks
   before the tag (red when they failed). The model's merge-order and also-
   under lines stay under the row.
