import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { appVersion } from "./assets.js";

const repo = "ikaushiksharma/skill-atlas";

async function download(url, timeout = 30000) {
  const response = await fetch(url, {
    headers: { "User-Agent": "skill-atlas-updater" },
    signal: AbortSignal.timeout(timeout),
  });
  if (!response.ok) throw new Error(`GitHub returned HTTP ${response.status} for ${url}`);
  return response;
}

export async function update() {
  if (!globalThis.__SKILL_ATLAS_ASSETS__)
    throw new Error("Source checkout detected. Run git pull --ff-only, npm ci and npm run build in the repository.");
  return updateExecutable(fs.realpathSync(process.execPath), appVersion());
}

export async function updateExecutable(executable, current) {
  const release = await download(`https://api.github.com/repos/${repo}/releases/latest`);
  const { tag_name: tag } = await release.json();
  if (!/^v\d+\.\d+\.\d+$/.test(tag)) throw new Error("Unexpected release version.");
  const version = tag.slice(1);
  const installed = current.split(".").map(Number);
  const difference = version.split(".").map((n, i) => Number(n) - installed[i]).find(Boolean);
  if (!(difference > 0)) return `Skill Atlas v${current} is up to date.`;

  const windows = process.platform === "win32";
  const platform = windows ? "windows" : process.platform;
  const asset = `skill-atlas-${platform}-${process.arch}${windows ? ".exe" : ""}`;
  const base = `https://github.com/${repo}/releases/download/${tag}`;
  const sums = await (await download(`${base}/SHA256SUMS`)).text();
  const expected = sums.split(/\r?\n/).map(line => line.trim().split(/\s+/))
    .find(([, name]) => name === asset)?.[0];
  if (!expected || !/^[a-f0-9]{64}$/.test(expected))
    throw new Error(`No valid checksum for ${asset} in ${tag}.`);

  console.log(`Downloading Skill Atlas ${tag}…`);
  const bytes = Buffer.from(await (await download(`${base}/${asset}`, 300000)).arrayBuffer());
  if (createHash("sha256").update(bytes).digest("hex") !== expected)
    throw new Error("Checksum mismatch. The update was discarded.");

  const dir = fs.mkdtempSync(path.join(path.dirname(executable), ".skill-atlas-"));
  const staged = path.join(dir, asset);
  const backup = path.join(dir, "previous.exe");
  try {
    fs.writeFileSync(staged, bytes, { mode: 0o755 });
    const output = execFileSync(staged, ["--version"], { encoding: "utf8", timeout: 15000 });
    if (output.trim() !== `skill-atlas ${version}`)
      throw new Error("Downloaded executable reports an unexpected version.");

    // Windows permits renaming a running image but may block overwriting it.
    if (windows) fs.renameSync(executable, backup);
    try {
      fs.renameSync(staged, executable);
    } catch (error) {
      if (windows) fs.renameSync(backup, executable);
      throw error;
    }
    if (windows) {
      try { fs.unlinkSync(backup); }
      catch { console.warn(`After closing Skill Atlas, you can remove ${dir}.`); }
    }
  } finally {
    // Never remove a backup if Windows prevented rollback.
    fs.rmSync(staged, { force: true });
    if (!fs.existsSync(backup)) fs.rmdirSync(dir);
  }
  return `Updated Skill Atlas from v${current} to ${tag}. Restart any running Skill Atlas sessions.`;
}
