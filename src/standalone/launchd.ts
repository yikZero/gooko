// The server on a Mac without the desktop app (docs/server.md): `gooko-server service install` puts the
// `Gooko Server.app` it runs from at ~/.gooko/server and starts it as the person's LaunchAgent, the same service the
// desktop app sets up. Nothing here needs root. It belongs to the desktop session (`gui/<uid>`): the Keychain,
// Reminders and computer control are only there, and launchd does not start an agent of a person who is not signed in.
import { mkdirSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { INSTALL_DIR } from "../release.ts";
import { compareReleases } from "../shared/version.ts";
import { helperCopies } from "../update/app-source.ts";
import { installedHelper, liveStatus } from "../update/system.ts";
import { commandLink } from "./command-link.ts";
import { agentOwner, agentPlist, HELPER_NAME, helperParts, LABEL, launchAgent } from "./launch-agent.ts";
import {
  type CommandResult,
  type Exec,
  execSystem,
  finishRegardless,
  holdUpdates,
  type Service,
  type ServiceOptions,
  START_TIMEOUT_MS,
  waitForRelease,
} from "./service.ts";

export const NOBODY_SIGNED_IN = "nobody is signed in at this Mac, and the server starts once its account is";

/** Whether this account has no desktop session here, where the service lives. Only on a Mac. */
export const nobodySignedIn = (exec: Exec = execSystem, uid = process.getuid?.()): boolean =>
  process.platform === "darwin" && exec("launchctl", ["print", `gui/${uid}`]).status !== 0;

/** A stop waits this long for launchd to let the job go: its exit timeout and a little more. */
const STOP_POLLS = 190;

export interface LaunchdOptions extends ServiceOptions {
  readonly plist?: string;
  readonly uid?: number;
  readonly pollMs?: number;
}

export function launchdService(options: LaunchdOptions): Service {
  const { home, exec = execSystem, say = console.log, startTimeoutMs = START_TIMEOUT_MS, pollMs = 1000 } = options;
  const uid = options.uid ?? userInfo().uid;
  const state = join(home.root, "server");
  const installed = installedHelper(state);
  const plist = options.plist ?? agentPlist(options.userHome);
  const from = options.from ?? dirname(dirname(dirname(INSTALL_DIR)));
  const live = options.live ?? (async () => (await liveStatus(state))?.release);
  const copies = helperCopies(installed);
  const domain = `gui/${uid}`;
  const target = `${domain}/${LABEL}`;
  const link = commandLink({ command: helperParts(installed).command, say, ...(options.userHome ? { userHome: options.userHome } : {}) });

  const must = (command: string, args: readonly string[], timeoutMs?: number) => {
    const result = exec(command, args, timeoutMs);
    if (result.status !== 0) throw new Error(`${command} ${args[0]} failed: ${result.output}`);
    return result.output;
  };
  const loaded = () => exec("launchctl", ["print", target]).status === 0;

  const needSession = () => {
    if (uid === 0) throw new Error("run this as the account the server is to run as, not as root");
    // launchd goes by the account, the files by HOME: with another HOME this would stop the account's real server.
    if (exec === execSystem && realpathSync(homedir()) !== realpathSync(userInfo().homedir))
      throw new Error(`HOME is ${homedir()}, not this account's ${userInfo().homedir}; its service is not touched`);
    if (nobodySignedIn(exec, uid)) {
      throw new Error(
        `${userInfo().username} is not signed in at this Mac, and the server runs in the desktop session (Keychain, Reminders and computer control need it).\nSign in on its screen or with Screen Sharing, then run this again.`,
      );
    }
  };
  const notACheckouts = () => {
    if (agentOwner(plist, installed) === "source")
      throw new Error(
        "Gooko's server runs from a checkout here; that service is not touched. Remove it first with scripts/launchd.sh uninstall in the checkout",
      );
  };
  const stop = async () => {
    if (!loaded()) return;
    say("stopping the running server (running turns finish first); this goes on if you close the window");
    exec("launchctl", ["bootout", target], 200_000);
    for (let i = 0; i < STOP_POLLS && loaded(); i += 1) await sleep(pollMs);
    if (loaded()) throw new Error("the running server did not stop; try again in a few minutes");
  };

  /** What starts the server after a power cut, said once: nobody may be there to sign in. */
  const afterRestart = () => {
    const automatic = exec("defaults", ["read", "/Library/Preferences/com.apple.loginwindow", "autoLoginUser"]);
    const encrypted = /FileVault is On/.test(exec("fdesetup", ["status"]).output);
    if (automatic.status === 0 && automatic.output === userInfo().username && !encrypted) return;
    say(
      "\nAfter this Mac restarts, the server waits until you sign in. For a Mac nobody sits at, turn on automatic login\n(System Settings → Users & Groups), which needs FileVault off: the disk is then no longer encrypted.",
    );
  };

  return {
    async install() {
      const target_ = copies.releaseOf(from);
      if (!target_ || !from.endsWith(`/${HELPER_NAME}`)) throw new Error(`${from} is not the server's package; see docs/server.md`);
      needSession();
      notACheckouts();
      const unlock = holdUpdates(state);
      const written = `${plist}.tmp.${process.pid}`;
      let interruptible = () => {};
      try {
        mkdirSync(join(state, "logs"), { recursive: true, mode: 0o700 });
        const current = copies.releaseOf(installed);
        const inPlace = from === installed;
        if (!inPlace && current && (compareReleases(target_, current) ?? -1) < 0)
          throw new Error(`${current.id} is installed, which is newer than ${target_.id}: an older server may not read its data`);
        if (!inPlace) {
          rmSync(copies.next, { recursive: true, force: true });
          must("/usr/bin/ditto", [from, copies.next], 10 * 60_000);
          must("/usr/bin/codesign", ["--verify", "--deep", "--strict", copies.next]);
          // Unpacked from a download a browser made: the quarantine flag would stop launchd from running it.
          exec("/usr/bin/xattr", ["-dr", "com.apple.quarantine", copies.next]);
        }
        mkdirSync(dirname(plist), { recursive: true });
        writeFileSync(written, launchAgent({ helper: installed, state, ...(options.userHome ? { userHome: options.userHome } : {}) }), { mode: 0o644 });
        must("/usr/bin/plutil", ["-lint", written]);
        // A service disabled once (`launchctl disable`) does not load; installing it is asking for it again.
        exec("launchctl", ["enable", target]);
        interruptible = finishRegardless();
        await stop();
        let swapped = false;
        try {
          if (!inPlace) copies.swapIn();
          swapped = !inPlace;
          renameSync(written, plist);
          must("launchctl", ["bootstrap", domain, plist]);
        } catch (error) {
          // The server that ran comes back.
          if (swapped && current) await copies.switchBack({ from: current.id, to: target_.id, source: from, commits: [] });
          if (current) exec("launchctl", ["bootstrap", domain, plist]);
          throw error;
        }
        interruptible();
        await waitForRelease({ live, id: target_.id, timeoutMs: startTimeoutMs, log: join(state, "logs", "gooko.log") });
        say(`Gooko server ${target_.id} is running`);
        try {
          link.make();
        } catch (error) {
          say(`${error instanceof Error ? error.message : error}\nThe server runs without it; its command is ${helperParts(installed).command}`);
        }
        afterRestart();
      } finally {
        interruptible();
        rmSync(written, { force: true });
        unlock();
      }
    },
    async uninstall() {
      needSession();
      notACheckouts();
      const unlock = holdUpdates(state);
      try {
        await stop();
        rmSync(plist, { force: true });
        link.remove();
        // The copy and what updates keep beside it, as the app's own removal does.
        for (const suffix of ["", ".next", ".previous", ".failed"]) rmSync(`${installed}${suffix}`, { recursive: true, force: true });
        rmSync(join(state, "app.json"), { force: true });
        say(`removed the service and the program. Your data is still in ${home.root}`);
      } finally {
        unlock();
      }
    },
    restart({ wait } = { wait: true }) {
      needSession();
      notACheckouts();
      // Without waiting: the server drains and exits, and launchd (KeepAlive) starts it again.
      if (wait) must("launchctl", ["kickstart", "-k", target], 200_000);
      else must("launchctl", ["kill", "SIGTERM", target]);
    },
    status(): CommandResult {
      const { status, output } = exec("launchctl", ["print", target]);
      if (status !== 0) return { status, output: nobodySignedIn(exec, uid) ? NOBODY_SIGNED_IN : "the service is not loaded" };
      const lines = output.match(/^\t(state|pid|last exit code|runs) = .*$/gm) ?? [];
      return { status, output: [`${copies.releaseOf(installed)?.id ?? "no release"}  ${installed}`, ...lines.map((line) => line.trim())].join("\n") };
    },
  };
}
