import { spawn, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
const binary = path.resolve(process.argv[2]);
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-binary-"));
const home = path.join(temp, "home"),
  project = path.join(temp, "project");
fs.mkdirSync(home);
fs.mkdirSync(project);
const skill = path.join(project, ".claude/skills/demo");
fs.mkdirSync(skill, { recursive: true });
fs.writeFileSync(
  path.join(skill, "SKILL.md"),
  "---\nname: demo\ndescription: Smoke test\n---\nHello",
);
const env = { ...process.env, HOME: home, USERPROFILE: home };
let child;
try {
  const run = (args) =>
    execFileSync(binary, args, {
      cwd: temp,
      env,
      encoding: "utf8",
      timeout: 30000,
    });
  assert.match(run(["--version"]), /^skill-atlas \d+\.\d+\.\d+/);
  assert.match(run(["--help"]), /Usage:/);
  const inventory = JSON.parse(run([project, "--json"]));
  assert.ok(inventory.skills.some((s) => s.name === "demo"));
  const snapshot = path.join(temp, "snapshot.html");
  run([project, "--snapshot", snapshot]);
  assert.match(fs.readFileSync(snapshot, "utf8"), /SKILL_ATLAS_SNAPSHOT/);
  child = spawn(binary, [project, "--no-open", "--port", "0"], {
    cwd: temp,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  const url = await new Promise((resolve, reject) => {
    let output = "";
    const timer = setTimeout(
      () => reject(new Error("Server startup timed out")),
      30000,
    );
    child.stdout.on("data", (chunk) => {
      output += chunk;
      const match = output.match(/http:\/\/127\.0\.0\.1:\d+/);
      if (match) {
        clearTimeout(timer);
        resolve(match[0]);
      }
    });
    child.on("error", reject);
    child.on("exit", (code) => {
      clearTimeout(timer);
      reject(new Error(`Server exited: ${code}`));
    });
  });
  for (const resource of ["/", "/app.js", "/style.css", "/api/skills"]) {
    const response = await fetch(url + resource);
    assert.equal(response.status, 200);
    assert.ok((await response.text()).length > 100);
  }
  console.log(
    "Standalone smoke test passed: version, positional project, JSON, embedded UI, snapshot, server.",
  );
} finally {
  if (child) {
    child.kill();
    await new Promise((resolve) => {
      if (child.exitCode !== null) return resolve();
      child.once("exit", resolve);
    });
  }
  fs.rmSync(temp, { recursive: true, force: true });
}
