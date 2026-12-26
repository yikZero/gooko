// What `gooko-server service` does the same on Linux (systemd.ts) and on a Mac (launchd.ts): the commands it runs, the
// update lock, the command on the person's PATH, and the wait until the server answers.
import { spawnSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readlinkSync, rmSync, symlinkSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { GookoHome } from "../home.ts";
import { tryLock } from "../lock.ts";
import { ensureUpdateDirs, updatePaths } from "../update/report.ts";

export const START_TIMEOUT_MS = 90_000;

export interface CommandResult {
  readonly status: number | null;
  readonly output: string;
}
export type Exec = (command: string, args: readonly string[], timeoutMs?: number) => CommandResult;

/** A login over SSH or sudo may come without the runtime directory's variable, which `systemctl --user` finds its manager by. */
function userManagerEnv(): NodeJS.ProcessEnv {
  const runtime = `/run/user/${userInfo().uid}`;
  return process.env.XDG_RUNTIME_DIR || !existsSync(runtime) ? process.env : { ...process.env, XDG_RUNTIME_DIR: runtime };
}

export const execSystem: Exec = (command, args, timeoutMs = 30_000) => {
  const result = spawnSync(command, [...args], { encoding: "utf8", timeout: timeoutMs, env: userManagerEnv() });
  return { status: result.status, output: `${result.stdout ?? ""}${result.stderr ?? ""}${result.error ? String(result.error.message) : ""}`.trim() };
};

export interface ServiceOptions {
  readonly home: GookoHome;
  /** The package this command runs from. */
  readonly from?: string;
  readonly userHome?: string;
  readonly exec?: Exec;
  readonly say?: (line: string) => void;
  /** Resolves with the release of the server that answers now, if one does. */
  readonly live?: () => Promise<string | undefined>;
  readonly startTimeoutMs?: number;
}

export interface Service {
  install(): Promise<void>;
  uninstall(): void | Promise<void>;
  /** Waits until it runs again, unless told not to (`--no-block`): it stops once running turns have ended. */
  restart(options?: { readonly wait: boolean }): void;
  status(): CommandResult;
}

/** The update lock: no update moves the package or restarts the service meanwhile. Returns what gives it back. */
export function holdUpdates(serverDir: string): () => void {
  const updates = updatePaths(serverDir);
  ensureUpdateDirs(updates);
  const unlock = tryLock(updates.lock);
  if (!unlock) throw new Error("an update or another install is running; try again once it is done");
  return unlock;
}

export async function waitForRelease({
  live,
  id,
  timeoutMs,
  log,
}: {
  live: () => Promise<string | undefined>;
  id: string;
  timeoutMs: number;
  log: string;
}): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while ((await live().catch(() => undefined)) !== id) {
    if (Date.now() >= deadline) throw new Error(`the server did not start in time; its log: ${log}`);
    await sleep(250);
  }
}

export const commandLinkPath = (userHome = homedir()): string => join(userHome, ".local", "bin", "gooko-server");

/** `~/.local/bin/gooko-server`, a link to `command`. Someone else's file there is left alone. */
export function commandLink({ command, say, userHome }: { command: string; say: (line: string) => void; userHome?: string }) {
  const path = commandLinkPath(userHome);
  /** Ours to make or remove: nothing there, or a link into a Gooko package. */
  const ours = () => {
    try {
      return lstatSync(path).isSymbolicLink() && readlinkSync(path).endsWith("/gooko-server");
    } catch {
      return true;
    }
  };
  return {
    make() {
      if (!ours()) return say(`${path} is something else and was left alone; the command is ${command}`);
      mkdirSync(dirname(path), { recursive: true });
      rmSync(path, { force: true });
      symlinkSync(command, path);
      if (!(process.env.PATH ?? "").split(":").includes(dirname(path))) say(`${dirname(path)} is not on your PATH yet; the command is ${path}`);
    },
    remove() {
      if (ours()) rmSync(path, { force: true });
    },
  };
}
