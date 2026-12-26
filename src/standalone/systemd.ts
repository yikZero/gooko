// The standalone server (docs/server.md) as a systemd user service: `gooko-server service install` puts the package it
// runs from at ~/.gooko/server/release and starts it from there, at boot and after a crash. Nothing here needs root.
//
// What the unit relies on:
//   - SIGTERM is the restart (`GOOKO_SERVICE_RESTART=signal`, src/update/control.ts): the server drains and exits, and
//     `Restart=always` starts whatever is installed by then.
//   - `KillMode=process`: only the server is stopped. A conversation's background jobs and the updater, which the server
//     started, go on over its restart; Pi's processes end with their input.
//   - gooko.env is read by the launcher (scripts/gooko-server.sh), as a shell reads it, not by systemd.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, userInfo } from "node:os";
import { dirname, join } from "node:path";
import type { GookoHome } from "../home.ts";
import { INSTALL_DIR, readReleaseFile } from "../release.ts";
import { compareReleases } from "../shared/version.ts";
import { packageCopies } from "../update/standalone-source.ts";
import { liveStatus } from "../update/system.ts";
import { commandLink, commandLinkPath } from "./command-link.ts";
import { execSystem, holdUpdates, type Service, type ServiceOptions, START_TIMEOUT_MS, waitForRelease } from "./service.ts";

export const UNIT = "gooko-server.service";
/** The drain of a stop (src/main.ts) fits in it. */
const STOP_SECONDS = 180;

export interface ServicePaths {
  readonly root: string;
  /** The package the service runs. */
  readonly installed: string;
  readonly log: string;
  readonly unit: string;
  /** The command on the person's PATH. */
  readonly link: string;
}

export function servicePaths(home: Pick<GookoHome, "root">, userHome = homedir(), configHome = process.env.XDG_CONFIG_HOME): ServicePaths {
  return {
    root: home.root,
    installed: join(home.root, "server", "release"),
    log: join(home.root, "server", "logs", "gooko.log"),
    unit: join(configHome || join(userHome, ".config"), "systemd", "user", UNIT),
    link: commandLinkPath(userHome),
  };
}

/** `%` starts a specifier in every value of a unit. */
const plain = (value: string) => value.replaceAll("%", "%%");
/** One quoted word of `ExecStart` or `Environment`. */
const word = (value: string) => `"${plain(value).replaceAll("\\", "\\\\").replaceAll('"', '\\"')}"`;

export function unitFile(paths: ServicePaths): string {
  return `[Unit]
Description=Gooko server
# A server that keeps failing (a full disk, a port in use) is tried again until it is fixed.
StartLimitIntervalSec=0

[Service]
ExecStart=${word(join(paths.installed, "gooko-server")).replaceAll("$", "$$$$")} run
WorkingDirectory=${plain(join(paths.root, "server"))}
Environment=${word(`GOOKO_HOME=${paths.root}`)} GOOKO_SERVICE_RESTART=signal LANG=C.UTF-8
Restart=always
RestartSec=2
KillMode=process
TimeoutStopSec=${STOP_SECONDS}
OOMPolicy=continue
StandardOutput=append:${plain(paths.log)}
StandardError=append:${plain(paths.log)}

[Install]
WantedBy=default.target
`;
}

export interface SystemdOptions extends ServiceOptions {
  readonly paths?: ServicePaths;
}

export function systemdService(options: SystemdOptions): Service {
  const { home, exec = execSystem, say = console.log, startTimeoutMs = START_TIMEOUT_MS } = options;
  const paths = options.paths ?? servicePaths(home);
  const from = options.from ?? dirname(INSTALL_DIR);
  const serverDir = join(home.root, "server");
  const live = options.live ?? (async () => (await liveStatus(serverDir))?.release);
  const { installed } = paths;
  const link = commandLink({ command: join(installed, "gooko-server"), say, userHome: dirname(dirname(dirname(paths.link))) });
  const copies = packageCopies(installed);

  const systemctl = (...args: string[]) => exec("systemctl", ["--user", ...args], (STOP_SECONDS + 20) * 1000);
  const must = (...args: string[]) => {
    const result = systemctl(...args);
    if (result.status !== 0) throw new Error(`systemctl --user ${args.join(" ")} failed: ${result.output}`);
  };
  const needManager = () => {
    const { status, output } = systemctl("show-environment");
    if (status !== 0) {
      throw new Error(
        `systemd's user services are not available here (${output || "no answer"}).\nIn a container, or under another supervisor, run \`gooko-server run\` in the foreground instead; docs/server.md says how.`,
      );
    }
  };

  /** Starts it again after a boot without a login; systemd asks an administrator on some machines. */
  const linger = () => {
    const user = userInfo().username;
    exec("loginctl", ["enable-linger", user]);
    if (!/Linger=yes/.test(exec("loginctl", ["show-user", user, "--property=Linger"]).output))
      say(`\nIt stops when you log out, and does not start at boot, until you run once:\n  sudo loginctl enable-linger ${user}`);
  };

  return {
    async install() {
      const release = readReleaseFile(join(from, "server"));
      if (release?.kind !== "standalone") throw new Error(`${from} is not the server's package; see docs/server.md`);
      needManager();
      const unlock = holdUpdates(serverDir);
      try {
        mkdirSync(dirname(paths.log), { recursive: true, mode: 0o700 });
        const target = copies.releaseOf(from)!;
        const current = copies.releaseOf(installed);
        const inPlace = from === installed;
        if (!inPlace && current && compareReleases(target, current) === -1)
          throw new Error(`${current.id} is installed, which is newer than ${target.id}: an older server may not read its data`);
        if (!inPlace) {
          rmSync(copies.next, { recursive: true, force: true });
          const copied = exec("cp", ["-a", from, copies.next], 10 * 60_000);
          if (copied.status !== 0) throw new Error(`copying the package to ${copies.next} failed: ${copied.output}`);
        }
        mkdirSync(dirname(paths.unit), { recursive: true });
        // Written before the stop: from here on, whatever fails, `service install` again puts it right.
        writeFileSync(paths.unit, unitFile(paths), { mode: 0o644 });
        must("daemon-reload");
        if (systemctl("is-active", "--quiet", UNIT).status === 0) say("stopping the running server (running turns finish first)");
        systemctl("stop", UNIT);
        if (!inPlace) copies.swapIn();
        link.make();
        must("enable", UNIT);
        must("start", UNIT);
        await waitForRelease({ live, id: target.id, timeoutMs: startTimeoutMs, log: paths.log });
        say(`Gooko server ${target.id} is running`);
        linger();
      } finally {
        unlock();
      }
    },
    uninstall() {
      needManager();
      const unlock = holdUpdates(serverDir);
      try {
        systemctl("disable", "--now", UNIT);
        rmSync(paths.unit, { force: true });
        must("daemon-reload");
        link.remove();
        say(`removed the service. Your data and the program are still in ${home.root}`);
      } finally {
        unlock();
      }
    },
    restart({ wait } = { wait: true }) {
      needManager();
      must("restart", ...(wait ? [] : ["--no-block"]), UNIT);
    },
    status: () => systemctl("status", "--no-pager", "--lines=0", UNIT),
  };
}
