// The server on a Mac without the app: `gooko-server service` (src/standalone/launchd.ts, with launchctl and codesign
// faked) and whether a newer app on that Mac is where its update comes from (src/update/app-source.ts).
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { gookoHome } from "../src/home.ts";
import { cliCommand } from "../src/release.ts";
import { agentOwner, agentPlist, helperParts, launchAgent } from "../src/standalone/launch-agent.ts";
import { launchdService } from "../src/standalone/launchd.ts";
import type { Exec } from "../src/standalone/service.ts";
import { newerApp } from "../src/update/app-source.ts";
import { scratch } from "./helpers.ts";

function helper(path: string, build: number): string {
  const { server } = helperParts(path);
  mkdirSync(server, { recursive: true });
  writeFileSync(join(server, "release.json"), JSON.stringify({ version: "0.7.0", build }));
  return path;
}
const buildAt = (path: string) => (JSON.parse(readFileSync(join(helperParts(path).server, "release.json"), "utf8")) as { build: number }).build;

function mac(name: string, answers: { signedIn?: boolean; stops?: boolean; loads?: (build: number) => boolean } = {}) {
  const userHome = scratch(name);
  const home = gookoHome({ GOOKO_HOME: join(userHome, ".gooko") });
  const installed = join(home.root, "server", "Gooko Server.app");
  const plist = agentPlist(userHome);
  const calls: string[] = [];
  const said: string[] = [];
  let running: number | undefined;
  const exec: Exec = (command, args) => {
    const call = [command, ...args].join(" ");
    calls.push(call);
    if (command.endsWith("ditto")) {
      const { status, stderr } = spawnSync("cp", ["-R", ...args], { encoding: "utf8" });
      return { status, output: stderr };
    }
    if (command === "defaults") return { status: 1, output: "autoLoginUser does not exist" };
    if (call === "launchctl print gui/501") return { status: answers.signedIn === false ? 125 : 0, output: "" };
    if (call.startsWith("launchctl print ")) return { status: running === undefined ? 113 : 0, output: "" };
    if (args[0] === "bootout" && answers.stops !== false) running = undefined;
    if (args[0] === "bootstrap") {
      if (answers.loads?.(buildAt(installed)) === false) return { status: 5, output: "Bootstrap failed: 5: Input/output error" };
      running = buildAt(installed);
    }
    return { status: 0, output: "" };
  };
  const service = (build: number) =>
    launchdService({
      home,
      userHome,
      uid: 501,
      from: helper(join(userHome, `download-${build}`, "Gooko Server.app"), build),
      exec,
      say: (line) => said.push(line),
      live: async () => (running === undefined ? undefined : `0.7.0+${running}`),
      startTimeoutMs: 0,
      pollMs: 0,
    });
  return { userHome, installed, plist, calls, said, service, running: () => running };
}
const onMac = { skip: process.platform !== "darwin" };

test("installing on a Mac sets up the service the app would, and a newer one keeps the one before", onMac, async () => {
  const { userHome, installed, plist, said, service, running } = mac("launchd-install");
  await service(300).install();
  assert.equal(running(), 300);
  assert.equal(agentOwner(plist, installed), "app");
  assert.equal(readlinkSync(join(userHome, ".local", "bin", "gooko-server")), helperParts(installed).command);
  assert.match(said.join("\n"), /waits until you sign in/);
  await service(301).install();
  assert.equal(running(), 301);
  assert.equal(buildAt(`${installed}.previous`), 300);
});

test("an older package neither replaces nor stops a Mac's server", onMac, async () => {
  const { installed, calls, service, running } = mac("launchd-older");
  await service(301).install();
  calls.length = 0;
  await assert.rejects(service(300).install(), /0\.7\.0\+301 is installed, which is newer/);
  assert.equal(running(), 301);
  assert.equal(buildAt(installed), 301);
  assert.ok(!calls.some((call) => call.includes("bootout")), calls.join("\n"));
});

