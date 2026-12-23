import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { updateExecutable } from "../src/update.js";

test("updates in place only after checking the checksum and executable version", {
  skip: process.platform === "win32",
}, async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "atlas update "));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const target = path.join(dir, "custom-name");
  fs.writeFileSync(target, "original");
  const asset = `skill-atlas-${process.platform}-${process.arch}`;
  let binary = "#!/bin/sh\necho skill-atlas 1.1.4\n";
  let checksum = "0".repeat(64);
  const fetch = t.mock.method(globalThis, "fetch", async url => {
    if (url.endsWith("/releases/latest")) return Response.json({ tag_name: "v1.1.4" });
    assert.ok(url.includes("/download/v1.1.4/"));
    if (url.endsWith("/SHA256SUMS")) return new Response(`${checksum}  ${asset}\n`);
    assert.ok(url.endsWith("/" + asset));
    return new Response(binary);
  });
  for (const version of ["1.1.4", "1.2.0", "1.1.10"])
    assert.match(await updateExecutable(target, version), /up to date/);
  assert.equal(fetch.mock.callCount(), 3);
  await assert.rejects(updateExecutable(target, "1.1.3"), /Checksum mismatch/);
  assert.equal(fs.readFileSync(target, "utf8"), "original");
  binary = binary.replace("1.1.4", "1.1.2");
  checksum = createHash("sha256").update(binary).digest("hex");
  await assert.rejects(updateExecutable(target, "1.1.3"), /unexpected version/);
  assert.equal(fs.readFileSync(target, "utf8"), "original");
  binary = binary.replace("1.1.2", "1.1.4");
  checksum = createHash("sha256").update(binary).digest("hex");
  await updateExecutable(target, "1.1.3");
  assert.equal(fs.readFileSync(target, "utf8"), binary);
  assert.deepEqual(fs.readdirSync(dir), ["custom-name"]);
});
