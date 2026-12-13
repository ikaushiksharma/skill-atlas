import { readAsset } from "./assets.js";
export function snapshot(inventory) {
  const html = readAsset("index.html");
  const css = readAsset("style.css");
  const js = readAsset("app.js");
  const safe = JSON.stringify(inventory)
    .replace(/</g, "\\u003c")
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
  return html
    .replace(
      /<link\b(?=[^>]*\brel=["']stylesheet["'])(?=[^>]*\bhref=["']\/style\.css["'])[^>]*>/i,
      () => `<style>${css}</style>`,
    )
    .replace(/<script\b[^>]*\bsrc=["']\/app\.js["'][^>]*>\s*<\/script>/i, "")
    .replace(
      "</body>",
      () =>
        `<script>window.SKILL_ATLAS_SNAPSHOT=${safe};</script><script>${js.replace(/<\/script/gi, "<\\/script")}</script></body>`,
    );
}
