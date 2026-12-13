import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { execFileSync } from "node:child_process";
const root = new URL("../", import.meta.url);
process.chdir(fileURLToPath(root));
const target = process.argv[2] || `bun-${process.platform}-${process.arch}`;
const supported = [
  "bun-darwin-arm64",
  "bun-darwin-x64",
  "bun-linux-arm64",
  "bun-linux-x64-baseline",
  "bun-windows-x64-baseline",
];
if (!supported.includes(target))
  throw new Error(`Unsupported target: ${target}`);
const name = target.replace(/^bun-/, "").replace(/-baseline$/, "");
const output = `dist/skill-atlas-${name}${name.startsWith("windows") ? ".exe" : ""}`;
fs.mkdirSync(".build", { recursive: true });
fs.mkdirSync("dist", { recursive: true });
const assets = Object.fromEntries(
  ["index.html", "style.css", "app.js"].map((n) => [
    n,
    fs.readFileSync(`public/${n}`, "utf8"),
  ]),
);
const version = JSON.parse(fs.readFileSync("package.json")).version;
fs.writeFileSync(
  ".build/standalone.js",
  `globalThis.__SKILL_ATLAS_ASSETS__=${JSON.stringify(assets)};\nglobalThis.__SKILL_ATLAS_VERSION__=${JSON.stringify(version)};\nawait import('../src/cli.js');\n`,
);
execFileSync(
  "bun",
  [
    "build",
    "--compile",
    `--target=${target}`,
    "--minify",
    ".build/standalone.js",
    "--outfile",
    output,
  ],
  { stdio: "inherit" },
);
console.log(path.resolve(output));
