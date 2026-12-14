# Answering an entry from the screen

The "Answer yes" and "Answer no" controls on an answer card (Issue #95):
only the person's press of "Send yes" or "Send no" in the confirmation that
opens in the card runs `makiba answer <id> yes|no` (the makiba program
through the same prefix and machine as `makiba screen model`, then
`answer`, the entry's id and the answer, nothing else), once, never
retried; the screen then reads the model once and shows the outcome
("Answered entry <id>: yes." or "…: no." in the quiet colour, built from
the entry and the answer sent and never from makiba's stdout, Issue #118;
"Answer failed: " and the first line makiba wrote to stderr in the blocked
colour) in the answered card, under its buttons, and in the foot under the
secretary's line. When the card is no longer drawn after that read (a real
answer removes the entry), the line stands once at the top of the answers
part instead. A success line ends at the first readable read after the
one its run owes in which the entry is no longer listed (the next Refresh
or the 15 s re-read, Issue #121), and stays while the entry is listed; a
failure line stays through Refresh and re-reads, until the person presses
**Dismiss** under its copy in the foot (Issue #125). Either goes at the next
Answer press (unless the settings changed while it ran: then nothing is shown or read;
Refresh reads the model with the new settings, and the dropped outcome is
not shown again).

Measured before it was built (H0, on the host, outside any sandbox, at
makibad 96cb6fe): through herdr-core's exec (HC_SCOPE set),
`makiba answer 999999 yes` answered "makiba: not_found: no pending entry
999999", the same as in the login shell, and the person's key file was
readable there. `hc exec --on wsl` is refused by herdr-core ("unknown
machine wsl": "wsl" is herdr-app's machine name), so herdr-app's own path
to the **wsl** machine was not measured: check 10 below, a real answer on a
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
  answer) echo "{\"id\":$2,\"message\":1,\"status\":\"answered\"}"; exit 0 ;;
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

and, for check 8, a fourth one `/abs/path/stand-in-answer-leaves`, which
stops listing entry 307 once it is answered, as makiba does. First make a
copy of the fixture with no answer entry, from the top of the repository:
`python3 -c "import json,sys;d=json.load(open(sys.argv[1]));d['model']['answers']['entries']=[];json.dump(d,open(sys.argv[2],'w'))" tests/fixtures/model-interface-2-answers-ranges.json /abs/path/answers-none.json`,
then make the stand-in hold

```
#!/bin/sh
case "$1" in
  answer) echo "{\"id\":$2,\"message\":1,\"status\":\"answered\"}"; touch /abs/path/answered; exit 0 ;;
  *) if [ -e /abs/path/answered ]; then cat /abs/path/answers-none.json; else cat /abs/path/makiba-screen/tests/fixtures/model-interface-2-answers-ranges.json; fi ;;
esac
```

(remove `/abs/path/answered` before the check, to start with entry 307
listed).

Type the stand-in's absolute path into **makiba program**, leave
**prefix** empty and pick the **wsl** machine. Check 10 uses the real
`makiba` program. The foot is the card with the secretary's line: in one
column above the answer cards, in columns at the bottom of the centre
column.

1. With `stand-in-answer`, press Refresh, with the window narrow (one
   column). On the card "A question · Stand-in title 2.", under "Stand-in
   question 5." and after the "Discuss it first" button, at the right, two
   buttons read **Answer yes** and **Answer no**. The foot (the card with the
   secretary's line) has no "Answered entry" line. Switch herdr-app between a
   light and a dark theme: the buttons read the same in both. Widen the
   window to three columns: the card is in the centre column, with the same
   two buttons.
2. Click **Answer yes**. The two buttons go away; under a thin line in the
   card, a new line reads "Answer entry 307: yes", then "Stand-in question
   5." in the quiet colour, then **Cancel** and **Send yes**. Nothing has
   run yet: the foot shows no "Answered entry" line.
3. Click **Cancel**. The confirmation goes away and **Answer yes** and
   **Answer no** are back. Nothing ran: no "Answered entry" line in the foot.
4. Press **Tab** until the bold border is on **Answer no**, press **Enter**:
   the confirmation opens reading "Answer entry 307: no" with **Cancel**
   and **Send no**, and the bold border is on **Cancel**. Press **Enter**
   again: the confirmation closes and nothing runs (a doubled Enter
   cancels).
5. In one column, then again in three columns, in a light and a dark
   theme: click **Answer yes**, then **Send yes**. For a moment the card
   reads "Answering entry 307…" with no button, and no other card shows
   Answer buttons; then the screen reads the model once, in place (no
   "Loading…": Issue #104, reread.md). The card is still there (the stand-in still prints
   it) with its two buttons, and right under them, in the card, a line
   reads "Answered entry 307: yes." in the quiet colour (the stand-in's
   JSON is not shown: no "{" anywhere). The foot, under
   the secretary's line, reads the same. Pressing **Refresh** keeps both
   lines and runs nothing else. Click **Answer no**: the confirmation
   opens and the "Answered entry" lines are gone; click **Cancel**. Only a new
   Answer, then Send, runs it again.
6. With `stand-in-answer-fails`: Answer no, then Send no. The two buttons
   are back on the card, and under them, in the card, a line reads
   "Answer failed: makiba: not_found: no pending entry 307" in the blocked
   colour; the foot reads the same. Nothing runs again by itself (wait a
   minute: the line stays the same and no new "Answering entry 307…"
   appears).
7. With `stand-in-answer-slow`: Answer yes, then Send yes. "Answering entry
   307…" stays in the card and no Answer button is drawn; pressing Refresh
   meanwhile reads the model and still shows "Answering entry 307…". After
   about 60 s the buttons are back and, under them in the card and in the
   foot, a line reads "Answer failed: the run did not complete: …" in the
   blocked colour; it is not run a second time.
8. With `stand-in-answer-leaves` (and no `/abs/path/answered` file), in one
   column and in three columns: Answer yes, then Send yes. After the one
   read the card "A question · Stand-in title 2." is gone, and at the top of
   the answers part (in columns: the top of the centre column), where the
   card stood, one line reads "Answered entry 307: yes." in the quiet
   colour; the foot reads the same. Pressing **Refresh** once more removes
   both lines and runs nothing else (Issue #121: a success line ends at the
   first read after the one its run owes in which the entry is gone).
   Remove `/abs/path/answered` before the next check.
9. Make a copy of the fixture whose yes line is not the command alone, from
   the top of the repository:
   `sed 's/makiba answer 307 yes/makiba answer 307 yes --note x/' tests/fixtures/model-interface-2-answers-ranges.json > /abs/path/answers-bad-line.json`,
   and point the stand-in's `cat` line at that copy. Press Refresh: the card
   shows **Answer no** only, no **Answer yes**.
10. With the real `makiba` program on the **wsl** machine, on a pending
    entry you mean to answer (one the secretary escalated to you, shown as
    an answer card): Answer yes (or no), read the confirmation's line and
    question, then Send. Within a few seconds the card is gone (the entry
    is answered) and, where it stood at the top of the answers part, a
    line reads "Answered entry <id>: yes." (or "no."), with no "{" and no
    JSON of makiba's, not a refusal naming HC_SCOPE or "denied: no valid
    key"; the foot reads the same. If it reads "Answer failed: " with a refusal, the card stays with
    that line under its buttons and nothing was answered: answer it in your
    login shell instead and report the line.
11. When the outcome line ends (Issue #121), with `stand-in-answer-leaves`
    (and no `/abs/path/answered` file), in one column and in three
    columns: Answer yes, then Send yes, and press nothing more. "Answered
    entry 307: yes." stands at the top of the answers part and in the foot
    after the one read; within half a minute (the 15 s re-read) both lines
    are gone by themselves, and nothing ran (no new "Answering entry
    307…"). Remove `/abs/path/answered`. Then with `stand-in-answer-fails`:
    Answer no, then Send no; wait two minutes and press **Refresh**: the
    "Answer failed: …" lines in the card and the foot are still there; a
    press of **Answer yes** or **Answer no** removes them.
12. The recommended answer (Issue #99). Make a copy of the fixture with
    three questions, recommended yes, no and neither, from the top of the
    repository:
    `python3 -c "import json,sys;d=json.load(open(sys.argv[1]));e=d['model']['answers']['entries'];b=e[0];e[:]=[{**b,'id':i,'question':f'Recommended {r}?','recommended_answer':r,'lines':{a:f'makiba answer {i} {a}' for a in ('yes','no')}} for i,r in ((307,'yes'),(308,'no'),(309,None))];json.dump(d,open(sys.argv[2],'w'))" tests/fixtures/model-interface-2-answers-ranges.json /abs/path/answers-recommended.json`,
    and point `stand-in-answer`'s `cat` line at that copy. Press Refresh,
    in one column, then in three columns, in a light and a dark theme. All
    three cards have **Discuss it first**, **Answer yes** and **Answer no**
    in that order. On "Recommended yes?" only **Answer yes** is filled, on
    "Recommended no?" only **Answer no**, and on "Recommended None?" none.
13. With the same copy, click **Answer no** on "Recommended yes?": the
    confirmation reads "Answer entry 307: no", right under it "Recommended:
    yes", and **Send no** is the card's only filled button; the other cards
    look as before. Press **Enter** (the keys are on **Cancel**): the
    confirmation closes, nothing ran and **Answer yes** is filled again.
    Click **Answer yes** on "Recommended None?": no "Recommended:" line in
    its confirmation; click **Cancel**.
14. Putting a failure line away (Issue #125). With
    `stand-in-answer-fails`, in one column and then in three columns, in a
    light and a dark theme: Answer no, then Send no. In the foot, right under
    "Answer failed: makiba: not_found: no pending entry 307", an outlined
    **Dismiss** button stands at the right; the card's copy of the line has
    no button. Click **Dismiss**: both lines and the button are gone, the two
    Answer buttons stay, and nothing else happens (no "Answering entry 307…",
    no "Loading…"). Repeat the answer, press **Tab** until the bold border is
    on **Dismiss** and press **Enter**: the lines go and the border is on the
    project menu at the top (in columns: of the sidebar). Press **Enter**
    again: the project list opens and nothing is sent; click the menu again
    to close it. For the Japanese word, make a copy of the fixture, from the
    top of the repository:
    `python3 -c "import json,sys;d=json.load(open(sys.argv[1]));d['model']['outcome_words']={'dismiss':'閉じる'};json.dump(d,open(sys.argv[2],'w'))" tests/fixtures/model-interface-2-answers-ranges.json /abs/path/answers-dismiss-ja.json`,
    point the `cat` line of `stand-in-answer-fails` at it, press **Refresh**
    and repeat the answer: the button reads **閉じる**.
