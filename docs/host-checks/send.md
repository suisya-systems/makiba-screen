# Sending to the secretary

Sending to the secretary (Issue #17), with the real `makiba` program and
the base running. With the stand-in (stand-in.md), a press runs
`stand-in send secretary <line>`, which prints the fixture and exits 0, so
the screen shows the line as sent while nothing reaches the secretary:
checks 1 and 2 with the real program.

1. Each press of `act.ask_look` or "Ask to start" (click, Enter or Space
   on the bordered one) sends exactly one message, which the secretary
   receives once (see it in the secretary's terminal, or in the
   conversation panel): "Please look at <task id>." or "Please take up
   <OWNER/NAME>#<N>.". Pressing twice sends twice. `answer.discuss` and
   `range.change` send nothing by themselves: they open a field, whose Send
   sends once (write-first.md).
2. Under the secretary's line the screen then shows what was sent: the
   model's words ("Sent: <the message>") or, with a makiba older than
   makiba #1175, `conv.sent_text: <the message>`. The text matches what
   the secretary received.
3. A send that makiba refuses, with the real `makiba` program. In the
   **machine** list, pick **makiba** for a moment (the machine of Install
   step 4, which step 7 tells you not to keep). The screen says "Settings
   changed: press Refresh to read makiba with them."; press **Refresh**.
   Reading works on that machine, so the screen draws makiba's state and
   its buttons again. Press one send button, for example a ready row's
   "Ask to start" (it opens nothing). A `makiba` run on that machine runs
   inside the base's enclosure and cannot read your key, so makiba refuses
   the send. You should see, under the secretary's line, "Not sent: <the
   message>" in the blocked colour (in makiba's words: "送れませんでした:
   <the message>" in Japanese, or `conv.send_failed: <the message>` with a
   makiba older than makiba #1175), and under it one muted line, makiba's
   refusal, starting with "denied: no valid key". The secretary receives
   nothing: no new message shows in its terminal or in the conversation
   panel. Afterwards pick your own environment again (**wsl**, as in
   Install step 7) and press **Refresh**; a press then sends as in 1.

   The muted line says "exit <code>" when makiba printed nothing, and "the
   run did not complete: …" when the program could not start. To see both,
   use the failing stand-in described after this list. A machine that
   cannot be reached, or a run that times out, is not checked here (an
   unreachable machine also fails the Refresh, so no button is drawn to
   press): `tests/send-detail.test.js` checks those lines under node.
4. Refresh, Tab, Shift-Tab, Left/Right, moving onto the screen with
   `pane.go`, waiting (the timer) and `herdr-app check` send nothing: the
   secretary receives a message only after a press.
5. With makiba #1175's words, the buttons read the model's words in place
   of `answer.discuss`, `answer.discussing` and `range.change`, and the
   secretary's line reads them in place of `conv.sent_only` and
   `conv.sent`.
6. A long failure in the columns' foot (Issue #74).
   - Load: make a stand-in whose send fails with a 400-character line. In
     a WSL terminal, from the top of this repository:

     ```
     cat > ~/makiba-stand-in-long-failure <<EOF
     #!/bin/sh
     if [ "\$1" = send ]; then echo "\$(printf 'a long refusal line %.0s' \$(seq 1 20))" >&2; exit 1; fi
     cat "$PWD/tests/fixtures/model-interface-2-answers-ranges.json"
     EOF
     chmod +x ~/makiba-stand-in-long-failure
     realpath ~/makiba-stand-in-long-failure
     ```

     Type the printed path into **makiba program** and press **Refresh**.
   - Make the screen about 1440 px wide, for three columns (layout.md,
     check 2).
   - Open the project dropdown at the top of the left column and press its
     first entry: "All repositories" in
     makiba's words, and with this recording "not in the model: projects
     heading words ("All repositories"), each project's range, budget and
     state line". The list closes; opened again, that entry is grey and no
     project entry is. (With the
     project "notes" or "loom-screen" picked, the right column shows only
     "95 Issues, not yet approved" and "52 more entries not listed · …",
     with no row to start: those projects have no ready row.)
   - Find: in the right column, under "95 Issues, not yet approved", the
     rows "loom#… · <title> · <size>", each with a button "Ask to start"
     at its right. Press the first row's "Ask to start".
   - See: at the middle column's foot, under the secretary's line,
     `conv.send_failed: <the message>` and under it "a long refusal line
     a long refusal line …" stand in a box about 96 px high. Turn the
     wheel over it: the text moves inside the box to its end. The panel's
     line ("conv.open") stays in view under the box, and the middle column
     above keeps its height.
   - A send that goes through (check 1, with the real `makiba`) shows its
     line with no box.
   - Afterwards remove the stand-in (`rm ~/makiba-stand-in-long-failure`)
     and set **makiba program** back to the full path of `makiba`.

## The failing stand-in

To see the other failed sends of check 3, make a stand-in that prints the
recorded model for `screen model`, and exits 1 without printing anything
for `send`. In a WSL terminal, from the top of this repository:

```
cat > ~/makiba-stand-in-fails <<EOF
#!/bin/sh
if [ "\$1" = send ]; then exit 1; fi
cat "$PWD/tests/fixtures/model-interface-2-answers-ranges.json"
EOF
chmod +x ~/makiba-stand-in-fails
realpath ~/makiba-stand-in-fails
```

The last line prints the stand-in's full path. Then:

- Step a. Type that path into **makiba program**, keep your own
  environment picked in **machine**, and press **Refresh**. You should see
  the recording's cards, ranges and ready rows.
- Step b. Press a ready row's "Ask to start". The send exits 1, so you
  should see `conv.send_failed: <the message>` in the blocked colour (the
  recording carries no words for it), and "exit 1" in a muted line under
  it. Nothing reaches the secretary.
- Step c. Without pressing **Refresh**, remove the stand-in, so the next
  send cannot start:

  ```
  rm ~/makiba-stand-in-fails
  ```

  Then press "Ask to start" again. You should see
  `conv.send_failed: <the message>` again, with a muted line starting
  with "the run did not complete:" and herdr-app's reason.
- Step d. Set **makiba program** back to the full path of `makiba` and
  press **Refresh**.
