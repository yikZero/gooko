// The Mac's copy of the server as a LaunchAgent (docs/server.md): where the parts of `Gooko Server.app` are, the plist
// that runs it, and whose service a plist is. Read by `gooko-server service` (src/standalone/launchd.ts) and by the
// desktop app (apps/desktop/electron/server-install.ts), which set up the same service.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import identity from "../../apps/desktop/electron/identity.json" with { type: "json" };
import { FALLBACK_PATH } from "../login-path.ts";

export const LABEL = identity.launchdLabel;
export const HELPER_NAME = "Gooko Server.app";

export const helperParts = (helper: string) => {
  const resources = join(helper, "Contents", "Resources");
  return {
    launcher: join(helper, "Contents", "MacOS", "gooko-server"),
    server: join(resources, "server"),
    node: join(resources, "node"),
    bin: join(resources, "bin"),
    /** The command (scripts/gooko-server.sh). */
    command: join(resources, "gooko-server"),
  };
};

export const agentPlist = (userHome = homedir()): string => join(userHome, "Library", "LaunchAgents", `${LABEL}.plist`);

const xml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/**
 * The LaunchAgent of the copy at `helper`, for the server directory `state`. Its PATH is the copy's own tools (rg, fd)
 * and the fixed fallback; the server adds the login shell's when it starts, so a tool installed later is found after a
 * restart.
 */
export function launchAgent({ helper, state, userHome = homedir() }: { helper: string; state: string; userHome?: string }): string {
  const parts = helperParts(helper);
  const log = join(state, "logs", "gooko.log");
  const strings = (values: readonly string[]) => values.map((v) => `    <string>${xml(v)}</string>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${xml(LABEL)}</string>
  <key>ProgramArguments</key>
  <array>
${strings([parts.launcher, parts.server, join(state, "gooko.env"), parts.node, "src/main.ts"])}
  </array>
  <key>AssociatedBundleIdentifiers</key>
  <array>
${strings([identity.appId, identity.serverAppId])}
  </array>
  <key>ProcessType</key><string>Interactive</string>
  <key>WorkingDirectory</key><string>${xml(state)}</string>
  <key>EnvironmentVariables</key>
  <dict>
    <key>PATH</key><string>${xml([parts.bin, ...FALLBACK_PATH].join(":"))}</string>
    <key>HOME</key><string>${xml(userHome)}</string>
    <key>GOOKO_HOME</key><string>${xml(dirname(state))}</string>
    <key>LANG</key><string>en_US.UTF-8</string>
    <key>LC_ALL</key><string>en_US.UTF-8</string>
  </dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>ExitTimeOut</key><integer>180</integer>
  <key>StandardOutPath</key><string>${xml(log)}</string>
  <key>StandardErrorPath</key><string>${xml(log)}</string>
</dict>
</plist>
`;
}

/**
 * Whose service the LaunchAgent at `plist` is: the copy's at `helper` (`app`), a checkout's (`source`), or none. One
 * that cannot be read counts as a checkout's: not ours to replace.
 */
export function agentOwner(plist: string, helper: string): "app" | "source" | undefined {
  if (!existsSync(plist)) return undefined;
  try {
    const json = JSON.parse(execFileSync("plutil", ["-convert", "json", "-o", "-", plist], { encoding: "utf8", timeout: 5_000 }));
    const args: unknown[] = Array.isArray(json.ProgramArguments) ? json.ProgramArguments : [];
    const parts = helperParts(helper);
    return args[0] === parts.launcher && args[1] === parts.server ? "app" : "source";
  } catch {
    return "source";
  }
}
