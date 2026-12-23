import { build } from "esbuild";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
const root = fileURLToPath(new URL(".", import.meta.url));
execFileSync(
  process.execPath,
  [
    `${root}node_modules/@tailwindcss/cli/dist/index.mjs`,
    "-i",
    "ui/style.css",
    "-o",
    "public/style.css",
    "--minify",
  ],
  { cwd: root, stdio: "inherit" },
);
const font = fs.readFileSync(
  new URL(
    "node_modules/@fontsource-variable/geist/files/geist-latin-wght-normal.woff2",
    import.meta.url,
  ),
);
fs.appendFileSync(
  new URL("public/style.css", import.meta.url),
  `\n@font-face{font-family:'Geist Variable';font-style:normal;font-weight:100 900;font-display:swap;src:url(data:font/woff2;base64,${font.toString("base64")}) format('woff2')}`,
);
await build({
  absWorkingDir: root,
  entryPoints: ["ui/app.tsx"],
  outfile: "public/app.js",
  bundle: true,
  format: "iife",
  minify: true,
  define: { "process.env.NODE_ENV": '"production"' },
  jsx: "automatic",
  target: ["chrome110", "safari16.4", "firefox115"],
  legalComments: "none",
});
fs.copyFileSync(
  new URL("ui/index.html", import.meta.url),
  new URL("public/index.html", import.meta.url),
);
console.log("Built Skill Atlas UI.");
