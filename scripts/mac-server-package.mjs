// The server's own package for a Mac (docs/server.md): `gooko-server-darwin-arm64.tar.gz` and its SHA-256, which hold
// `Gooko Server.app` as the notarized Gooko.app carries it. Nothing is built or signed for it: Apple's ticket for the
// app names the helper too, so stapling it here lets a Mac without a network check it.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { serverPackageName } from "./server-feed.mjs";

/** Packs the server of `appBundle` into `dir`. `staple`: not for a build Apple has not notarized (a dry run). */
export function packMacServer({ appBundle, dir, staple }) {
  const work = mkdtempSync(join(tmpdir(), "gooko-mac-server-"));
  try {
    const helper = join(work, "Gooko Server.app");
    execFileSync("/usr/bin/ditto", [join(appBundle, "Contents", "Helpers", "Gooko Server.app"), helper]);
    if (staple) execFileSync("xcrun", ["stapler", "staple", "-q", helper], { stdio: "inherit" });
    execFileSync("codesign", ["--verify", "--deep", "--strict", helper], { stdio: "inherit" });
    const archive = join(dir, serverPackageName("darwin-arm64"));
    // Without this Mac's extended attributes, which tar would add as files the signature does not know.
    execFileSync("/usr/bin/tar", ["--uid", "0", "--gid", "0", "--no-xattrs", "--no-mac-metadata", "-C", work, "-czf", archive, basename(helper)]);
    writeFileSync(`${archive}.sha256`, `${createHash("sha256").update(readFileSync(archive)).digest("hex")}  ${basename(archive)}\n`);
    return archive;
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}
