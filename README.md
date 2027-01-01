# makiba-screen

The screen of [makiba](https://github.com/suisya-systems/makiba) for the
person who runs it: a herdr-app mod that shows what makiba is doing and what
waits for you, and lets you act on it with a press. It draws the JSON that the
read-only command `makiba screen model` returns.

![The screen on made-up data: counts at the top; projects and views on the left; two questions, a range waiting for approval and the tasks of a range in the middle; Issues ready to start on the right](docs/screenshot/screen.png)

The picture shows made-up data
([how to take it again](docs/screenshot/README.md)).

## What you can do

- **See** the questions that wait for your answer, failures, approved ranges
  and their tasks, one-off tasks, pull requests, pull requests to merge by
  hand, Issues ready to start, and a task's history. Show one repository or
  all of them.
- **Decide**: answer yes or no (with a note), ask for more explanation
  of a question (with a note), approve a range or a merge,
  register a new repository, resume a paused range, mark landings seen.
- **Run**: update or restart makiba, change its settings.
- **Talk**: send the secretary a fixed line ("Ask to start", "Discuss it
  first" with your own words, and so on), open the secretary's terminal below
  or beside the screen, or open a pull request on GitHub.

The words that come from makiba are in the language makiba writes them in.

## It does nothing you did not press

On its own the screen only reads: when it opens, on **Refresh**, every
15 seconds while its window shows, and when an act or a confirmation closes.
A read may take up to 60 seconds. When one does not complete, the screen keeps
the last model it read under a quiet "Could not refresh since …" line, and
shows the error page only after 3 failed reads in a row. It never sends, answers, approves, restarts or updates anything
without your press, and an approval first shows you what you approve. It never
builds a shell line and never types into a terminal.
[What each press runs](docs/presses.md) lists every command.

## Install

You need [herdr-app](https://github.com/herdrdev/herdr-app), makiba with its
base running
([how to start](https://github.com/suisya-systems/makiba/blob/main/docs/start-on-your-own-repository.md);
it runs on Linux, macOS and Windows through WSL, and brings its own
herdr-core) and a copy of this repository.

- **Windows**: the one line below, for the install and for every update.
- **Windows with WSL**: herdr-app on Windows, makiba in WSL; the steps further
  below ("Install step N" in other documents).
- **Linux and macOS**: [their steps](docs/install-linux-macos.md), **untried**
  on a real host.

### Windows: one line

With herdr-app installed and opened once, type this in Windows PowerShell. It
installs the screen, and the same line updates it; neither WSL nor git is
needed:

```
irm https://raw.githubusercontent.com/suisya-systems/makiba-screen/main/install.ps1 | iex
```

It says whether it worked and which commit is installed, in Japanese when the
Windows display language is Japanese, else in English. If it fails, the screen
you had stays in use. After an update, press **Refresh** on the screen; after a
first install, go on at step 5 below (with makiba in WSL, do step 4 first).

The screen from before the last update is kept. To go back to it:

```
& {
  $ErrorActionPreference = 'Stop'
  $a = "$env:USERPROFILE\.config\herdr-app"
  if ($env:HERDR_APP_HOME) { $a = $env:HERDR_APP_HOME }
  $work = "$a\makiba-screen-install"
  $mod = "$a\mods\makiba-screen"
  $kept = "$work\previous"
  if (Test-Path -LiteralPath "$work\previous.next") { $kept = "$work\previous.next" }
  if (-not (Test-Path -LiteralPath "$kept\mod.json")) { "There is no kept screen. Nothing was changed."; return }
  foreach ($old in "$work\back", "$work\undone") {
    if (Test-Path -LiteralPath $old) { Remove-Item -LiteralPath $old -Recurse -Force }
  }
  Copy-Item -LiteralPath $kept -Destination "$work\back" -Recurse
  if (Test-Path -LiteralPath $mod) { [IO.Directory]::Move($mod, "$work\undone") }
  try { [IO.Directory]::Move("$work\back", $mod) }
  catch { [IO.Directory]::Move("$work\undone", $mod); throw }
  "The screen from before is back. Press Refresh on the screen."
}
```

The screen you went back from is then in `makiba-screen-install\undone`.

### Windows with WSL

Before you start, in WSL: note the full path of `makiba`
(`command -v makiba`; herdr-app does not use your login `PATH`), and run
`git clone https://github.com/suisya-systems/makiba-screen` then
`cd makiba-screen`. In Windows PowerShell
(x64 Windows 10 1803 or newer, with `curl` and `tar`):
`irm https://releases.herdr.dev/app/install.ps1 | iex` installs herdr-app.
Open **Herdr** from the Start menu once, then open a new PowerShell window.

**With the script.** In the WSL terminal, from the top of this repository,
`sh install.sh` does steps 1 to 4: it finds your Windows user's herdr-app
folder, copies the mod, runs the check, registers the machine and prints the
full path of `makiba`; then go on at step 5. Where it cannot call
`herdr-app.exe` or `hc.exe` from WSL, it prints the command to run in
PowerShell instead. The script is **untried** on a real host, and so is
calling those Windows programs from WSL. If it finds no folder, or more than
one, give yours: `sh install.sh --app-home "/mnt/c/Users/<user>/.config/herdr-app"`.
The same steps by hand:

1. In the WSL terminal, find your Windows user name with `ls /mnt/c/Users`,
   put it in place of `<user>`, and look into herdr-app's folder. You should
   see `AGENTS.md`, `keys.json` and `mods` (if there is no such folder, the
   name is wrong or herdr-app has not been opened yet):

   ```
   APP_HOME="/mnt/c/Users/<user>/.config/herdr-app"
   ls "$APP_HOME"
   ```

2. Copy the mod, from the top of this repository; the folder must keep the
   name `makiba-screen`. The last line shows `mod.json` and `main.js`:

   ```
   mkdir -p "$APP_HOME/mods/makiba-screen"
   cp -R makiba-screen/. "$APP_HOME/mods/makiba-screen/"
   ls "$APP_HOME/mods/makiba-screen"
   ```

3. Check the mod, in PowerShell. You should see no error and `0` (the check
   sends nothing):

   ```
   herdr-app.exe check "$env:USERPROFILE\.config\herdr-app\mods\makiba-screen"
   echo $LASTEXITCODE
   ```

4. Register makiba's session as a herdr machine, once, in PowerShell. This
   lets the screen show the secretary's terminal:

   ```
   hc.exe machine add wsl --name makiba --session makiba
   hc.exe machine ls
   ```

   You should see `makiba` (target `wsl`, session `makiba`); skip `add` if it
   was already listed. The list should also have a machine `wsl` for your own
   WSL; if not, run `hc.exe machine add wsl` first.

5. Open the screen: **Ctrl+Shift+P**, type `makiba screen`, choose
   **makiba screen**. It opens in a tab of its own, with **Refresh** and
   **Settings** buttons; three columns need a window about 1440 px wide.
6. Press **Settings** and type the full path of `makiba` into **makiba
   program** (under **Other settings** when the dialog shows that).
7. In the **machine** list pick your own environment (**wsl**) and leave
   **prefix** empty. Do not pick **makiba**: a `makiba` run there is inside the
   base's enclosure, cannot read your key, and makiba refuses every send
   ("denied: no valid key"). The secretary's terminal is still found.
8. Close the dialog and press **Refresh**. You should see "Loading…", then
   makiba's counts and the **Secretary** card, not "Could not read makiba
   screen model". The settings are remembered.

To update: in Windows PowerShell, [the one line](#windows-one-line); or from
WSL, `git pull`, then `sh install.sh` again, or by hand step 2 again (set
`APP_HOME` as in step 1 in a new terminal) and step 3. herdr-app reloads the
mod; press **Refresh**.

## Use

Open the screen from the command palette. Press a button with a click, or
move with the keys and press Enter or Space. An approval, an answer, a restart
or an update asks once more before it runs. If the screen says it cannot read
makiba, check **makiba program** and **machine** in **Settings** (under **Other
settings** when the dialog shows that), then press
**Refresh**.

## Host checks

After installing, check what only you can check: that the screen shows
makiba's state truly and does nothing on its own. Go through every part's file
in [`docs/host-checks/`](docs/host-checks/README.md).

## Development

[File layout](docs/layout.md), [reference files](reference/README.md). CI runs
these on pull requests and pushes to main; no dependency is installed:

```
git ls-files -z '*.js' | xargs -0 -r -n1 node --check
node --test "tests/*.test.js"
```

To show a proposed look, make a picture of a card from the screen's own
code: [the preview](docs/preview.md).

## License

makiba-screen is under the MIT License: see [`LICENSE`](LICENSE).

The herdr-app and gpui-shell files carried in `reference/herdr-app/` are not
under it. They keep their own licence, the Apache License 2.0: the text is in
[`reference/herdr-app/LICENSE`](reference/herdr-app/LICENSE), and
`reference/herdr-app/manifest.json` says where each file comes from and whom
it is attributed to.
