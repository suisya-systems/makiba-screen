# Install

That herdr-app accepts the mod and opens it (the README's Install steps).

1. Install step 3 (`herdr-app.exe check` on
   `%USERPROFILE%\.config\herdr-app\mods\makiba-screen`, in Windows
   PowerShell) prints no error and `$LASTEXITCODE` is 0.
2. The screen opens from the command palette as Install step 5 says:
   Ctrl+Shift+P, then the entry **makiba screen**, and it opens in a new
   tab of its own, across the tab's whole width (Issue #62), not as a split
   beside the current pane. `main.js` loads `answer.js` (a load error would
   show no panel).
3. After the mod is copied in and herdr-app is restarted, herdr-app shows
   no makiba screen by itself (no fixed panel at the window's right):
   `mod.json` says `"place": "none"`. The screen appears only where the
   palette opens it.
