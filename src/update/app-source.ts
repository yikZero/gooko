// Releases from the app, for a server the app installed (apps/desktop/electron/server-install.ts): the target is
// the copy of the server inside a newer Gooko.app (`Contents/Helpers/Gooko Server.app`). It is checked against the
// running one's signature, copied beside it (`Gooko Server.app.next`) and boot-tested from there; the switch is two
// renames (the running copy becomes `Gooko Server.app.previous`), and the way back is the reverse. The updater runs
// from the newer app's copy, never from the one it replaces. A run that stopped after its switch leaves the target in
// place while the old copy still runs: the next run boot-tests that copy and restarts onto it, nothing to move.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { readReleaseFile } from "../release.ts";
import { compareReleases } from "../shared/version.ts";
import { type Copies, sideBySide } from "./copies.ts";
import type { ReleaseSource } from "./types.ts";

type Run = (command: string, args: readonly string[], options?: { timeoutMs?: number }) => Promise<string>;

export interface AppSourceParts {
  /** The running copy: `~/.gooko/server/Gooko Server.app`. */
  readonly installed: string;
  /** The newer app's copy to install. */
  readonly from: string;
  readonly run: Run;
  /** Boots `node src/main.ts` of a copy against a copy of the state and waits until it reports ready as `release`. */
  smoke(node: string, serverDir: string, release: string): Promise<void>;
}

const serverDir = (helper: string) => join(helper, "Contents", "Resources", "server");

/**
 * The app whose copy of the server may update the installed one: the desktop app records where it runs from at each
 * start (`server/app.json`); without that, the usual place.
 */
export function appHelperFor(serverRoot: string): string {
  try {
    const raw = JSON.parse(readFileSync(join(serverRoot, "app.json"), "utf8")) as { helper?: unknown };
    if (typeof raw.helper === "string" && raw.helper.startsWith("/") && raw.helper.endsWith(".app")) return raw.helper;
  } catch {}
  return "/Applications/Gooko.app/Contents/Helpers/Gooko Server.app";
}

/**
 * That app's copy, when it is newer than the server that runs; undefined when it is not, or there is no app: then the
 * update comes from the release feed (src/update/standalone-source.ts).
 */
export function newerApp(serverRoot: string, running: string | undefined, helper = appHelperFor(serverRoot)): string | undefined {
  const carried = readReleaseFile(serverDir(helper));
  if (!carried) return undefined;
  const id = running ? /^(.+)\+(\d+)$/.exec(running) : null;
  // One that does not answer, or from before release ids: the copy in place says what it is.
  const current = id ? { version: id[1]!, build: Number(id[2]) } : readReleaseFile(serverDir(join(serverRoot, "Gooko Server.app")));
  if (!current) return helper;
  return (compareReleases(carried, current) ?? 0) > 0 ? helper : undefined;
}

const nodeOf = (helper: string) => join(helper, "Contents", "Resources", "node");

/** The Mac's copy at `installed` and the ones beside it; `target` is what a reason calls the one to come. */
export const helperCopies = (installed: string, target = "the app's server"): Copies => sideBySide({ installed, target, serverDir, nodeOf });

/** `candidate` has the same signer as the installed copy (an ad-hoc build has none to compare: then only that it is intact). */
export async function verifySigner(run: Run, installed: string, candidate: string): Promise<string> {
  await run("codesign", ["--verify", "--deep", "--strict", candidate]);
  const described = await run("codesign", ["--display", "--requirements", "-", installed]);
  const requirement = /designated => (.+)/.exec(described)?.[1]?.trim();
  if (!requirement) throw new Error(`the running copy has no designated requirement to check the new one against:\n${described.trim()}`);
  if (requirement.startsWith("cdhash")) return "intact (the running copy is ad-hoc signed: no signer to compare)";
  await run("codesign", ["--verify", "--deep", "--strict", "--test-requirement", `=${requirement}`, candidate]);
  return "intact, signed like the running copy";
}

/** Where the app copy lives, for the report: `/Applications/Gooko.app` rather than its helper inside. */
const appOf = (helper: string) => (/\.app\/Contents\/Helpers\/[^/]+\.app\/?$/.test(helper) ? dirname(dirname(dirname(helper))) : helper);

export function appSource(parts: AppSourceParts): ReleaseSource {
  const { installed, run } = parts;
  const copies = helperCopies(installed);

  return {
    async plan(options, running) {
      const to = copies.releaseOf(parts.from);
      if (!to) return { ok: false, reason: `${parts.from} carries no server release` };
      // The release the owner confirmed; the app may have been replaced since.
      if (options.ref && options.ref !== to.id) return { ok: false, reason: `the app now carries ${to.id}, not ${options.ref}; check for updates again` };
      return copies.plan(to, running, appOf(parts.from));
    },
    prepare: (plan) =>
      copies.prepare(plan, {
        verify: () => verifySigner(run, installed, parts.from),
        async fill(next) {
          await run("/usr/bin/ditto", [parts.from, next], { timeoutMs: 10 * 60_000 });
          // Copied out of a downloaded app: the quarantine flag would stop launchd from running it.
          await run("/usr/bin/xattr", ["-dr", "com.apple.quarantine", next]).catch(() => undefined);
          await run("codesign", ["--verify", "--deep", "--strict", next]);
        },
        smoke: parts.smoke,
      }),
    // The copy stays for the switch; the next run's copy step replaces a leftover.
    discard: async () => undefined,
    unchanged: copies.unchanged,
    switchTo: copies.switchTo,
    switchBack: copies.switchBack,
  };
}
