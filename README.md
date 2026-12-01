# makiba-screen

The person's screen for makiba: a herdr-app mod that runs the read-only verb
`makiba screen model` and draws the JSON it returns.

The screen is read-only. It runs only `makiba screen model` with a constant
argument vector, never builds a shell line, and never types into a terminal.

## Layout

- `makiba-screen/` — the mod folder (the mod's name is `makiba-screen`):
  - `mod.json` — where the panel opens and its palette entry;
  - `main.js` — the view;
  - `answer.js` — reading and checking the verb's answer, plain JavaScript with
    no herdr-app import (tested under node).
- `tests/` — `node --test` tests of `answer.js`, with fixtures.

## Install

herdr-app runs on the host, outside makiba's sandbox; only the person can
install and try the mod.

1. Copy the folder `makiba-screen/` of this repository to
   `<app home>/mods/makiba-screen/` (the folder name must stay
   `makiba-screen`; `mod.json` names it in its palette entry).
2. Run `herdr-app check <app home>/mods/makiba-screen`. It must exit 0. The
   mod runs nothing during the check.
3. Open the panel from the palette ("makiba screen") beside the secretary's
   terminal.
4. In the panel, set **makiba program** to the absolute path of the `makiba`
   program (herdr runs a program without the person's login `PATH`, so a bare
   `makiba` is refused; makiba's runbook herdr-app.md section 4.1).
5. The way to the base: pick the **machine** the base runs on ("this
   computer" when it is local), and, when the base is reached through a
   program such as WSL, set **prefix** to a JSON array, for example
   `["wsl.exe", "-e"]`. The run is then `wsl.exe -e <makiba program> screen model`.
6. Press **Refresh**. The settings are kept in the panel's local storage.

## What only the person can check

On the host, with the mod installed as above:

1. `herdr-app check <app home>/mods/makiba-screen` exits 0.
2. The panel opens from the palette; `main.js` loads `answer.js` (a load error
   would show no panel).
3. With the makiba program empty or relative, the panel shows "Could not read
   makiba screen model" and why, and runs nothing.
4. With the right program, the panel shows the `top` entries as
   `key: value` (the counts, where they are, whether makibad answers) and the
   other eleven parts as "— not drawn yet".
5. Refresh shows "Loading…" (the earlier data disappears) and then the new
   answer; pressing it again while a run is out starts no second run.
6. A wrong program path, an unreachable machine or a stopped base shows an
   error with "Ran: …" and no model data.
7. After closing and reopening the panel, the program, prefix and machine are
   still set.

## Checks

```
git ls-files -z '*.js' | xargs -0 -r -n1 node --check
node --test "tests/*.test.js"
```

CI (`.github/workflows/ci.yml`) runs both on pull requests and pushes to
main. No dependency is installed.