test("a checkout's service is neither replaced nor removed", onMac, async () => {
  const { userHome, installed, plist, calls, service } = mac("launchd-checkout");
  mkdirSync(dirname(plist), { recursive: true });
  const checkout = launchAgent({ helper: installed, state: join(userHome, ".gooko", "server") }).replace(
    `${helperParts(installed).server}<`,
    "/Users/me/gooko<",
  );
  writeFileSync(plist, checkout);
  await assert.rejects(service(300).install(), /runs from a checkout/);
  await assert.rejects(async () => service(300).uninstall(), /runs from a checkout/);
  assert.throws(() => service(300).restart(), /runs from a checkout/);
  assert.equal(readFileSync(plist, "utf8"), checkout);
  assert.ok(!calls.some((call) => /bootout|bootstrap|enable|kick|kill/.test(call)), calls.join("\n"));
});

test("with nobody signed in at the Mac nothing is installed, and what to do is said", onMac, async () => {
  const { installed, plist, service } = mac("launchd-nobody", { signedIn: false });
  await assert.rejects(service(300).install(), /not signed in at this Mac/);
  assert.ok(!existsSync(installed) && !existsSync(plist));
});

test("a server that does not stop is not replaced under its feet", onMac, async () => {
  const { installed, service } = mac("launchd-stuck", { stops: false });
  await service(300).install();
  await assert.rejects(service(301).install(), /did not stop/);
  assert.equal(buildAt(installed), 300);
});

test("when the new server's service does not load, the one before runs again", onMac, async () => {
  const { installed, service, running } = mac("launchd-back", { loads: (build) => build !== 301 });
  await service(300).install();
  await assert.rejects(service(301).install(), /Bootstrap failed/);
  assert.equal(running(), 300);
  assert.equal(buildAt(installed), 300);
});

test("a ~/.local/bin that cannot be written to does not keep the server from running", onMac, async () => {
  const { userHome, said, service, running } = mac("launchd-link");
  mkdirSync(join(userHome, ".local"), { recursive: true });
  writeFileSync(join(userHome, ".local", "bin"), "a file");
  await service(300).install();
  assert.equal(running(), 300);
  assert.match(said.join("\n"), /The server runs without it/);
});

test("removing it leaves the data", onMac, async () => {
  const { userHome, installed, plist, service, running } = mac("launchd-remove");
  await service(300).install();
  writeFileSync(join(dirname(installed), "app.sqlite"), "data");
  await service(300).uninstall();
  assert.equal(running(), undefined);
  assert.ok(!existsSync(installed) && !existsSync(plist) && !existsSync(join(userHome, ".local", "bin", "gooko-server")));
  assert.equal(readFileSync(join(dirname(installed), "app.sqlite"), "utf8"), "data");
});

test("the command a person is told is one that runs where they are", () => {
  const home = scratch("cli-command");
  const server = join(home, "Gooko Server.app", "Contents", "Resources", "server");
  helper(join(home, "Gooko Server.app"), 300);
  const env = { HOME: home, PATH: "/usr/bin:/bin" };
  assert.equal(cliCommand(env, server), `"${join(dirname(server), "gooko-server")}"`, "set up by the app, with no link");
  const bin = join(home, ".local", "bin");
  mkdirSync(bin, { recursive: true });
  writeFileSync(join(bin, "gooko-server"), "");
  assert.equal(cliCommand(env, server), "~/.local/bin/gooko-server");
  assert.equal(cliCommand({ ...env, PATH: `${env.PATH}:${bin}` }, server), "gooko-server");
});

test("a Mac's update comes from an app that carries a newer server, and otherwise from the release", () => {
  const root = scratch("newer-app");
  const app = helper(join(root, "Gooko.app", "Contents", "Helpers", "Gooko Server.app"), 301);
  assert.equal(newerApp(root, "0.7.0+300", app), app);
  assert.equal(newerApp(root, "0.7.0+301", app), undefined, "the app has nothing newer");
  assert.equal(newerApp(root, "0.8.0+290", app), undefined, "an app left behind");
  assert.equal(newerApp(root, "0.7.0+300", join(root, "deleted.app")), undefined);
  // The server does not answer: a fix it needs may be in the release only.
  helper(join(root, "Gooko Server.app"), 301);
  assert.equal(newerApp(root, undefined, app), undefined);
  helper(join(root, "Gooko Server.app"), 300);
  assert.equal(newerApp(root, undefined, app), app);
});
