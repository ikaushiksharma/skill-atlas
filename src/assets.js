import fs from "node:fs";
const publicDir = new URL("../public/", import.meta.url);
export function readAsset(name) {
  if (!["index.html", "style.css", "app.js"].includes(name))
    throw new Error("Unknown UI asset");
  const embedded = globalThis.__SKILL_ATLAS_ASSETS__;
  return embedded
    ? embedded[name]
    : fs.readFileSync(new URL(name, publicDir), "utf8");
}
export function appVersion() {
  return (
    globalThis.__SKILL_ATLAS_VERSION__ ||
    JSON.parse(
      fs.readFileSync(new URL("../package.json", import.meta.url), "utf8"),
    ).version
  );
}
