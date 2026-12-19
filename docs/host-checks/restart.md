# Restarting makiba

The way to restart makiba beside the binary_replaced fault: the line to
type in a login shell (Issue #48) and the Restart control that runs
`makiba restart` on the person's press (Issue #75). For checks 1, 2 and 4
to 9, use the stand-in (stand-in.md) with
`tests/fixtures/model-interface-2-org-fault.json`: its one fault of the
whole organization is binary_replaced ("runs a copy other than the one
installed"). For checks 4 to 9 the stand-in must also answer `restart`;
make it an executable file `/abs/path/stand-in-restart` holding

```
#!/bin/sh
case "$1" in
  restart) echo "makibad: restarted onto /stand-in"; exit 0 ;;
  *) cat /abs/path/makiba-screen/tests/fixtures/model-interface-2-org-fault.json ;;
esac
```

and, for check 8, a second one `/abs/path/stand-in-restart-fails` with the
`restart)` line replaced by

```
  restart) echo "makibad cannot restart: the path it was started from is not known" >&2; exit 1 ;;
```

and, for check 9, a third one `/abs/path/stand-in-restart-slow` with the
`restart)` line replaced by

```
  restart) sleep 130; exit 0 ;;
```

Type the stand-in's absolute path into **makiba program**, leave
**prefix** empty and pick the **wsl** machine. Checks 3, 10 and 11 use the
real `makiba` program. makiba refuses `makiba down` and `makiba up` from
herdr-app (herdr-core sets HC_SCOPE in what it runs), so those two stay in
the person's login shell; `makiba restart` (makiba#1228) is the one the
screen runs.

1. In the band of the whole organization, under the row "runs a copy other
   than the one installed", a quiet line reads "To restart, type in your
   login shell: makiba down, then makiba up", and under it, at the
   right, a **Restart** button. The line itself is text: a click on it does nothing. No
   other row has the line or the button.
2. With a model whose band has no binary_replaced row (set the program back
   to the real `makiba` with no fault, or use the stand-in with
   `tests/fixtures/model-interface-2.json`), neither the line nor the
   Restart button is shown.
3. With the real `makiba` program: in your login shell (a terminal outside
   herdr-app, for example a WSL tab of Windows Terminal), type
   `makiba down`, then press Refresh on the screen. While makiba is down
   the screen shows its usual read error (the message and
   "interface 2 or 3 · ran: ..."), and no band. Type `makiba up`, press
   Refresh again: the screen reads the model, and after a restart onto the
   installed binary the binary_replaced row and the line under it are gone.
4. With `stand-in-restart`, press Refresh, then click **Restart**. The
   Restart button goes away; under the hint a new line reads "Restart
   makibad onto the installed binary; the runs and terminals are kept.",
   followed by **Cancel**, then **Restart now**. Nothing has run yet: the
   centre's foot shows no "Restarted makibad" line.
5. Click **Cancel**. The confirmation line goes away and the Restart button
   is back. Nothing ran: no "Restarted makibad" line in the foot.
6. Press **Tab** until the bold border is on **Restart**, press **Enter**:
   the confirmation opens and the border is on **Cancel**. Press **Enter**
   again: the confirmation closes and nothing runs (a doubled Enter
   cancels).
7. Click **Restart**, then **Restart now**. For a moment the line under the
   hint reads "Restarting makibad…" with no button; then the screen reads
   the model once, in place (no "Loading…": Issue #104, reread.md) and the centre's
   foot, under the secretary's line, reads "Restarted makibad onto the
   installed binary." in the quiet colour (the stand-in's own line
   "makibad: restarted onto /stand-in" is not shown, Issue #118). The band and its
   Restart button are still there (the stand-in still prints the fault).
   Pressing **Refresh** keeps the "Restarted makibad" line and runs nothing; only
   a new Restart, Restart now runs it again.
8. With `stand-in-restart-fails`: Restart, then Restart now. The foot reads
   "Restart failed: makibad cannot restart: the path it was started from is
   not known" in the blocked colour, and the Restart button is back under
   the hint. Nothing runs again by itself (wait a minute: the line stays the
   same and no new "Restarting makibad…" appears).
9. With `stand-in-restart-slow`: Restart, then Restart now. "Restarting
   makibad…" stays and no Restart button is drawn; pressing Refresh meanwhile
   reads the model and still shows "Restarting makibad…". After about 120 s
   the foot reads "Restart failed: the run did not complete: …" and the
   Restart button is back; it is not run a second time.
10. With the real `makiba` program on the **wsl** machine, after installing a
    newer makiba than the running makibad (so the band shows the
    binary_replaced row): Restart, then Restart now. Within a minute the
    foot reads "Restarted makibad onto the installed binary." (none of
    makiba's own output), not a refusal naming HC_SCOPE, and
    the screen reads the model once: the binary_replaced row and the hint
    are gone. If makibad is still starting, the screen shows its usual read
    error with the "Restarted makibad" line under it; press Refresh.
11. With the real `makiba` program and the **makiba** machine picked (where
    the person key cannot be read): Restart, then Restart now. The foot
    reads "Restart failed: " followed by makiba's refusal (starting with
    "denied: no valid key"), and the top line's "updated … ago" keeps
    counting from before: makibad was not restarted. Pick **wsl** again
    afterwards.
12. When the outcome line ends (Issue #121). After check 7 (the stand-in
    still prints the fault), wait two minutes and press **Refresh**: the
    "Restarted makibad onto the installed binary." line is still there,
    since the binary_replaced row is still drawn. After check 8, likewise:
    the "Restart failed: …" line is still there. After check 10 (the row
    is gone after the read the restart owes), press **Refresh** once more,
    or wait two minutes: the "Restarted makibad" line is gone and nothing
    ran; if makibad was still starting, the line stays beside the read
    error until a read of the model succeeds without the row.
13. Putting a failure line away (Issue #125). With
    `stand-in-restart-fails`, in one column and then in three columns:
    Restart, then Restart now. In the foot, right under "Restart failed: …",
    an outlined **Dismiss** button stands at the right. Click it: the line
    and the button are gone, the band keeps its **Restart** button and
    nothing runs or reloads. Then the case beside a read error: make a copy
    of that file, `/abs/path/stand-in-restart-breaks`, holding

    ```
    #!/bin/sh
    case "$1" in
      restart) touch /abs/path/restart-broke; echo "makibad cannot restart" >&2; exit 1 ;;
      *) if [ -e /abs/path/restart-broke ]; then echo "makibad is down" >&2; exit 1; fi
         cat /abs/path/makiba-screen/tests/fixtures/model-interface-2-org-fault.json ;;
    esac
    ```

    Remove `/abs/path/restart-broke`, press **Refresh**, then Restart,
    Restart now. The screen shows its read error with "Restart failed:
    makibad cannot restart" under it and **Dismiss** under that line. Click
    **Dismiss**: the line and the button are gone and the read error stays.
    Remove `/abs/path/restart-broke`.
