import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";

test("a malformed path gets a 400 and the server keeps running", async (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-server-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const child = spawn(
    process.execPath,
    [path.resolve("src/cli.js"), root, "--port", "0", "--no-open"],
    { env: { ...process.env, HOME: root, USERPROFILE: root } },
  );
  t.after(() => child.kill());
  const port = await new Promise((resolve, reject) => {
    child.stdout.on("data", (data) => {
      const found = String(data).match(/127\.0\.0\.1:(\d+)/);
      if (found) resolve(Number(found[1]));
    });
    child.on("exit", () => reject(new Error("The server stopped.")));
  });
  const status = (requestPath) =>
    new Promise((resolve, reject) => {
      http
        .get({ host: "127.0.0.1", port, path: requestPath }, (res) => {
          res.resume();
          resolve(res.statusCode);
        })
        .on("error", reject);
    });
  assert.equal(await status("//"), 400);
  assert.equal(await status("/api/skills"), 200);
});
