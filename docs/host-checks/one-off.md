# One-off tasks band

The one-off tasks band.

1. With makiba at or after makiba#1192 (commit 3e1262d), the one-off tasks
   band reads the model's words in place of its marks: the heading reads
   "One-off tasks · N" (単発の作業 in Japanese) instead of "not in the
   model: tab.one_off · N", and with no one-off task the line under it
   reads "No one-off task" (単発の作業はありません) instead of "not in the
   model: the words for no one-off task". Each one-off row shows, under
   its words, a quiet line with its kind ("code task" or "document task";
   コードタスク or 文書タスク; nothing for another kind) and "Show its
   history" (経過を見る), in place of "not in the model: task.kind · Show
   its history". "Show its history" is a button (check 2). The row's words
   are in the blocked colour for a failed launch or an anomaly, in the
   accent colour when it needs you, and muted otherwise, and "not in the
   model: the row's state …" is gone. A row with no title still shows "not
   in the model: title". With an older makiba the band keeps all of these
   marks.
2. With the screen about 1440 px wide, open the One-off tasks view and
   press a row's "Show its history": the middle column shows the Task
   history view (history.md) with that task's button highlighted and its
   events, brought into view under the answer cards. No line appears under
   the secretary's line (nothing was sent). Do the same with the keys (Tab
   or the arrows onto the button, then Enter).
3. Below 1024 px press it again: the task's id and its events appear under
   the row. A second press folds them away. With them shown, press
   Refresh: they are read again.
4. Where a failure in the failures band has "Show its history", pressing it
   does the same as on a one-off task.
