# A range row's project and Issues

A range row's project and Issues (Issue #16), with the stand-in
(stand-in.md) printing
`tests/fixtures/model-interface-2-answers-ranges.json`.

1. Under each range row's line, a quiet line names the range's project
   (the project name alone), then one line per Issue of the range, in the
   model's order: "<ref> · <title> · <words>", the title as the model
   gives it (English titles untranslated). A range with more than five
   Issues shows the first five and a quiet line "N more". With the stand-in
   printing `model-interface-2-answers-ranges.json`: "Approved work
   #66" shows `loom`, five lines from "loom#1076 · Stand-in title 71. ·
   merged" to "loom#790 · Stand-in title 79. · merged", and "2 more";
   "Approved work #67" shows `loom` and three lines, the first "loom#1160 ·
   Stand-in title 85. · in review", and no "more"; "Approved work #68"
   shows `loom-screen` and four lines. No new button is drawn: the
   keyboard (cards-and-ranges.md, check 6; ready.md, check 3) still moves
   over the same buttons. An Issue whose ref, title or words is not text shows as one line in the blocked
   colour, "<ref> · unreadable: no <what is missing>" (or "item N" when
   the ref itself is missing), and the other Issues and ranges are drawn
   as usual; "Ranges unreadable" never appears for one bad Issue.
