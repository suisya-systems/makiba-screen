# Answering an entry from the screen

The "Answer yes" and "Answer no" controls on an answer card (Issue #95):
only the person's press of "Send yes" or "Send no" in the confirmation that
opens in the card runs `makiba answer <id> yes|no` (the makiba program
through the same prefix and machine as `makiba screen model`, then
`answer`, the entry's id and the answer, nothing else), once, never
retried; the screen then shows makiba's first line in the foot and reads
the model once (unless the settings changed while it ran: then nothing is
shown or read; Refresh reads the model with the new settings, and the
dropped outcome is not shown again).

Measured before it was built (H0, on the host, outside any sandbox, at
makibad 96cb6fe): through herdr-core's exec (HC_SCOPE set),
`makiba answer 999999 yes` answered "makiba: not_found: no pending entry
999999", the same as in the login shell, and the person's key file was
readable there. `hc exec --on wsl` is refused by herdr-core ("unknown
machine wsl": "wsl" is herdr-app's machine name), so herdr-app's own path
to the **wsl** machine was not measured: check 9 below, a real answer on a
real entry, is the last measurement.

For checks 1 to 8, use the stand-in (stand-in.md) with
`tests/fixtures/model-interface-2-answers-ranges.json`: its one answer card
is entry 307 ("A question · Stand-in title 2.", question "Stand-in
question 5."), whose lines are `makiba answer 307 yes` and `makiba answer
307 no`. The stand-in must also answer `answer`; make it an executable file
`/abs/path/stand-in-answer` holding

```
#!/bin/sh
case "$1" in
  answer) echo "answered $2 $3"; exit 0 ;;
  *) cat /abs/path/makiba-screen/tests/fixtures/model-interface-2-answers-ranges.json ;;
esac
```

and, for check 6, a second one `/abs/path/stand-in-answer-fails` with the
`answer)` line replaced by

```
  answer) echo "makiba: not_found: no pending entry $2" >&2; exit 1 ;;
```

and, for check 7, a third one `/abs/path/stand-in-answer-slow` with the
`answer)` line replaced by

```
  answer) sleep 70; exit 0 ;;
```

Type the stand-in's absolute path into **makiba program**, leave
**prefix** empty and pick the **wsl** machine. Check 9 uses the real
`makiba` program.

1. With `stand-in-answer`, press Refresh, with the window narrow (one
   column). On the card "A question · Stand-in title 2.", under "Stand-in
   question 5." and the "Discuss it first" button, two buttons read
   **Answer yes** and **Answer no**. The foot (the card with the
   secretary's line) has no "Answer:" line. Switch herdr-app between a
   light and a dark theme: the buttons read the same in both. Widen the
   window to three columns: the card is in the centre column, with the same
   two buttons.
2. Click **Answer yes**. The two buttons go away; under a thin line in the
   card, a new line reads "Answer entry 307: yes", then "Stand-in question
   5." in the quiet colour, then **Cancel** and **Send yes**. Nothing has
   run yet: the foot shows no "Answer:" line.
3. Click **Cancel**. The confirmation goes away and **Answer yes** and
   **Answer no** are back. Nothing ran: no "Answer:" line in the foot.
4. Press **Tab** until the bold border is on **Answer no**, press **Enter**:
   the confirmation opens reading "Answer entry 307: no" with **Cancel**
   and **Send no**, and the bold border is on **Cancel**. Press **Enter**
   again: the confirmation closes and nothing runs (a doubled Enter
   cancels).
5. Click **Answer yes**, then **Send yes**. For a moment the card reads
   "Answering entry 307…" with no button, and no other card shows Answer
   buttons; then the screen reads the model once ("Loading…", then the
   screen again) and the foot, under the secretary's line, reads "Answer:
   answered 307 yes" in the quiet colour. The card is still there (the
   stand-in still prints it), with its two buttons. Pressing **Refresh**
   keeps the "Answer:" line and runs nothing else; only a new Answer, then
   Send, runs it again.
6. With `stand-in-answer-fails`: Answer no, then Send no. The foot reads
   "Answer failed: makiba: not_found: no pending entry 307" in the blocked
   colour, and the two buttons are back on the card. Nothing runs again by
   itself (wait a minute: the line stays the same and no new "Answering
   entry 307…" appears).
7. With `stand-in-answer-slow`: Answer yes, then Send yes. "Answering entry
   307…" stays and no Answer button is drawn; pressing Refresh meanwhile
   reads the model and still shows "Answering entry 307…". After about
   60 s the foot reads "Answer failed: the run did not complete: …" and the
   buttons are back; it is not run a second time.
8. Make a copy of the fixture whose yes line is not the command alone, from
   the top of the repository:
   `sed 's/makiba answer 307 yes/makiba answer 307 yes --note x/' tests/fixtures/model-interface-2-answers-ranges.json > /abs/path/answers-bad-line.json`,
   and point the stand-in's `cat` line at that copy. Press Refresh: the card
   shows **Answer no** only, no **Answer yes**.
9. With the real `makiba` program on the **wsl** machine, on a pending
   entry you mean to answer (one the secretary escalated to you, shown as
   an answer card): Answer yes (or no), read the confirmation's line and
   question, then Send. Within a few seconds the foot reads "Answer: "
   followed by makiba's own first line, not a refusal naming HC_SCOPE or
   "denied: no valid key", and after the one read the card is gone (the
   entry is answered). If the foot reads "Answer failed: " with a
   refusal, nothing was answered: answer it in your login shell instead and
   report the line.
