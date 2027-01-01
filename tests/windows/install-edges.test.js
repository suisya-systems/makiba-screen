// Two edges of the Windows install line (Issue #284), beside install.test.js:
// a run after a window was closed in the middle of the swap, and a run while
// another one holds the lock. As there, the screen comes from a made-up zip on
// disk and herdr-app.exe is a stand-in compiled here; the script is read from
// the file, as UTF-8. Nothing is raced: the lock is held by this test, in a
// process of its own, until the test lets it go.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const script = fileURLToPath(new URL("../../install.ps1", import.meta.url));
const systemRoot = process.env.SystemRoot ?? "C:\\Windows";
const powershellDir = join(systemRoot, "System32", "WindowsPowerShell", "v1.0");
const powershell = join(powershellDir, "powershell.exe");
const commit = "0123456789abcdef0123456789abcdef01234567";

const quote = (text) => `'${text.replaceAll("'", "''")}'`;
const put = (path, body) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
};
const words = (text) => text.replace(/\s+/g, " ");
const args = (command) => ["-NoProfile", "-NonInteractive", "-Command", command];
const ps = (command, env = process.env) =>
  new Promise((resolve) => {
    execFile(powershell, args(command), { encoding: "utf8", env, timeout: 120000 }, (error, stdout, stderr) =>
      resolve({ status: error ? error.code : 0, out: words(`${stdout}${stderr}`) }),
    );
  });

const standIn = `using System;
using System.IO;

public static class StandIn {
  public static int Main(string[] args) {
    File.AppendAllText(Environment.GetEnvironmentVariable("STANDIN_LOG"), args[0] + "\\n");
    return 0;
  }
}
`;

let shared;
let program;
let source;
before(async () => {
  shared = mkdtempSync(join(tmpdir(), "install-edges-"));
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
  put(join(source, "commit"), commit);
  const zipped = await ps(`Compress-Archive -LiteralPath ${quote(top)} -DestinationPath ${quote(join(source, `${commit}.zip`))}`);
  assert.ok(existsSync(join(source, `${commit}.zip`)), zipped.out);
});
after(() => rmSync(shared, { recursive: true, force: true }));

// Every file and folder under dir, with each file's text.
const tree = (dir) =>
  readdirSync(dir, { recursive: true })
    .sort()
    .map((name) => [name, statSync(join(dir, name)).isDirectory() ? null : readFileSync(join(dir, name), "utf8")]);

// A made-up Windows account with herdr-app's folder.
function computer(t) {
  const base = mkdtempSync(join(tmpdir(), "install-edges-pc-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const home = join(base, "home");
  const app = join(home, ".config", "herdr-app");
  const log = join(base, "log");
  put(join(app, "keys.json"), "{}\n");
  mkdirSync(join(app, "mods"));
  const run = async () => {
    const env = {};
    for (const [name, value] of Object.entries(process.env)) {
      if (!/^(path|userprofile|herdr_app_home)$/i.test(name)) env[name] = value;
    }
    Object.assign(env, {
      Path: [program, join(systemRoot, "System32"), powershellDir].join(";"),
      USERPROFILE: home,
      MAKIBA_SCREEN_SOURCE: pathToFileURL(source).href,
      STANDIN_LOG: log,
    });
    const said = join(base, "said");
    const result = await ps(
      "[Threading.Thread]::CurrentThread.CurrentUICulture = 'en-US'; " +
        `$said = @(& { Get-Content -Raw -Encoding UTF8 -LiteralPath ${quote(script)} | Invoke-Expression } 6>&1 | ForEach-Object { "$_" }); ` +
        `$code = $LASTEXITCODE; [IO.File]::WriteAllLines(${quote(said)}, [string[]]$said); exit $code`,
      env,
    );
    return { status: result.status, out: existsSync(said) ? words(readFileSync(said, "utf8")) : result.out };
  };
  return { app, run, checked: () => existsSync(log) };
}

test("after a window closed in the middle of the swap, the line installs the newest and keeps the old one", async (t) => {
  const pc = computer(t);
  const work = join(pc.app, "makiba-screen-install");
  // The installed screen is gone: it was moved away, and nothing took its place.
  put(join(work, "previous.next", "mod.json"), "{}\n");
  put(join(work, "previous.next", "main.js"), "old\n");
  put(join(work, "previous", "main.js"), "older\n");
  const old = tree(join(work, "previous.next"));

  const { status, out } = await pc.run();
  assert.equal(status, 0, out);
  assert.ok(out.includes(`The screen is updated. Installed now: commit ${commit}`), out);
  assert.equal(readFileSync(join(pc.app, "mods", "makiba-screen", "main.js"), "utf8"), "new\n", out);
  assert.deepEqual(tree(join(work, "previous")), old, out);
  assert.deepEqual(readdirSync(work), ["previous"], out);
});

// Holds the script's lock for this herdr-app folder in another process, until
// `release` is called.
async function holdLock(t, app) {
  const holder = spawn(
    powershell,
    args(
      `$app = (Resolve-Path -LiteralPath ${quote(app)}).ProviderPath; ` +
        "$lock = New-Object Threading.Mutex($false, ('Global\\makiba-screen-install ' + $app.ToLowerInvariant().Replace('\\', '/'))); " +
        "[void]$lock.WaitOne(); [Console]::Out.WriteLine('held'); [Console]::Out.Flush(); " +
        "[void][Console]::In.ReadLine(); $lock.ReleaseMutex()",
    ),
    // The time limit is a watchdog against a hang, nothing waits on it.
    { stdio: ["pipe", "pipe", "pipe"], timeout: 120000 },
  );
  t.after(() => holder.kill());
  const ended = new Promise((resolve) => holder.on("close", resolve));
  let said = "";
  await new Promise((resolve, reject) => {
    const hear = (chunk) => {
      said += chunk;
      if (said.includes("held")) resolve();
    };
    holder.stdout.on("data", hear);
    holder.stderr.on("data", hear);
    ended.then(() => reject(new Error(`the lock was not held: ${said}`)));
  });
  return {
    release: async () => {
      holder.stdin.end("\n");
      await ended;
    },
  };
}

test("while another run holds the lock, the line says so and changes nothing", async (t) => {
  const pc = computer(t);
  put(join(pc.app, "mods", "makiba-screen", "main.js"), "old\n");
  const before = tree(pc.app);
  const lock = await holdLock(t, pc.app);
  const { status, out } = await pc.run();
  await lock.release();

  assert.equal(status, 1, out);
  assert.ok(
    out.includes(
      "Another window is installing or updating the screen. Nothing was changed here. Run this line again once it has ended.",
    ),
    out,
  );
  assert.deepEqual(tree(pc.app), before, out);
  assert.ok(!pc.checked(), out);
});
