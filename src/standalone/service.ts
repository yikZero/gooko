// What `gooko-server service` does the same on Linux (systemd.ts) and on a Mac (launchd.ts): the commands it runs, the
// update lock, and the wait until the server answers.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { userInfo } from "node:os";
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

/**
 * From here on a closed window, a dropped SSH session or Ctrl-C does not end this process: between the stop and the
 * start that would leave the machine without a server. Returns what makes them count again.
 */
export function finishRegardless(): () => void {
  const ignore = () => undefined;
  const signals = ["SIGINT", "SIGTERM", "SIGHUP"] as const;
  for (const signal of signals) process.on(signal, ignore);
  // A terminal that is gone refuses every write, which would throw.
  for (const stream of [process.stdout, process.stderr]) stream.on("error", ignore);
  return () => {
    for (const signal of signals) process.off(signal, ignore);
  };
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
