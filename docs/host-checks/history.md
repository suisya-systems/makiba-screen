# Task history

The Task history view (Issue #70), with the real `makiba` program. Make
the screen about 1440 px wide first, as layout.md says. This view runs
one read verb, `makiba screen history --task <id>`, only when you press a
task (and once more on Refresh while a task is shown); it changes nothing
and sends nothing.

1. Press "Task history" (作業の経過 in Japanese) at the bottom of the
   left column's views: it is highlighted, and the middle column shows,
   under the answer cards, the heading "Task history", the line "Pick a
   task to see its history." and one button per task id the screen
   shows elsewhere (the ranges' tasks, then the one-off tasks, the pull
   requests' tasks, the answer cards' and the failures band's), each id
   once. No line appears under the secretary's line (nothing was sent).
2. Press one task id: its button is highlighted, the guide line goes,
   the id is shown in bold, and after "Loading…" its events are listed,
   oldest first: each line has the time as makiba gives it
   (`2026-12-03T20:44:01.769Z`), the event in makiba's words ("Started by
   makiba", "Pull request opened", "Checks passed", "Merged"; in Japanese
   "makiba が開始", "PR 作成", "CI 通過", "マージ"), and at the right edge,
   in the muted colour, the event's kind and number ("pr_opened #74161").
   An event with no words of its own (for example `run_taken`) is drawn
   all in the muted colour. A done report that was reviewed shows
   "· Review passed" (· レビュー通過) after its words. Compare with
   `makiba screen history --task <id>` run by hand in a terminal: the
   same events in the same order, none missing.
3. Press a task that has no events (if the list holds one, for example a
   task just started): "No events for this task." is shown.
4. Press another task, then the first one again quickly: only the last
   pressed task's events are shown, never the other's.
5. With a task's events shown, press Refresh: the model is read again and
   the same task's events are read again (a new event since the last
   read now appears at the end). Nothing is sent.
6. Press another view ("Pull requests") and then "Task history" again:
   the guide line is back and no task is highlighted; nothing is read
   until you press a task.
7. Set the program field to a path that does not exist and press Refresh,
   then put the right path back and Refresh: while the program was wrong,
   a task's press showed "Could not read makiba screen history: …" with
   the reason; after the fix the view starts again from the guide line.
8. Keyboard (see conversation.md for moving onto the screen): Tab reaches
   the task buttons after the left column's entries, and Enter on one
   reads it as a press does.
9. Below 1024 px there is no Task history view: Task history is plain text
   at the bottom of the one column, and a history is read only by a press
   of a row's "Show its history" (one-off.md), which shows it under the row.
