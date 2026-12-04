# Restarting makiba

The way to restart makiba beside the binary_replaced fault (Issue #48). For
checks 1 and 2, use the stand-in (stand-in.md) with
`tests/fixtures/model-interface-2-org-fault.json`: its one fault of the
whole organization is binary_replaced ("runs a copy other than the one
installed"). Check 3 uses the real `makiba` program. The screen runs
nothing for a restart: makiba refuses `makiba down` and `makiba up` from
herdr-app (herdr-core sets HC_SCOPE in what it runs), so the person types
them in their own login shell.

1. In the band of the whole organization, under the row "runs a copy other
   than the one installed", a quiet line reads "To restart, type in your
   login shell: makiba down, then makiba up". It is text, not a control:
   Tab, Enter or a click on it does nothing, and no other row has it.
2. With a model whose band has no binary_replaced row (set the program back
   to the real `makiba` with no fault, or use the stand-in with
   `tests/fixtures/model-interface-2.json`), the line is not shown.
3. With the real `makiba` program: in your login shell (a terminal outside
   herdr-app, for example a WSL tab of Windows Terminal), type
   `makiba down`, then press Refresh on the screen. While makiba is down
   the screen shows its usual read error (the message and "Ran: ..."), and
   no band. Type `makiba up`, press Refresh again: the screen reads the
   model, and after a restart onto the installed binary the
   binary_replaced row and the line under it are gone.
