// Tests of the install and update script (Issue #210): install.sh finds
// herdr-app's folder, copies the mod, runs herdr-app's mod check, registers
// makiba's herdr machine with WSL, and prints makiba's full path with the
// steps left to the person. It runs here against made-up home folders, with
// stand-ins for uname, wslpath, makiba, herdr-app and hc: PATH holds only
// them and the system's tools, so no real herdr-app is called.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const script = join(root, "install.sh");
const mod = join(root, "makiba-screen");

const put = (path, body) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `#!/bin/sh\n${body}\n`);
  chmodSync(path, 0o755);
};

// A made-up computer: a home, a folder of stand-ins on PATH, and the file the
// stand-ins record their calls in.
function computer(t, { system = "Linux", release = "6.1.0-generic" } = {}) {
  const base = mkdtempSync(join(tmpdir(), "install-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const home = join(base, "home");
  const bin = join(base, "bin");
  const calls = join(base, "calls");
  mkdirSync(home, { recursive: true });
  put(join(bin, "uname"), `case $1 in -r) echo '${release}' ;; *) echo '${system}' ;; esac`);
  put(join(bin, "makiba"), "exit 0");
  const record = (name) => `printf '%s' ${name} >> '${calls}'; for a in "$@"; do printf ' [%s]' "$a" >> '${calls}'; done; echo >> '${calls}'`;
  return {
    base,
    home,
    bin,
    stand: (name, body = "exit 0", path = join(bin, name)) => put(path, `${record(name)}\n${body}`),
    calls: () => (existsSync(calls) ? readFileSync(calls, "utf8").split("\n").filter(Boolean) : []),
    run: (...args) => {
      const r = spawnSync("sh", [script, ...args], {
        encoding: "utf8",
        env: { HOME: home, PATH: `${bin}:/usr/bin:/bin` },
        timeout: 60000,
      });
      return { status: r.status, out: r.stdout + r.stderr };
    },
  };
}

// A made-up computer with WSL: the Windows users' folder is under `base`, and
// the wslpath stand-in maps C:\Users to it.
function wsl(t, users = ["Example User"]) {
  const pc = computer(t, { release: "5.15.1-microsoft-standard-WSL2" });
  const root = join(pc.base, "c", "Users");
  for (const name of ["Public", "Default"]) mkdirSync(join(root, name), { recursive: true });
  for (const name of users) mkdirSync(join(root, name, ".config", "herdr-app"), { recursive: true });
  put(join(pc.bin, "wslpath"), `case $1 in -u) echo '${root}' ;; -w) printf 'W:%s\\n' "$2" ;; esac`);
  const appHome = (name) => join(root, name, ".config", "herdr-app");
  return { ...pc, users: root, appHome };
}

const files = (dir) => readdirSync(dir).sort();
function assertCopied(dest) {
  assert.deepEqual(files(dest), files(mod));
  for (const f of files(mod)) assert.deepEqual(readFileSync(join(dest, f)), readFileSync(join(mod, f)), f);
}
const everything = (dir) => readdirSync(dir, { recursive: true }).sort();

test("Linux: copies the mod, runs the mod check and prints makiba's path and the steps left", (t) => {
  const pc = computer(t);
  pc.stand("herdr-app");
  const appHome = join(pc.home, ".config", "herdr-app");
  mkdirSync(appHome, { recursive: true });
  const { status, out } = pc.run();
  const dest = join(appHome, "mods", "makiba-screen");
  assert.equal(status, 0, out);
  assertCopied(dest);
  assert.deepEqual(pc.calls(), [`herdr-app [check] [${dest}]`]);
  assert.ok(out.includes(join(pc.bin, "makiba")), out);
  assert.match(out, /Ctrl\+Shift\+P/);
  assert.match(out, /makiba program/);
  assert.match(out, /this computer/);
});

test("running it again updates the mod", (t) => {
  const pc = computer(t);
  pc.stand("herdr-app");
  const dest = join(pc.home, ".config", "herdr-app", "mods", "makiba-screen");
  mkdirSync(dest, { recursive: true });
  assert.equal(pc.run().status, 0);
  writeFileSync(join(dest, "main.js"), "an older copy\n");
  const { status, out } = pc.run();
  assert.equal(status, 0, out);
  assertCopied(dest);
});

test("macOS: calls herdr-app from ~/.local/bin when it is not on PATH", (t) => {
  const pc = computer(t, { system: "Darwin", release: "25.0.0" });
  pc.stand("herdr-app", "exit 0", join(pc.home, ".local", "bin", "herdr-app"));
  mkdirSync(join(pc.home, ".config", "herdr-app"), { recursive: true });
  const { status, out } = pc.run();
  const dest = join(pc.home, ".config", "herdr-app", "mods", "makiba-screen");
  assert.equal(status, 0, out);
  assertCopied(dest);
  assert.deepEqual(pc.calls(), [`herdr-app [check] [${dest}]`]);
  assert.match(out, /Cmd\+Shift\+P/);
});

test("without herdr-app's folder it says so and changes nothing", (t) => {
  const pc = computer(t);
  pc.stand("herdr-app");
  const { status, out } = pc.run();
  assert.notEqual(status, 0, out);
  assert.match(out, /herdr-app's folder is not there/);
  assert.match(out, /Nothing was changed/);
  assert.deepEqual(everything(pc.home), []);
  assert.deepEqual(pc.calls(), []);
});

test("without a herdr-app program it prints the check to run", (t) => {
  const pc = computer(t);
  mkdirSync(join(pc.home, ".config", "herdr-app"), { recursive: true });
  const { status, out } = pc.run();
  assert.equal(status, 0, out);
  assert.match(out, /check was not run/);
  assert.match(out, /herdr-app" check '.*mods\/makiba-screen'/);
});

test("a mod check that fails ends the run with an error", (t) => {
  const pc = computer(t);
  pc.stand("herdr-app", "echo 'main.js: broken' >&2; exit 3");
  mkdirSync(join(pc.home, ".config", "herdr-app"), { recursive: true });
  const { status, out } = pc.run();
  assert.equal(status, 1, out);
  assert.match(out, /main\.js: broken/);
  assert.match(out, /did not pass/);
});

test("WSL: finds the Windows user's folder, checks with a Windows path and registers the machine once", (t) => {
  const pc = wsl(t);
  const listed = join(pc.base, "listed");
  pc.stand("herdr-app.exe");
  pc.stand("hc.exe", `case $2 in
ls) printf 'NAME TARGET SESSION\\r\\nwsl wsl -\\r\\n'; [ ! -f '${listed}' ] || printf 'makiba wsl makiba\\r\\n' ;;
add) : > '${listed}' ;;
esac`);
  const dest = join(pc.appHome("Example User"), "mods", "makiba-screen");
  const first = pc.run();
  assert.equal(first.status, 0, first.out);
  assertCopied(dest);
  assert.deepEqual(pc.calls(), [
    `herdr-app.exe [check] [W:${dest}]`,
    "hc.exe [machine] [ls]",
    "hc.exe [machine] [add] [wsl] [--name] [makiba] [--session] [makiba]",
    "hc.exe [machine] [ls]",
  ]);
  assert.match(first.out, /not makiba/);
  const second = pc.run();
  assert.equal(second.status, 0, second.out);
  assert.match(second.out, /already listed/);
  assert.equal(pc.calls().filter((c) => c.includes("[add]")).length, 1);
});

test("WSL: where Windows programs cannot be called it prints their commands", (t) => {
  const pc = wsl(t, ["O'Brien"]);
  const { status, out } = pc.run();
  const dest = join(pc.appHome("O'Brien"), "mods", "makiba-screen");
  assert.equal(status, 0, out);
  assertCopied(dest);
  assert.ok(out.includes(`herdr-app.exe check 'W:${dest.replace("'", "''")}'`), out);
  assert.ok(out.includes("hc.exe machine add wsl --name makiba --session makiba"), out);
});

test("WSL: with no or two herdr-app folders it changes nothing; --app-home picks one", (t) => {
  const none = wsl(t, []);
  const without = none.run();
  assert.notEqual(without.status, 0, without.out);
  assert.match(without.out, /Nothing was changed/);
  assert.deepEqual(everything(none.users), ["Default", "Public"]);

  const two = wsl(t, ["one", "two"]);
  const before = everything(two.users);
  const both = two.run();
  assert.notEqual(both.status, 0, both.out);
  assert.match(both.out, /--app-home/);
  assert.deepEqual(everything(two.users), before);

  const picked = two.run("--app-home", two.appHome("two"));
  assert.equal(picked.status, 0, picked.out);
  assertCopied(join(two.appHome("two"), "mods", "makiba-screen"));
  assert.ok(!existsSync(join(two.appHome("one"), "mods")));
});

test("the README and the Linux and macOS steps name the script", () => {
  for (const name of ["README.md", "docs/install-linux-macos.md"]) {
    assert.match(readFileSync(join(root, name), "utf8"), /\bsh install\.sh\b/, name);
  }
});
