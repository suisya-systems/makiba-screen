// Tests of the Windows install and update line (Issue #284): install.ps1, got
// with `irm` from a server on this machine and run with `iex`, as the line a
// person types does, in Windows PowerShell 5.1. The server sends the header
// raw.githubusercontent.com is taken to send, so the Japanese sentences come
// the way they would. The screen comes from a made-up zip on disk
// (MAKIBA_SCREEN_SOURCE) and herdr-app.exe is a stand-in compiled here: a
// program of the Windows subsystem, which PowerShell does not wait for by
// itself, that takes a while and then ends with the code the case asks for.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const script = join(root, "install.ps1");
const systemRoot = process.env.SystemRoot ?? "C:\\Windows";
const powershellDir = join(systemRoot, "System32", "WindowsPowerShell", "v1.0");
const powershell = join(powershellDir, "powershell.exe");
const commit = "0123456789abcdef0123456789abcdef01234567";
const line = "irm https://raw.githubusercontent.com/suisya-systems/makiba-screen/main/install.ps1 | iex";

const quote = (text) => `'${text.replaceAll("'", "''")}'`;
const put = (path, body) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
};
const words = (text) => text.replace(/\s+/g, " ");
// Not spawnSync: the server in this process has to answer `irm` meanwhile.
const ps = (command, env = process.env) =>
  new Promise((resolve) => {
    execFile(
      powershell,
      ["-NoProfile", "-NonInteractive", "-Command", command],
      { encoding: "utf8", env, timeout: 120000 },
      (error, stdout, stderr) => resolve({ status: error ? error.code : 0, out: words(`${stdout}${stderr}`) }),
    );
  });

const standIn = `using System;
using System.IO;
using System.Threading;

public static class StandIn {
  static string Env(string name) { return Environment.GetEnvironmentVariable(name); }
  public static int Main(string[] args) {
    string folder = args.Length > 1 ? args[1] : "";
    string installed = Env("STANDIN_INSTALLED");
    string before = File.Exists(installed) ? File.ReadAllText(installed).Trim() : "none";
    string files = File.ReadAllText(Path.Combine(folder, "main.js")).Trim();
    Thread.Sleep(3000);
    File.AppendAllText(Env("STANDIN_LOG"),
      args[0] + "\\n" + folder + "\\n" + before + "\\n" + files + "\\nended\\n");
    int code = int.Parse(Env("STANDIN_EXIT"));
    if (code != 0) Console.Error.WriteLine("stand-in: main.js is broken");
    if (Env("STANDIN_REMOVE") == "1") Directory.Delete(folder, true);
    return code;
  }
}
`;

let shared;
let program;
let source;
let server;
let address;
before(async () => {
  shared = mkdtempSync(join(tmpdir(), "install-ps1-"));
  put(join(shared, "standin.cs"), standIn);
  program = join(shared, "bin");
  mkdirSync(program);
  const built = await ps(
    `Add-Type -TypeDefinition (Get-Content -Raw -LiteralPath ${quote(join(shared, "standin.cs"))}) ` +
      `-OutputAssembly ${quote(join(program, "herdr-app.exe"))} -OutputType WindowsApplication`,
  );
  assert.ok(existsSync(join(program, "herdr-app.exe")), built.out);

  source = join(shared, "source");
  const top = join(shared, `makiba-screen-${commit}`);
  put(join(top, "makiba-screen", "mod.json"), "{}\n");
  put(join(top, "makiba-screen", "main.js"), "new\n");
  put(join(top, "makiba-screen", "added.js"), "added\n");
  put(join(top, "README.md"), "made up\n");
  put(join(source, "commit"), commit);
  const zipped = await ps(`Compress-Archive -LiteralPath ${quote(top)} -DestinationPath ${quote(join(source, `${commit}.zip`))}`);
  assert.ok(existsSync(join(source, `${commit}.zip`)), zipped.out);

  server = createServer((request, response) => {
    if (request.url !== "/install.ps1" || !existsSync(script)) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "Content-Type": "text/plain; charset=utf-8" });
    response.end(readFileSync(script));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  address = `http://127.0.0.1:${server.address().port}/install.ps1`;
});
after(() => {
  server?.closeAllConnections();
  server?.close();
  rmSync(shared, { recursive: true, force: true });
});

// Every file and folder under dir, with each file's text.
const tree = (dir) =>
  readdirSync(dir, { recursive: true })
    .sort()
    .map((name) => [name, statSync(join(dir, name)).isDirectory() ? null : readFileSync(join(dir, name), "utf8")]);

