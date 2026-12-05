# Rows: today's words kept under a row

With the stand-in (stand-in.md) printing `tests/fixtures/model-
interface-2-rows-en.json` (and then `-ja.json`), the screen about 1440 px
wide (three columns) and then below 1024 px (one column), once in a dark
theme (graphite) and once in the light theme (paper). A row drawn from the
model (rows-failures.md and the other rows-*.md files) keeps, in one muted
line directly under its title and detail, each of today's words of its
entry that the row does not already say (Issue #89), joined with " · ". A
word the row's title, its detail or its state tag already says is not
repeated. In three columns, the pull requests and the one-off tasks are in
the centre once their entry in the sidebar's views is pressed.

1. Failures (the watch column in three columns): under "Placeholder failure
   A" the muted line **did not start · No sign that anyone is on it**; under
   "Placeholder failure B" **its terminal is gone · No sign that anyone is
   on it**. Each stands above that row's controls.
2. In three columns press **Pull requests** in the sidebar's views (in one
   column the part is on the screen as it is). Under "Title 2" the muted line
   **checks running**; under "Title 3", "Title 4" and "Title 5" **open**;
   under each merged one ("Title 6" to "Title 12") **person** (who merged
   it). "Title 1" has no such line: its words, "checks failed", are its tag
   "Checks failed". With `-ja.json`: "CI 失敗" under "Title 1", "CI 実行中"
   under "Title 2", "オープン" under "Title 3" to "Title 5".
3. In three columns press **One-off tasks** in the sidebar's views. Under the three "Placeholder one-off"
   rows: **t91 · did not start**, **t92**, **t93 · working** (with
   `-ja.json`: **t92 · needs you**).
4. The answer card "Approve the design?" (ja: "設計を承認しますか？") has
   the muted line **Text 2** (the entry's heading) above its question.
5. The selected range "Range 90" has the muted line **Approved work #90 ·
   3 of 3 tasks started** under it (ja: **まとめて任せた仕事 #90 · 進行中 ·
   3 件中 3 件着手**). Its Issues "Title 22" and "Title 29" each have **being
   worked on** under them; "Title 21" and "Title 30" none, their words being
   their tags. With `-ja.json`: **判断待ち** under "Title 21" only.
6. The other ranges' rows, each indented under its own row: "Range 87"
   **Approved work #87**, "Range 88" **Approved work #88 · 5 of 5 tasks
   started**, "Range 89" **Approved work #89 · 4 of 6 tasks started**
   (ja: "まとめて任せた仕事 #87" and so on). Each line is under its own
   range, never another's.
7. The secretary's row "Secretary" (ja: "秘書"), in the centre's foot in
   columns: its detail line **Sent** (ja: **送信済み**), which the fixture's
   row carries, in small monospace; under it the muted line **working ·
   terminal secretary** (ja: **窓口 · 端末 secretary**: the label 窓口 is not
   the row's title, so it is kept). After a press that sends, today's Sent
   line, in the screen's own words, stands in place of the muted line.
8. The ready rows show no such line: every fixture row's words (ref, size)
   are in its detail and its also words are null.
9. In both themes each kept line is in the same quiet grey as a ready
   row's why line, readable on its card.
