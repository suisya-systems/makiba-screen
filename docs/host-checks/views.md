# Views band

The views band. `tests/fixtures/model-10705f3-views-en.json` (or
`-ja.json`) holds only the views part of a recording, for the stand-in
(stand-in.md), so the other parts show as missing; the real program shows
them all.

1. With makiba at or after makiba#1192 (commit 3e1262d), the views band
   reads the model's words in place of its marks: its heading reads
   "Views" (その他 in Japanese) instead of "not in the model: col.more";
   its entries read "Failures", "Issues to start", "One-off tasks" and
   "Pull requests" (失敗, 着手できる Issue, 単発の作業, プルリクエスト)
   instead of "not in the model: tab.failures", "… tab.issues", "…
   tab.one_off" and "… tab.prs", each with its count on the right as
   before. Under "Issues to start", "not ready N" (まだ着手できない N 件)
   and "projects not checked: N" (未確認のプロジェクト N 件) replace the
   lines "N · not in the model: …"; a line whose count is 0 is not shown.
   The band's last line reads "Task history" (作業の経過) with no count,
   instead of "not in the model: the Task history view". In the one
   column no entry is a button: pressing one does nothing and sends
   nothing. With this recording, which holds no lists, the two lines under
   "Issues to start" are not buttons either; with the real program they are
   (issue-lists.md). With an older makiba the band keeps all of these marks.
