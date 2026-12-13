import { test } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
const bundle = await build({
  entryPoints: [
    fileURLToPath(new URL("../ui/lib/inventory.ts", import.meta.url)),
  ],
  bundle: true,
  write: false,
  format: "esm",
});
const { filterSkills, shortPath } = await import(
  "data:text/javascript;base64," +
    Buffer.from(bundle.outputFiles[0].text).toString("base64")
);
const filters = { query: "", pack: "", scope: "", agent: "", state: "" };
const skill = {
  id: "demo",
  name: "demo",
  description: "Helps with testing",
  pack: "owner/pack",
  locations: [
    {
      scope: "Global",
      agent: "Claude Code",
      state: "Installed",
      path: "/home/.claude/skills/demo/SKILL.md",
    },
    {
      scope: "Project",
      agent: "Codex",
      state: "Cached",
      path: "/workspace/project/.codex/skills/demo/SKILL.md",
    },
  ],
};
test("combined filters must match one installation, not unrelated locations", () => {
  assert.equal(
    filterSkills([skill], {
      ...filters,
      scope: "Project",
      agent: "Claude Code",
    }).length,
    0,
  );
  assert.equal(
    filterSkills([skill], {
      ...filters,
      scope: "Project",
      agent: "Codex",
      state: "Cached",
    }).length,
    1,
  );
});
test("search includes instructions metadata and installation paths", () => {
  for (const query of [" DEMO ", "testing", "owner/pack", "/workspace/project"])
    assert.equal(filterSkills([skill], { ...filters, query }).length, 1);
  assert.equal(
    filterSkills([skill], { ...filters, pack: "another/pack" }).length,
    0,
  );
});
test("home abbreviation requires a directory boundary", () => {
  assert.equal(shortPath("/home/person/skill", "/home/person"), "~/skill");
  assert.equal(
    shortPath("/home/person-two/skill", "/home/person"),
    "/home/person-two/skill",
  );
});
