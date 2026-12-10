# Install

That herdr-app accepts the mod and opens it (the README's Install steps).
Checks 1 to 4 are on Windows with WSL. Checks 5 to 10 are on Linux and on
macOS, whose steps are untried: go through them on each system you have,
following [the Linux and macOS steps](../install-linux-macos.md) from their
start, and note any line that does not work as written.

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
4. On a Windows account without herdr-app (or on another one), the README's
   Windows PowerShell install line installs it, **Herdr** is in the Start
   menu, and in a new PowerShell window `herdr-app.exe` is found. Note
   whether `hc.exe`, which step 4 needs, is found too. In WSL, the `git
   clone` and `cd` lines give a folder that holds `makiba-screen/mod.json`.
5. Those steps' way of installing herdr-app works: the install line (on
   Apple silicon also, if you want to try them, the disk image or
   Homebrew), Herdr opens, and afterwards `ls ~/.local/bin/herdr-app` and
   `ls ~/.config/herdr-app/AGENTS.md ~/.config/herdr-app/keys.json` find the
   files.
6. Linux and macOS steps 1 and 2: the clone succeeds and the last `ls` shows
   `mod.json` and `main.js`.
7. Step 3 prints no error and `0`.
8. Step 5: Ctrl+Shift+P (Cmd+Shift+P on macOS), then **makiba screen**,
   opens the screen in a new tab with **Refresh** and **Settings**; a press of
   **Settings** shows (under **Other settings** when it is there) **makiba
   program**, **prefix** and the **machine**
   buttons (**this computer** among them).
9. Steps 6 and 7 with makiba's base running: **Refresh** shows makiba's counts
   and the **Secretary** card. Close the screen's tab and open it again: the
   settings are still there.
10. With the secretary running, write down what stands under the secretary's
    line (a button to open the conversation, or none) and what `hc machine
    ls` lists. This is what is not established for the conversation panel.
