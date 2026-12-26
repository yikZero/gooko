// Installs the server that comes inside the app as this Mac's background service, and removes it (Electron main
// process only; local.ts stays read-only). What scripts/launchd.sh does for a git checkout, for the app's own copy:
//   copy  Gooko.app/Contents/Helpers/Gooko Server.app to ~/.gooko/server/ (a desktop update replaces the app, and a
//         running server must not lose its files), checked with codesign
//   write the LaunchAgent: the helper's launcher runs its own Node on its own server tree, with the helper's bin/ (rg,
//         fd) and a fixed PATH (the server adds the login shell's when it starts, src/login-path.ts)
//   start and wait until the server answers on its local port, so the window can pair with it at once
//   load  it again when it finds the service unloaded (`launchctl bootout`, which KeepAlive does not undo)
// A service installed from a checkout (scripts/launchd.sh) is never touched: it is the developer's.
// After the app updates itself, its copy of the server is newer than the installed one: `syncServer` starts the
// server's own update (src/update/app-source.ts) from the new copy, which waits until nothing runs.
import { execFile, execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import type { App, PowerMonitor } from "electron";
import { compareReleases } from "../../../src/shared/version.ts";
import { commandLink } from "../../../src/standalone/command-link.ts";
import { agentOwner, HELPER_NAME, helperParts, LABEL, launchAgent } from "../../../src/standalone/launch-agent.ts";
import type { LocalInstallStep } from "../src/clientTypes.ts";
import { handleIpc, type IpcRegistrar, sendIpcEvent, type Trusted } from "./ipc-main.ts";
import { type LocalInspection, plistFor, plistPath, probeLocalTls, readLocalCredential, readRecentLog, serverDir } from "./local.ts";
import { say } from "./main-text.ts";

/** A server's release, as its `release.json` names it; `id` is `<version>+<build>`. */
interface ServerRelease {
  version: string;
  build: number;
  id: string;
}

/** The service set up on this Mac: the app's copy (with its release, if readable) or a checkout's. */
type InstalledServer = { mode: "app"; release: ServerRelease | undefined } | { mode: "source" };

type InstallProgress = (step: LocalInstallStep) => void;

/** The app, as far as finding its own server asks. */
type PackagedApp = Pick<App, "isPackaged">;

const errorCode = (error: unknown): string | undefined => (error instanceof Error ? (error as NodeJS.ErrnoException).code : undefined);
const READY_TIMEOUT_MS = 90_000;

const domain = () => `gui/${process.getuid?.()}`;
const installedHelper = () => path.join(serverDir(), HELPER_NAME);
/** Makes or removes `gooko-server` in the person's shell. The server works without it, so a failure is only logged. */
function shellCommand(action: "make" | "remove"): void {
  try {
    commandLink({ command: helperParts(installedHelper()).command, say: (line) => console.log(line) })[action]();
  } catch (error) {
    console.error("gooko-server command:", error instanceof Error ? error.message : error);
  }
}

function readRelease(helper: string): ServerRelease | undefined {
  try {
    const raw = JSON.parse(fs.readFileSync(path.join(helperParts(helper).server, "release.json"), "utf8"));
    if (typeof raw.version === "string" && Number.isInteger(raw.build)) return { version: raw.version, build: raw.build, id: `${raw.version}+${raw.build}` };
  } catch {}
  return undefined;
}

/** The app around the server inside this one (a packaged build only). */
const bundledHelper = (app: PackagedApp) =>
  process.env.GOOKO_SERVER_HELPER_APP || (app.isPackaged ? path.join(process.resourcesPath, "..", "Helpers", HELPER_NAME) : "");

/** The files of the server inside this app, its packages among them. */
export function bundledServerTree(app: PackagedApp): string | undefined {
  const helper = bundledHelper(app);
  return helper ? helperParts(helper).server : undefined;
}

/** The server inside this app (a packaged build only), or none. */
function bundledServer(app: PackagedApp): { helper: string; release: ServerRelease } | undefined {
  const helper = bundledHelper(app);
  const release = helper ? readRelease(helper) : undefined;
  return release && fs.existsSync(helperParts(helper).node) ? { helper, release } : undefined;
}

/**
 * The service set up on this Mac: the app's copy (`app`, with its release) or a checkout's (`source`), or none. One
 * that cannot be read counts as a checkout's: not the app's to replace.
 */
export function installedServer(): InstalledServer | undefined {
  const mode = agentOwner(plistPath(), installedHelper());
  return mode === "app" ? { mode, release: readRelease(installedHelper()) } : mode && { mode };
}

const loaded = (label: string): boolean => {
  try {
    execFileSync("launchctl", ["print", `${domain()}/${label}`], { stdio: "ignore", timeout: 5_000 });
    return true;
  } catch {
    return false;
  }
};

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** Stops the service and waits until launchd has let it go (a running turn gets up to its exit timeout). */
async function bootout(): Promise<void> {
  if (!loaded(LABEL)) return;
  await run("launchctl", ["bootout", `${domain()}/${LABEL}`], 200_000).catch(() => undefined);
  for (let i = 0; i < 190 && loaded(LABEL); i += 1) await sleep(1000);
  if (loaded(LABEL)) throw new Error(say("serverDidNotStop"));
}

/** Removes the service's plist. */
const removePlist = () => {
  fs.rmSync(plistFor(LABEL), { force: true });
};

const run = (command: string, args: readonly string[], timeout = 120_000) =>
  new Promise<void>((resolve, reject) =>
    execFile(command, args, { timeout, encoding: "utf8" }, (error, _stdout, stderr) =>
      error ? reject(new Error(`${path.basename(command)} failed: ${(stderr || error.message).trim().slice(-500)}`)) : resolve(),
    ),
  );

/** What an install that was cut off (the app quit, the Mac slept) left: about 250 MB each. */
function removeLeftovers() {
  let names: string[] = [];
  try {
    names = fs.readdirSync(serverDir());
  } catch {}
  for (const name of names) {
    if (/^Gooko Server\.app\.(staging|prev)\.\d+$/.test(name)) fs.rmSync(path.join(serverDir(), name), { recursive: true, force: true });
  }
}

/** Copies the app's helper beside the live one and checks it, so a swap is one rename. */
async function stageHelper(source: string): Promise<string> {
  removeLeftovers();
  const staged = path.join(serverDir(), `${HELPER_NAME}.staging.${process.pid}`);
  fs.rmSync(staged, { recursive: true, force: true });
  await run("/usr/bin/ditto", [source, staged]);
  await run("/usr/bin/codesign", ["--verify", "--deep", "--strict", staged]);
  // Copied out of a downloaded app: the quarantine flag would stop launchd from running it.
  await run("/usr/bin/xattr", ["-dr", "com.apple.quarantine", staged]).catch(() => undefined);
  return staged;
}

async function waitReady(onProgress?: InstallProgress): Promise<void> {
  const deadline = Date.now() + READY_TIMEOUT_MS;
  while (Date.now() < deadline) {
    const cred = readLocalCredential();
    if (cred && (await probeLocalTls(cred.port, cred.fp))) return;
    onProgress?.("starting");
    await sleep(1000);
  }
  const log = readRecentLog(15);
  throw new Error(say("serverDidNotStart", READY_TIMEOUT_MS / 1000, log));
}

/** An update run holds its lock (src/lock.ts: a kernel lock taken by opening the file with O_EXLOCK). */
function updateRunning(): boolean {
  const O_EXLOCK = 0x20;
  const O_NONBLOCK = 0x4;
  let fd: number;
  try {
    fd = fs.openSync(path.join(serverDir(), "update", "update.lock"), fs.constants.O_RDONLY | O_EXLOCK | O_NONBLOCK);
  } catch (error) {
    return errorCode(error) === "EAGAIN" || errorCode(error) === "EWOULDBLOCK";
  }
  fs.closeSync(fd);
  return false;
}

/**
 * Takes the update lock (src/lock.ts) for an install or a removal, so no update renames the copy meanwhile; an
 * updater that finds it taken waits. Returns the function that gives it back.
 */
function holdUpdateLock(): () => void {
  const O_EXLOCK = 0x20;
  const O_NONBLOCK = 0x4;
  const dir = path.join(serverDir(), "update");
  fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  let fd: number;
  try {
    fd = fs.openSync(path.join(dir, "update.lock"), fs.constants.O_RDWR | fs.constants.O_CREAT | O_EXLOCK | O_NONBLOCK, 0o600);
  } catch (error) {
    if (errorCode(error) === "EAGAIN" || errorCode(error) === "EWOULDBLOCK") throw new Error(say("serverUpdating"));
    throw error;
  }
  return () => fs.closeSync(fd);
}

/**
 * Tells the installed server where this app is (it updates its copy from here, src/update/app-source.ts) and, when
 * this app carries a newer server, starts that update: detached, from this app's copy, waiting until no turn runs
 * (at the latest 03:00). Returns the release it updates to, if it started one.
 */
export function syncServer(app: PackagedApp): string | undefined {
  try {
    return startServerUpdate(app);
  } catch (error) {
    console.error("server update from the app:", error instanceof Error ? error.message : error);
    return undefined;
  }
}

/**
 * The newest update run to `release` failed because of that release (src/update/report.ts): it is not tried again by
 * itself. A run stopped or cut short for other reasons (a logout, a failed backup) is.
 */
export function failedBefore(release: string): boolean {
  const runs = path.join(serverDir(), "update", "runs");
  let names: string[] = [];
  try {
    names = fs.readdirSync(runs).filter((name) => name.endsWith(".json"));
  } catch {}
  for (const name of names.sort().reverse()) {
    try {
      const report = JSON.parse(fs.readFileSync(path.join(runs, name), "utf8"));
      if (report.to !== release) continue;
      if (report.status === "rolled_back" || report.status === "rollback_failed") return true;
      const failedStep = Array.isArray(report.steps) ? report.steps.find((step: { ok?: unknown }) => step.ok === false)?.name : undefined;
      return report.status === "failed" && ["verify", "copy", "smoke"].includes(failedStep);
    } catch {}
  }
  return false;
}

// An app opened from the disk image, or from Downloads (macOS runs it from a temporary read-only copy), is not where
// the server should update from later.
const passingThrough = (helper: string) => helper.includes("/AppTranslocation/") || helper.startsWith("/Volumes/");

function startServerUpdate(app: PackagedApp): string | undefined {
  const bundled = bundledServer(app);
  const installed = installedServer();
  if (busy || !bundled || installed?.mode !== "app" || !installed.release || passingThrough(bundled.helper)) return undefined;
  // An older copy of the app does not take over where updates come from (nor one whose release cannot be compared).
  const order = compareReleases(bundled.release, installed.release);
  if (order === undefined || order < 0) return undefined;
  try {
    fs.writeFileSync(path.join(serverDir(), "app.json"), `${JSON.stringify({ helper: bundled.helper })}\n`);
  } catch {}
  if (order === 0 || updateRunning() || failedBefore(bundled.release.id)) return undefined;
  const parts = helperParts(bundled.helper);
  const args = ["src/cli.ts", "update", "--app", bundled.helper, "--by", "03:00", "--requester", "app"];
  spawn("/bin/sh", ["-c", '"$@" </dev/null >/dev/null 2>&1 &', "sh", parts.node, ...args], {
    cwd: parts.server,
    detached: true,
    stdio: "ignore",
    env: { ...process.env, GOOKO_HOME: path.dirname(serverDir()), GOOKO_UPDATE_DETACHED: "1" },
  }).unref();
  return bundled.release.id;
}

/** Whether `launchctl disable` keeps the service from loading (unreadable: taken as yes, and left alone). */
const disabled = (label: string): boolean => {
  try {
    const out = execFileSync("launchctl", ["print-disabled", domain()], { encoding: "utf8", timeout: 5_000 });
    return out.includes(`"${label}" => disabled`) || out.includes(`"${label}" => true`);
  } catch {
    return true;
  }
};

const RELOAD_EVERY_MS = 5 * 60_000;
let reloadedAt = -Infinity;

/**
 * KeepAlive starts the server again when it exits, but `launchctl bootout` unloads the service and then nothing
 * does: the app's copy found unloaded is loaded again, at most once every 5 minutes. Not while it is disabled, while
 * an install, removal or update swaps it (they hold the update lock), or while a server started some other way
 * answers on the local port.
 */
async function reloadService(): Promise<void> {
  if (busy || Date.now() - reloadedAt < RELOAD_EVERY_MS || !fs.existsSync(plistPath()) || loaded(LABEL)) return;
  if (installedServer()?.mode !== "app" || disabled(LABEL) || updateRunning()) return;
  const cred = readLocalCredential();
  if (cred && (await probeLocalTls(cred.port, cred.fp))) return;
  reloadedAt = Date.now();
  await run("launchctl", ["bootstrap", domain(), plistPath()]).catch((error) =>
    console.error("loading the server again:", error instanceof Error ? error.message : error),
  );
}

let busy = false;
// Between stopping the old service and starting the new one: quitting then would leave the Mac without a server.
let stopping = false;

/** The release of the server in place, when it is newer than this app's: an older one may not read its data. */
export function newerInPlace(app: PackagedApp): ServerRelease | undefined {
  const bundled = bundledServer(app);
  const installed = installedServer();
  if (!bundled || installed?.mode !== "app" || !installed.release) return undefined;
  return (compareReleases(bundled.release, installed.release) ?? -1) < 0 ? installed.release : undefined;
}

/**
 * Installs (or repairs) the app's server as the background service and waits until it answers. A newer server in place
 * is kept, and only its service is set up again.
 */
async function installServer(app: PackagedApp, onProgress?: InstallProgress): Promise<{ release: string }> {
  if (busy) throw new Error(say("alreadyInstalling"));
  const bundled = bundledServer(app);
  if (!bundled) throw new Error(say("noBundledServer"));
  if (installedServer()?.mode === "source") throw new Error(say("runsFromCheckout"));
  let unlock = holdUpdateLock();
  busy = true;
  let staged: string | undefined;
  let tmp: string | undefined;
  try {
    fs.mkdirSync(path.join(serverDir(), "logs"), { recursive: true, mode: 0o700 });
    onProgress?.("copying");
    const keep = newerInPlace(app);
    if (keep) await run("/usr/bin/codesign", ["--verify", "--deep", "--strict", installedHelper()]);
    else staged = await stageHelper(bundled.helper);
    onProgress?.("configuring");
    const plist = plistFor(LABEL);
    tmp = `${plist}.tmp.${process.pid}`;
    fs.mkdirSync(path.dirname(plist), { recursive: true });
    fs.writeFileSync(tmp, launchAgent({ helper: installedHelper(), state: serverDir() }), { mode: 0o644 });
    await run("/usr/bin/plutil", ["-lint", tmp]);
    stopping = true;
    await bootout();
    const live = installedHelper();
    const previous = `${live}.prev.${process.pid}`;
    if (staged) {
      if (fs.existsSync(live)) fs.renameSync(live, previous);
      try {
        fs.renameSync(staged, live);
      } catch (error) {
        if (fs.existsSync(previous)) fs.renameSync(previous, live);
        throw error;
      }
      staged = undefined;
      fs.rmSync(previous, { recursive: true, force: true });
    }
    removePlist();
    fs.renameSync(tmp, plist);
    tmp = undefined;
    onProgress?.("starting");
    await run("launchctl", ["bootstrap", domain(), plist]);
    stopping = false;
    await waitReady(onProgress);
    shellCommand("make");
    busy = false;
    unlock();
    unlock = () => undefined;
    syncServer(app);
    return { release: (keep ?? bundled.release).id };
  } finally {
    busy = false;
    stopping = false;
    unlock();
    if (staged) fs.rmSync(staged, { recursive: true, force: true });
    if (tmp) fs.rmSync(tmp, { force: true });
  }
}

/** Stops the app's server and removes the service and its copy; everything in ~/.gooko otherwise stays. */
async function uninstallServer(): Promise<void> {
  if (busy) throw new Error(say("alreadyInstalling"));
  const installed = installedServer();
  if (installed?.mode === "source") throw new Error(say("removeCheckout"));
  const unlock = holdUpdateLock();
  busy = true;
  try {
    await bootout();
    removePlist();
    // The copy, and what updates keep beside it (src/update/app-source.ts).
    for (const suffix of ["", ".next", ".previous", ".failed"]) fs.rmSync(`${installedHelper()}${suffix}`, { recursive: true, force: true });
    fs.rmSync(path.join(serverDir(), "app.json"), { force: true });
    removeLeftovers();
    shellCommand("remove");
  } finally {
    busy = false;
    unlock();
  }
}

/** The window's calls: the local status (with what can be installed here), install with progress, remove. */
export function registerServerInstallIpc({
  ipcMain,
  app,
  trusted,
  inspectLocal,
  getWindow,
}: {
  ipcMain: Pick<IpcRegistrar, "handle">;
  app: Pick<App, "isPackaged" | "on">;
  trusted: Trusted;
  inspectLocal: () => Promise<LocalInspection>;
  getWindow: () => { isDestroyed(): boolean; webContents: { send(channel: string, ...args: unknown[]): void } } | null | undefined;
}) {
  const channels = handleIpc(ipcMain, {
    "gooko:localStatus": async (event) => {
      if (!trusted(event)) return undefined;
      await reloadService();
      const installed = installedServer();
      return {
        ...(await inspectLocal()),
        // The app can set up (or repair) its own server here; a checkout's service is the developer's.
        canInstall: Boolean(bundledServer(app)) && installed?.mode !== "source",
        ...(installed ? { install: installed.mode } : {}),
        ...(installed?.mode === "app" && (busy || updateRunning()) ? { updating: true } : {}),
      };
    },
    "gooko:localInstall": async (event) => {
      if (!trusted(event)) throw new Error("untrusted sender");
      return installServer(app, (step) => {
        const win = getWindow();
        if (win && !win.isDestroyed()) sendIpcEvent(win.webContents, "gooko:localInstallProgress", step);
      });
    },
    "gooko:localUninstall": async (event) => {
      if (!trusted(event)) throw new Error("untrusted sender");
      await uninstallServer();
    },
  });
  app.on("before-quit", (event) => {
    if (stopping) event.preventDefault();
  });
  return channels;
}

/**
 * Brings the installed server up to this app's copy: soon after start, then hourly and after sleep (an update that
 * was running at start, or a newer app since, is caught later).
 */
export function watchServerUpdates(app: PackagedApp, powerMonitor: Pick<PowerMonitor, "on">): void {
  void reloadService();
  setTimeout(() => syncServer(app), 5_000).unref();
  setInterval(() => syncServer(app), 60 * 60_000).unref();
  powerMonitor.on("resume", () => setTimeout(() => syncServer(app), 30_000).unref());
}
