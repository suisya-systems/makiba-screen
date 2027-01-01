# Install

That herdr-app accepts the mod and opens it (the README's Install steps).
Checks 1 to 4 are on Windows with WSL. Checks 5 to 10 are on Linux and on
macOS, whose steps are untried: go through them on each system you have,
following [the Linux and macOS steps](../install-linux-macos.md) from their
start, and note any line that does not work as written. Checks 11 to 15 are
the install script `install.sh` on macOS, and checks 16 to 21 the script on
Windows with WSL; run them from the top of this repository. Checks 22 to 29
are the README's one line for Windows.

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
11. macOS, with herdr-app opened once: `sh install.sh` ends without an error,
    says herdr-app's folder is `~/.config/herdr-app` (written out in full),
    that it copied the mod and that the mod check passed.
    `diff -r makiba-screen ~/.config/herdr-app/mods/makiba-screen` shows no
    file that differs (a file only herdr-app wrote there may be listed). The
    makiba path it prints is the one `command -v makiba` prints.
12. macOS: open the screen as the lines the script printed say. It opens and
    **Refresh** shows makiba's counts.
13. macOS: `echo '// older' >> ~/.config/herdr-app/mods/makiba-screen/main.js`,
    then `sh install.sh` again: it ends without an error and the `diff` of
    check 11 no longer shows `main.js`.
14. macOS: `HOME="$(mktemp -d)" sh install.sh` says herdr-app's folder is not
    there and that nothing was changed, and `echo $?` right after it prints
    `1`.
15. macOS: that a failing check is noticed:
    `d="$(mktemp -d)" && cp -R makiba-screen "$d/" && echo '(' >> "$d/makiba-screen/main.js"`,
    then `~/.local/bin/herdr-app check "$d/makiba-screen"; echo $?` prints an
    error and a number other than `0`.
16. WSL: `sh install.sh` names your Windows user's
    `.config/herdr-app` folder, copies the mod and either says the mod check
    passed or prints the `herdr-app.exe check` command. Note which, and any
    output of `herdr-app.exe` itself.
17. WSL: run the printed command, or check 1's, in Windows PowerShell: no
    error, as the script said.
18. WSL: the script either lists herdr's machines, with `makiba` (target
    `wsl`, session `makiba`), or prints the `hc.exe` commands. Note which. If
    it listed them, copy the lines as they stand.
19. WSL: `sh install.sh` a second time. It says the machine makiba is already
    listed (when check 18 listed the machines), and `hc.exe machine ls` shows
    `makiba` once.
20. WSL: that a failing check is noticed:
    `d="$(mktemp -d -p /mnt/c/Users/Public)" && cp -R makiba-screen "$d/" && echo '(' >> "$d/makiba-screen/main.js"`,
    then `herdr-app.exe check "$(wslpath -w "$d/makiba-screen")"; echo $?`
    prints a number other than `0`. Then remove that folder (`echo "$d"` names
    it).
21. WSL: open the screen as the lines the script printed say, and **Refresh**
    shows makiba's counts and the **Secretary** card.
22. Windows, with the screen installed and herdr-app running with it open: the
    README's one line (`install.ps1`) says the screen is updated and names a
    commit (CI has only a stand-in for herdr-app, so this shows that
    `herdr-app.exe check` takes the downloaded folder and that Windows lets the
    mod's folder be swapped while herdr-app runs). herdr-app shows the new
    screen after **Refresh**, and what **Settings** holds is still there.
23. Windows: the same line again says the screen is already the newest. Note
    it if it says updated instead, and which files are in
    `%USERPROFILE%\.config\herdr-app\mods\makiba-screen`.
24. Windows without WSL or git, on an account where the screen is not there:
    the line installs it, and it opens from the command palette.
25. Windows with Japanese as the display language: the line's sentences read
    as Japanese, none as `?` or as wrong characters.
26. Windows: `$s = irm` with the line's address, then disconnect the network,
    then `iex $s`: it says the screen was not updated and why, and the screen
    still opens as before. (With the network off from the start, PowerShell
    itself fails to get the script and changes nothing.)
27. Optional, PowerShell 7 (CI runs the line in Windows PowerShell 5.1 only):
    the line says the same there.
28. Windows: a window closed in the middle of an update. With herdr-app
    closed, move `mods\makiba-screen` to `makiba-screen-install\previous.next`
    (both in herdr-app's folder), then type the line: it ends well, the screen
    is in `mods` again and `previous.next` is gone.
29. Windows: type the line in two PowerShell windows at once: the second says
    that another window is installing or updating the screen, and that it
    changed nothing (CI shows this with a stand-in for herdr-app).
