import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
const root = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-installer-"));
const expectedVersion = JSON.parse(
  fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
).version;
const binary = path.resolve(process.argv[2] || "dist/skill-atlas-darwin-arm64");
try {
  const bin = path.join(root, "bin"),
    fixtures = path.join(root, "fixtures"),
    dest = path.join(root, "install directory");
  fs.mkdirSync(bin);
  fs.mkdirSync(fixtures);
  const platform = process.platform === "darwin" ? "darwin" : "linux";
  const asset = `skill-atlas-${platform}-${process.arch}`;
  fs.copyFileSync(binary, path.join(fixtures, asset));
  const hash = createHash("sha256")
    .update(fs.readFileSync(binary))
    .digest("hex");
  fs.writeFileSync(path.join(fixtures, "SHA256SUMS"), `${hash}  ${asset}\n`);
  fs.writeFileSync(
    path.join(bin, "curl"),
    `#!/usr/bin/env python3\nimport os,sys,shutil\nshutil.copyfile(os.path.join(os.environ['ATLAS_FIXTURES'],sys.argv[-3].rsplit('/',1)[-1]),sys.argv[-1])\n`,
    { mode: 0o755 },
  );
  const env = {
    ...process.env,
    PATH: bin + path.delimiter + process.env.PATH,
    ATLAS_FIXTURES: fixtures,
    SKILL_ATLAS_INSTALL_DIR: dest,
    SKILL_ATLAS_VERSION: expectedVersion,
  };
  execFileSync("sh", ["install.sh"], { env, stdio: "pipe" });
  assert.match(
    execFileSync(path.join(dest, "skill-atlas"), ["--version"], {
      encoding: "utf8",
    }),
    new RegExp(expectedVersion.replaceAll(".", "\\.")),
  );
  fs.writeFileSync(
    path.join(fixtures, "SHA256SUMS"),
    `${"0".repeat(64)}  ${asset}\n`,
  );
  const failed = spawnSync("sh", ["install.sh"], { env, encoding: "utf8" });
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /Checksum mismatch/);
  assert.equal(
    createHash("sha256")
      .update(fs.readFileSync(path.join(dest, "skill-atlas")))
      .digest("hex"),
    hash,
  );
  console.log(
    "Installer checks passed: install to a path with spaces, version pinning, checksum rejection, existing binary preserved.",
  );
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}
