# History bars

With the stand-in (stand-in.md) printing the recording
`reference/makiba/model-en.json` with words for more put in, since the
recording sends none. The stand-in file holds:

```
#!/bin/sh
sed 's/"bar_more_words": null/"bar_more_words": "+3 earlier"/' /abs/path/makiba-screen/reference/makiba/model-en.json
```

and for Japanese `model-ja.json` with `"ほか 3 件"` in place of
`"+3 earlier"`. The words here are the stand-in's: the screen draws
whatever words makiba sends. Do every check with the screen about 1440 px
wide (three columns) and below 1024 px (one column), once in a dark theme
(graphite) and once in the light theme (paper).

1. Open the Pull requests view. Each pull request with a bar shows, on its
   first line, small grey monospace "+3 earlier" just left of the bar's
   first cell, on the same bottom line as the cells; the cells keep their
   colours (red for failed checks, the ink for in progress and checks
   passed). Nothing overlaps the state tag, the age or **Open on GitHub**,
   and no cell is cut off.
2. Look at a range being worked on. Each of its open tasks with a bar
   shows the same words left of its cells, with cells in yellow-green for
   "your turn". The range's own bar (one cell per Issue) has no words.
3. Narrow the window as far as it goes. Where a card's first line does not fit,
   the words and the bar move to the next line together; the words are not
   apart from their bar.
4. Set **makiba program** back to the real `makiba` and Refresh. A row
   shows words left of its bar only when makiba sends some: a short
   history is a bar alone, as before.