// A made-up Windows account. `installed` puts an older screen there, and the
// copy an earlier update kept.
function computer(t, { appFolder = true, installed = false } = {}) {
  const base = mkdtempSync(join(tmpdir(), "install-ps1-pc-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const home = join(base, "home");
  const app = join(home, ".config", "herdr-app");
  const mod = join(app, "mods", "makiba-screen");
  const previous = join(app, "makiba-screen-install", "previous");
  const log = join(base, "log");
  mkdirSync(home, { recursive: true });
  if (appFolder) {
    put(join(app, "keys.json"), "{}\n");
    mkdirSync(join(app, "mods"));
  }
  if (installed) {
    put(join(mod, "mod.json"), "{}\n");
    put(join(mod, "main.js"), "old\n");
    put(join(mod, "gone.js"), "gone\n");
    put(join(previous, "main.js"), "older\n");
  }
  const run = async ({ language = "en-US", code = 0, from = source, found = true, remove = false, hold } = {}) => {
    const env = {};
    for (const [name, value] of Object.entries(process.env)) {
      if (!/^(path|userprofile|herdr_app_home)$/i.test(name)) env[name] = value;
    }
    Object.assign(env, {
      Path: [...(found ? [program] : []), join(systemRoot, "System32"), powershellDir].join(";"),
      USERPROFILE: home,
      MAKIBA_SCREEN_SOURCE: pathToFileURL(from).href,
      STANDIN_LOG: log,
      STANDIN_INSTALLED: join(mod, "main.js"),
      STANDIN_EXIT: String(code),
      STANDIN_REMOVE: remove ? "1" : "0",
    });
    const said = join(base, "said");
    rmSync(said, { force: true });
    // A file held open keeps Windows from renaming the folder it is in.
    const held = hold ? `$held = [IO.File]::Open(${quote(hold)}, 'Open', 'Read', 'Read'); ` : "";
    // What the script says is kept in a file in UTF-8, so no console's code
    // page stands between it and this test.
    const result = await ps(
      `[Threading.Thread]::CurrentThread.CurrentUICulture = '${language}'; ${held}` +
        `$said = @(& { Invoke-RestMethod '${address}' | Invoke-Expression } 6>&1 | ForEach-Object { "$_" }); ` +
        "$code = $LASTEXITCODE; $said += 'the session goes on'; " +
        `[IO.File]::WriteAllLines(${quote(said)}, [string[]]$said); exit $code`,
      env,
    );
    return { status: result.status, out: existsSync(said) ? words(readFileSync(said, "utf8")) : result.out };
  };
  const calls = () => (existsSync(log) ? readFileSync(log, "utf8").split("\n").filter(Boolean) : []);
  return { app, mod, previous, run, calls };
}

const newScreen = [
  ["added.js", "added\n"],
  ["commit.txt", `${commit}\n`],
  ["main.js", "new\n"],
  ["mod.json", "{}\n"],
];
const kept = "The screen you had is still there, whole, and still in use.";

// A failed run: says so, fails, leaves the session open and changes nothing.
function assertUnchanged(pc, before, result, ...sentences) {
  assert.equal(result.status, 1, result.out);
  for (const sentence of sentences) assert.ok(result.out.includes(sentence), result.out);
  assert.ok(result.out.includes("the session goes on"), result.out);
  assert.deepEqual(tree(pc.app), before, result.out);
}

test("it installs the screen where it was not there, and names the commit", async (t) => {
  const pc = computer(t);
  const { status, out } = await pc.run();
  assert.equal(status, 0, out);
  assert.ok(out.includes("Getting the newest screen..."), out);
  assert.ok(out.includes(`The screen is installed. Installed now: commit ${commit}`), out);
  assert.ok(out.includes("Open it in herdr-app: Ctrl+Shift+P, makiba screen."), out);
  assert.ok(out.includes("the session goes on"), out);
  assert.deepEqual(tree(pc.mod), newScreen);
  assert.deepEqual(readdirSync(join(pc.app, "mods")), ["makiba-screen"]);
});

test("an update checks first, waits for the check, keeps the old screen and drops files that are gone", async (t) => {
  const pc = computer(t, { installed: true });
  const old = tree(pc.mod);
  const { status, out } = await pc.run();
  assert.equal(status, 0, out);
  assert.ok(out.includes(`The screen is updated. Installed now: commit ${commit}`), out);
  assert.ok(out.includes("The screen you had is kept in makiba-screen-install\\previous, in herdr-app's folder."), out);
  assert.ok(out.includes("Press Refresh on the screen."), out);
  const [verb, checked, installed, files, ended] = pc.calls();
  assert.equal(verb, "check", out);
  assert.ok(checked.endsWith("makiba-screen"), checked);
  assert.ok(!checked.includes("\\mods\\"), checked);
  assert.deepEqual([installed, files, ended], ["old", "new", "ended"]);
  assert.deepEqual(tree(pc.mod), newScreen);
  assert.deepEqual(tree(pc.previous), old);
  assert.deepEqual(readdirSync(join(pc.app, "makiba-screen-install")), ["previous"]);
  assert.equal(readFileSync(join(pc.app, "keys.json"), "utf8"), "{}\n");
});

test("the newest screen already installed is left as it is, with what herdr-app writes beside it", async (t) => {
  const pc = computer(t);
  const first = await pc.run();
  assert.equal(first.status, 0, first.out);
  put(join(pc.mod, "jsconfig.json"), "{}\n");
  put(join(pc.mod, "gpui-kit.d.ts"), "declare const made: string;\n");
  const before = tree(pc.app);
  const second = await pc.run();
  assert.equal(second.status, 0, second.out);
  assert.ok(second.out.includes(`The screen is already the newest: commit ${commit}. Nothing was changed.`), second.out);
  assert.deepEqual(tree(pc.app), before, second.out);

  // The commit's file alone does not make it the newest.
  writeFileSync(join(pc.mod, "main.js"), "copied over by hand\n");
  const third = await pc.run();
  assert.equal(third.status, 0, third.out);
  assert.ok(third.out.includes("The screen is updated."), third.out);
  assert.deepEqual(tree(pc.mod), newScreen);
});

test("a check that ends with another code than 0 leaves the installed screen as it was", async (t) => {
  const pc = computer(t, { installed: true });
  const before = tree(pc.app);
  const result = await pc.run({ code: 3 });
  assertUnchanged(
    pc,
    before,
    result,
    `FAILED, the screen was not updated: herdr-app's check of the new files did not pass (exit 3). ${kept}`,
    "stand-in: main.js is broken",
  );
  assert.equal(pc.calls().at(-1), "ended", result.out);
});

test("a first install whose check fails installs nothing", async (t) => {
  const pc = computer(t);
  const before = tree(pc.app);
  assertUnchanged(
    pc,
    before,
    await pc.run({ code: 3 }),
    "FAILED, the screen was not installed: herdr-app's check of the new files did not pass (exit 3). The screen is not installed.",
  );
});

test("with no network it says so and changes nothing", async (t) => {
  const pc = computer(t, { installed: true });
  const before = tree(pc.app);
  const result = await pc.run({ from: join(shared, "no-network") });
  assertUnchanged(pc, before, result, "FAILED, the screen was not updated: the newest screen could not be downloaded (", kept);
  assert.deepEqual(pc.calls(), []);
});

test("a download that stops after the commit changes nothing", async (t) => {
  const pc = computer(t, { installed: true });
  const before = tree(pc.app);
  const half = join(shared, "half");
  put(join(half, "commit"), commit);
  assertUnchanged(pc, before, await pc.run({ from: half }), "the newest screen could not be downloaded (", kept);
});

test("when the installed screen cannot be moved away it stays, whole", async (t) => {
  const pc = computer(t, { installed: true });
  const before = tree(pc.app);
  const result = await pc.run({ hold: join(pc.mod, "main.js") });
  assertUnchanged(pc, before, result, "the screen could not be replaced (", kept);
});

test("when the new screen cannot be moved in, the old one is put back", async (t) => {
  const pc = computer(t, { installed: true });
  const before = tree(pc.app);
  const result = await pc.run({ remove: true });
  assertUnchanged(pc, before, result, "the screen could not be replaced (", kept);
});

test("without herdr-app's folder it says so and changes nothing", async (t) => {
  const pc = computer(t, { appFolder: false });
  const result = await pc.run();
  assert.equal(result.status, 1, result.out);
  assert.ok(
    result.out.includes(
      "herdr-app's folder is not there (%USERPROFILE%\\.config\\herdr-app). Install herdr-app, open it once, then run this line again. Nothing was changed.",
    ),
    result.out,
  );
  assert.ok(!existsSync(pc.app), result.out);
});

test("without herdr-app it says so and changes nothing", async (t) => {
  const pc = computer(t, { installed: true });
  const before = tree(pc.app);
  assertUnchanged(
    pc,
    before,
    await pc.run({ found: false }),
    "herdr-app was not found (no herdr-app.exe from this window). Install herdr-app, open a new PowerShell window, then run this line again. Nothing was changed.",
  );
});

test("with Japanese as the display language the sentences come through irm as Japanese", async (t) => {
  const pc = computer(t, { installed: true });
  const before = tree(pc.app);
  const refused = await pc.run({ language: "ja-JP", code: 3 });
  assertUnchanged(
    pc,
    before,
    refused,
    "失敗しました。画面は更新されていません：新しいファイルが herdr-app の検査に通りませんでした（終了コード 3）。これまでの画面はそのまま残っていて、引き続き使われています。",
  );

  const updated = await pc.run({ language: "ja-JP" });
  assert.equal(updated.status, 0, updated.out);
  for (const sentence of [
    "最新の画面を取得しています…",
    `画面を更新しました。いま入っているのはコミット ${commit} です。`,
    "更新前の画面は、herdr-app のフォルダーの makiba-screen-install\\previous に残しています。",
    "画面の Refresh を押してください。",
  ]) {
    assert.ok(updated.out.includes(sentence), updated.out);
  }

  const again = await pc.run({ language: "ja-JP" });
  assert.equal(again.status, 0, again.out);
  assert.ok(again.out.includes(`画面はすでに最新です（コミット ${commit}）。何も変更していません。`), again.out);
});

test("the README names the line first for Windows, and the script has no byte order mark", () => {
  const readme = readFileSync(join(root, "README.md"), "utf8");
  const at = readme.indexOf(line);
  assert.ok(at >= 0, "README.md names the line");
  assert.ok(at < readme.indexOf("### Windows with WSL"), "before the steps with WSL");
  assert.notEqual(readFileSync(script)[0], 0xef, "iex would read a byte order mark as a word");
});
