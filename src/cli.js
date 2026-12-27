#!/usr/bin/env node
import { update } from "./update.js";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { readAsset, appVersion } from "./assets.js";
import { snapshot } from "./snapshot.js";
import { createManager } from "./manager.js";
import { randomBytes } from "node:crypto";

const args = process.argv.slice(2),
  roots = [];
let port = 4317,
  depth = 6,
  open = true,
  asJson = false,
  snapshotPath,
  explicitPort = false;
function fail(message) {
  console.error(message);
  process.exit(1);
}
if (args.includes("--update")) {
  if (args.length !== 1) fail("Run skill-atlas --update on its own.");
  try {
    console.log(await update());
    process.exit(0);
  } catch (error) {
    fail(`Update failed: ${error.message}`);
  }
}
for (let i = 0; i < args.length; i++) {
  const arg = args[i];
  if (arg === "--version" || arg === "-v" || arg === "version") {
    console.log(`skill-atlas ${appVersion()}`);
    process.exit(0);
  }
  if (arg === "--help" || arg === "-h") {
    console.log(
      "Skill Atlas — local skill inventory\n\nUsage: skill-atlas [PATH ...] [--root PATH] [--port 4317] [--depth 6] [--no-open] [--json] [--snapshot FILE] [--version]\n       skill-atlas --update\n\nScans global skills plus the current directory and its descendant projects.\nRepeat --root to scan additional workspaces. --json prints an inventory and exits.\n--snapshot FILE saves a standalone HTML inventory and exits.\n--update installs the latest stable standalone release and exits.\nCached plugins are inventoried; their activation is not verified.",
    );
    process.exit(0);
  } else if (arg === "--root") {
    if (!args[i + 1] || args[i + 1].startsWith("--"))
      fail("--root needs a path");
    roots.push(path.resolve(args[++i]));
  } else if (arg === "--port") {
    port = Number(args[++i]);
    explicitPort = true;
  } else if (arg === "--depth") depth = Number(args[++i]);
  else if (arg === "--no-open") open = false;
  else if (arg === "--json") asJson = true;
  else if (arg === "--snapshot") {
    if (!args[i + 1] || args[i + 1].startsWith("--"))
      fail("--snapshot needs an output file");
    snapshotPath = path.resolve(args[++i]);
  } else if (!arg.startsWith("-")) roots.push(path.resolve(arg));
  else fail(`Unknown option: ${arg}. See --help.`);
}
if (!Number.isInteger(port) || port < 0 || port > 65535)
  fail("Port must be an integer from 0 to 65535.");
if (!Number.isInteger(depth) || depth < 0 || depth > 20)
  fail("Depth must be an integer from 0 to 20.");
if (!roots.length) roots.push(process.cwd());
for (const root of roots) {
  try {
    if (!fs.statSync(root).isDirectory()) fail(`Not a directory: ${root}`);
  } catch {
    fail(`Directory not found: ${root}`);
  }
}
const options = { roots, depth };
const manager = createManager(options);
const sessionToken = randomBytes(32).toString("hex");
let inventory = manager.inventory();
if (asJson) {
  console.log(JSON.stringify(inventory, null, 2));
  process.exit(0);
}
if (snapshotPath) {
  try {
    fs.writeFileSync(snapshotPath, snapshot(inventory));
  } catch (e) {
    fail(`Could not save snapshot: ${e.message}`);
  }
  console.log(`Saved ${inventory.stats.skills} skills to ${snapshotPath}`);
  process.exit(0);
}
const assets = {
  "/": ["index.html", "text/html"],
  "/app.js": ["app.js", "text/javascript"],
  "/style.css": ["style.css", "text/css"],
};
const server = http.createServer(async (req, res) => {
  const host = req.headers.host;
  if (
    !host ||
    !["127.0.0.1", "localhost"].some(
      (h) => host === `${h}:${server.address().port}`,
    )
  ) {
    res.writeHead(403).end("Invalid host");
    return;
  }
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; font-src 'self' data:; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  // A path such as "//" is not a valid URL, and throwing here would end the process.
  const url = URL.canParse(req.url, "http://localhost")
    ? new URL(req.url, "http://localhost")
    : null;
  if (!url) {
    res.writeHead(400).end("Bad request");
    return;
  }
  if (url.pathname === "/api/session" && req.method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ token: sessionToken }));
    return;
  }
  if (url.pathname === "/api/manage" && req.method === "POST") {
    const origin = req.headers.origin;
    if (
      origin !== `http://${host}` ||
      req.headers["x-skill-atlas-token"] !== sessionToken ||
      !req.headers["content-type"]?.startsWith("application/json")
    ) {
      res.writeHead(403).end("Forbidden");
      return;
    }
    try {
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 16384) throw new Error("Request too large.");
      }
      const input = JSON.parse(body);
      const result =
        input.phase === "preview"
          ? manager.prepare(input)
          : input.phase === "apply"
            ? manager.apply(input.id)
            : (() => {
                throw new Error("Unknown request.");
              })();
      if (result.inventory) inventory = result.inventory;
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(result));
    } catch (e) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: e.message }));
    }
    return;
  }
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405).end();
    return;
  }
  if (url.pathname === "/api/skills") {
    if (url.searchParams.has("refresh")) inventory = manager.inventory();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(req.method === "HEAD" ? undefined : JSON.stringify(inventory));
    return;
  }
  const asset = assets[url.pathname];
  if (!asset) {
    res.writeHead(404).end("Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": `${asset[1]}; charset=utf-8` });
  res.end(req.method === "HEAD" ? undefined : readAsset(asset[0]));
});
server.on("close", () => manager.close());
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () => {
    manager.close();
    server.close(() => process.exit(0));
  });
server.on("error", (e) => {
  if (e.code === "EADDRINUSE" && !explicitPort) {
    port = 0;
    server.listen(0, "127.0.0.1");
    return;
  }
  console.error(
    e.code === "EADDRINUSE"
      ? `Port ${port} is in use. Try --port ${port + 1}.`
      : `${e.message}\nYou can save an offline UI with --snapshot skills.html.`,
  );
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () => {
  const url = `http://127.0.0.1:${server.address().port}`;
  console.log(
    `\nSkill Atlas  ${url}\n${inventory.stats.skills} skills · ${inventory.stats.packs} groups · ${inventory.stats.installations} installations\nWorkspace: ${roots.join(", ")}\nPress Ctrl+C to stop.\n`,
  );
  if (open) {
    const command =
      process.platform === "darwin"
        ? "open"
        : process.platform === "win32"
          ? "explorer.exe"
          : "xdg-open";
    const child = spawn(command, [url], { stdio: "ignore" });
    child.on("error", () => console.log(`Open ${url} in your browser.`));
    child.unref();
  }
});
