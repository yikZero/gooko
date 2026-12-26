// `gooko-server` for the person's shell: made by `gooko-server service install` and by the desktop app when it sets up
// its server (apps/desktop/electron/server-install.ts), so this imports nothing of the server.
import { lstatSync, mkdirSync, readlinkSync, rmSync, symlinkSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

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
