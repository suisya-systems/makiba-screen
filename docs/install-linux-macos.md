# Install on Linux and macOS

herdr-app and makiba on the same computer. What you need besides is in the
[README's Install](../README.md#install). herdr-app is offered for Linux
(x86-64 and ARM64; it needs a desktop session and a working Vulkan driver),
macOS (Apple silicon; on an Intel Mac you build it from source) and x64
Windows; get it from <https://github.com/herdrdev/herdr-app>. The install
commands below are the ones its README gave on 2026-12-09; if they differ
there now, follow its README.

**Untried**: these steps come from herdr-app's documents and from this
screen's code, and nobody has yet followed them on a real Linux or macOS
host. herdr-app and makiba run on the same computer, and every command is
typed in a terminal there. herdr-app keeps its files in
`~/.config/herdr-app`.

Before you start, you need:

- herdr-app installed and opened at least once, so its folder
  `~/.config/herdr-app` exists. To install it on Linux or on a Mac with
  Apple silicon (for an Intel Mac, see the end of this item):

  ```
  curl -fsSL https://releases.herdr.dev/app/install.sh | sh
  ```

  The installer adds Herdr to your apps and puts the `herdr-app` command in
  `~/.local/bin`; add that folder to your `PATH` if the installer asks. On
  macOS the app is then in `~/Applications/Herdr.app`. On Apple silicon you
  can instead drag Herdr from
  <https://releases.herdr.dev/app/Herdr.dmg> to Applications, or run
  `brew install --cask herdr-app`; open the installed app (not the copy on
  the disk image) once, and it makes `~/.local/bin/herdr-app`. On an Intel
  Mac, build herdr-app from source as its repository says;
- makiba installed, with its base running;
- `git`.

Then:

1. Get this repository and go into it:

   ```
   git clone https://github.com/suisya-systems/makiba-screen
   cd makiba-screen
   ```

   **With the script**: `sh install.sh`, from the top of this repository,
   does steps 2 to 4 (copy, check, the path of `makiba`); then go on at step 5.
   It stops, changing nothing, when herdr-app's folder is not there, and where
   it finds no `herdr-app` program it prints the check for you to run. It is
   **untried** on a real Linux or macOS host. Steps 2 to 4 are the same by
   hand:

2. Copy the mod into herdr-app's `mods` folder, from the top of this
   repository:

   ```
   APP_HOME="$HOME/.config/herdr-app"
   ls "$APP_HOME"
   ```

   You should see herdr-app's files, among them `AGENTS.md` and `keys.json`.
   If `ls` says "No such file or directory", open herdr-app once and try
   again. Then:

   ```
   mkdir -p "$APP_HOME/mods/makiba-screen"
   cp -R makiba-screen/. "$APP_HOME/mods/makiba-screen/"
   ls "$APP_HOME/mods/makiba-screen"
   ```

   You should see `mod.json`, `main.js` and the other `.js` files. The
   folder must keep the name `makiba-screen`.

3. Check that herdr-app accepts the mod:

   ```
   "$HOME/.local/bin/herdr-app" check "$HOME/.config/herdr-app/mods/makiba-screen"
   echo $?
   ```

   You should see no error and `0` on the last line. The mod sends nothing
   during the check.

4. Find the full path of the `makiba` program, and keep it for step 6:

   ```
   command -v makiba
   ```

5. Open the screen in herdr-app: press **Ctrl+Shift+P** (**Cmd+Shift+P** on
   macOS) to open the command palette, type `makiba screen` and choose the
   entry **makiba screen**. You should see the screen open in a new tab of
   its own, with a **Refresh** and a **Settings** button.

6. Tell the screen where makiba is: press **Settings** (then **Other
   settings** when the dialog shows that), type the full path
   from step 4 into the **makiba program** field (a bare `makiba` may not be found), leave the
   **prefix** field empty, and for **machine** pick **this computer**.

7. Close the dialog and press **Refresh**. You should see "Loading…", then
   makiba's counts and the **Secretary** card, not "Could not read makiba screen
   model". The screen remembers these settings the next time it opens.

The conversation panel (the secretary's terminal below or beside the screen) needs
herdr-app to list the terminals of makiba's herdr-core session. How to set
that up on Linux or macOS is not established yet, so there is no step for it
here: while herdr-app does not list the secretary's terminal, the screen
shows no button to open the conversation.

To update the screen to a newer copy of this repository, run `git pull` in
your copy, then `sh install.sh` again, or by hand steps 2 and 3 again (in a
new terminal, step 2's `APP_HOME=` line first).
