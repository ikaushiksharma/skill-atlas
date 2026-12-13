import { formatHex, converter, displayable, wcagContrast } from "culori";
import fs from "node:fs";
const rgb = converter("rgb");
function color(l, c = 0, h = 275) {
  let candidate = { mode: "oklch", l, c, h };
  while (!displayable(rgb(candidate)) && candidate.c > 0)
    candidate.c = Math.max(0, candidate.c - 0.001);
  return formatHex(candidate);
}
const gray = Object.fromEntries(
  [
    [0, 1],
    [25, 0.98],
    [50, 0.95],
    [100, 0.9],
    [200, 0.82],
    [300, 0.7],
    [400, 0.64],
    [500, 0.56],
    [600, 0.46],
    [700, 0.37],
    [800, 0.28],
    [900, 0.22],
    [950, 0.16],
  ].map(([s, l]) => [`gray-${s}`, color(l)]),
);
const indigo = Object.fromEntries(
  [
    [50, 0.96, 0.018],
    [100, 0.91, 0.042],
    [600, 0.5, 0.21],
    [650, 0.56, 0.17],
    [700, 0.43, 0.18],
    [300, 0.8, 0.09],
    [950, 0.25, 0.045],
  ].map(([s, l, c]) => [`indigo-${s}`, color(l, c)]),
);
const status = {
  "green-600": color(0.48, 0.1, 150),
  "green-300": color(0.76, 0.11, 150),
  "amber-600": color(0.48, 0.1, 75),
  "amber-300": color(0.78, 0.12, 75),
  "red-600": color(0.48, 0.17, 25),
  "red-300": color(0.78, 0.11, 25),
};
const primitives = { ...gray, ...indigo, ...status };
const light = {
  background: "gray-25",
  foreground: "gray-900",
  card: "gray-0",
  popover: "gray-0",
  primary: "indigo-600",
  "primary-foreground": "gray-0",
  secondary: "gray-50",
  "secondary-foreground": "gray-600",
  muted: "gray-50",
  "muted-foreground": "gray-600",
  accent: "indigo-50",
  "accent-foreground": "indigo-700",
  destructive: "red-600",
  border: "gray-100",
  input: "gray-400",
  ring: "indigo-600",
  sidebar: "gray-50",
  subtle: "gray-600",
  "mark-bg": "gray-50",
  "mark-fg": "gray-600",
  toolbar: "gray-0",
  "status-installed": "green-600",
  "status-cached": "amber-600",
  "status-broken": "red-600",
  "selected-border": "indigo-100",
  "surface-footer": "gray-25",
};
const dark = {
  background: "gray-950",
  foreground: "gray-50",
  card: "gray-900",
  popover: "gray-800",
  primary: "indigo-650",
  "primary-foreground": "gray-0",
  secondary: "gray-800",
  "secondary-foreground": "gray-200",
  muted: "gray-800",
  "muted-foreground": "gray-300",
  accent: "indigo-950",
  "accent-foreground": "indigo-300",
  destructive: "red-300",
  border: "gray-700",
  input: "gray-500",
  ring: "indigo-300",
  sidebar: "gray-900",
  subtle: "gray-300",
  "mark-bg": "gray-800",
  "mark-fg": "gray-200",
  toolbar: "gray-950",
  "status-installed": "green-300",
  "status-cached": "amber-300",
  "status-broken": "red-300",
  "selected-border": "indigo-700",
  "surface-footer": "gray-900",
};
const declarations = (map) =>
  Object.entries(map)
    .map(([k, v]) => `  --${k}: var(--${v});`)
    .join("\n");
const css = `/* Generated with culori from constant-hue OKLCH ramps; emitted as sRGB hex.\n   Regenerate: node scripts/palette.mjs */\n:root {\n${Object.entries(
  primitives,
)
  .map(([k, v]) => `  --${k}: ${v};`)
  .join(
    "\n",
  )}\n${declarations(light)}\n  --radius: .6rem;\n  --card-shadow: 0 1px 3px #00000006;\n  --hover-shadow: 0 5px 18px -7px #00000025;\n  --overlay: #00000030;\n  --ease-out: cubic-bezier(.23,1,.32,1);\n}\n.dark {\n${declarations(dark)}\n  --card-shadow: 0 1px 3px #00000025;\n  --hover-shadow: 0 5px 20px -7px #00000065;\n  --overlay: #00000070;\n}\n`;
fs.writeFileSync(new URL("../ui/palette.css", import.meta.url), css);
for (const [theme, map] of Object.entries({ light, dark })) {
  const pairs = [
    ["foreground", "card"],
    ["muted-foreground", "card"],
    ["subtle", "sidebar"],
    ["primary-foreground", "primary"],
    ["accent-foreground", "accent"],
    ["secondary-foreground", "secondary"],
    ["input", "card"],
    ["ring", "card"],
  ];
  console.log(
    theme,
    JSON.stringify(
      pairs.map(([fg, bg]) => ({
        fg,
        bg,
        ratio: +wcagContrast(primitives[map[fg]], primitives[map[bg]]).toFixed(
          2,
        ),
      })),
    ),
  );
}
if (Object.values(primitives).some((c) => !displayable(c)))
  throw new Error("Out of gamut color");
