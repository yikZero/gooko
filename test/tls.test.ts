// The server's certificate (src/tls.ts): an iPhone reads it with Apple's own network code.
import assert from "node:assert/strict";
import { X509Certificate } from "node:crypto";
import { join } from "node:path";
import { test } from "node:test";
import { ensureTlsIdentity } from "../src/tls.ts";
import { scratch } from "./helpers.ts";

test("the certificate names its curve, made with macOS's own openssl too: Apple's apps refuse one that spells it out", () => {
  const before = process.env.PATH;
  // A Mac without Homebrew: /usr/bin/openssl is the only one.
  process.env.PATH = "/usr/bin:/bin";
  try {
    const { raw } = new X509Certificate(ensureTlsIdentity(join(scratch("tls-curve"), "tls")).cert);
    assert.ok(raw.includes(Buffer.from("06082a8648ce3d030107", "hex")), "prime256v1 by its name");
    assert.ok(!raw.includes(Buffer.from("06072a8648ce3d0101", "hex")), "no prime field written out");
  } finally {
    process.env.PATH = before;
  }
});
