import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createManager } from "../src/manager.js";
function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "atlas-manager-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, "home"),
    project = path.join(root, "project");
  fs.mkdirSync(home);
  fs.mkdirSync(project);
  const write = (f, s) => {
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, s);
  };
  const manager = createManager({ home, roots: [project] });
  t.after(() => manager.close());
  return { root, home, project, write, manager };
}
const content = "---\nname: demo\ndescription: Test\n---\nhello";
test("toggles use agent-native settings without rewriting existing config", (t) => {
  const { home, project, write, manager } = setup(t);
  write(path.join(home, ".agents/skills/demo/SKILL.md"), content);
  write(path.join(project, ".claude/skills/demo/SKILL.md"), content);
  write(path.join(home, ".codex/config.toml"), 'model = "example"\n');
  const skill = manager.inventory().skills[0];
  const codex = skill.locations.find((l) => l.agent === "Shared");
  let p = manager.prepare({
    action: "toggle",
    skillId: skill.id,
    locationPath: codex.path,
    enabled: false,
  });
  assert.equal(
    fs.readFileSync(path.join(home, ".codex/config.toml"), "utf8"),
    'model = "example"\n',
  );
  manager.apply(p.id);
  assert.equal(
    manager.inventory().skills[0].locations.find((l) => l.agent === "Shared")
      .control.enabled,
    false,
  );
  const claude = manager
    .inventory()
    .skills[0].locations.find((l) => l.agent === "Claude Code");
  p = manager.prepare({
    action: "toggle",
    skillId: skill.id,
    locationPath: claude.path,
    enabled: false,
  });
  manager.apply(p.id);
  assert.equal(
    JSON.parse(
      fs.readFileSync(path.join(project, ".claude/settings.local.json")),
    ).skillOverrides.demo,
    "off",
  );
});
test("install, move and recoverable remove operate on reviewed paths", (t) => {
  const { root, home, project, write, manager } = setup(t);
  const source = path.join(root, "source/demo");
  write(path.join(source, "SKILL.md"), content);
  write(path.join(source, "scripts/run.sh"), "safe");
  let plan = manager.prepare({
    action: "install",
    source,
    agent: "Claude Code",
    scope: "Project",
    project,
  });
  assert.equal(fs.existsSync(path.join(project, ".claude/skills/demo")), false);
  manager.apply(plan.id);
  let skill = manager.inventory().skills.find((s) => s.name === "demo");
  plan = manager.prepare({
    action: "move",
    skillId: skill.id,
    locationPath: skill.locations[0].path,
    scope: "Global",
  });
  manager.apply(plan.id);
  assert.equal(
    fs.readFileSync(
      path.join(home, ".claude/skills/demo/scripts/run.sh"),
      "utf8",
    ),
    "safe",
  );
  assert.equal(fs.existsSync(path.join(project, ".claude/skills/demo")), false);
  skill = manager.inventory().skills.find((s) => s.name === "demo");
  plan = manager.prepare({
    action: "remove",
    skillId: skill.id,
    locationPath: skill.locations[0].path,
  });
  manager.apply(plan.id);
  assert.equal(fs.existsSync(path.join(home, ".claude/skills/demo")), false);
  assert.equal(fs.readdirSync(path.join(home, ".skill-atlas-trash")).length, 1);
});
test("rejects stale previews and prevents breaking shared symlinks", (t) => {
  const { home, write, manager } = setup(t);
  const folder = path.join(home, ".agents/skills/demo");
  write(path.join(folder, "SKILL.md"), content);
  fs.mkdirSync(path.join(home, ".claude/skills"), { recursive: true });
  fs.symlinkSync(folder, path.join(home, ".claude/skills/demo"));
  let skill = manager.inventory().skills.find((s) => s.name === "demo");
  assert.throws(
    () =>
      manager.prepare({
        action: "remove",
        skillId: skill.id,
        locationPath: skill.locations.find((l) => l.agent === "Shared").path,
      }),
    /linked installation/,
  );
  const link = skill.locations.find((l) => l.agent === "Claude Code");
  const plan = manager.prepare({
    action: "remove",
    skillId: skill.id,
    locationPath: link.path,
  });
  fs.unlinkSync(path.dirname(link.path));
  assert.throws(() => manager.apply(plan.id), /changed/);
  assert.ok(fs.existsSync(folder));
});
test("refuses plugin cache changes and path traversal", (t) => {
  const { home, project, write, manager } = setup(t);
  const pack = path.join(home, ".codex/plugins/cache/store/pack/1");
  write(path.join(pack, ".codex-plugin/plugin.json"), '{"name":"pack"}');
  write(path.join(pack, "skills/demo/SKILL.md"), content);
  const skill = manager.inventory().skills.find((s) => s.pack === "pack");
  assert.throws(
    () =>
      manager.prepare({
        action: "remove",
        skillId: skill.id,
        locationPath: skill.locations[0].path,
      }),
    /Plugin/,
  );
  assert.throws(
    () =>
      manager.prepare({
        action: "install",
        source: "/not-there",
        agent: "Codex",
        scope: "Project",
        project: project + "/../",
      }),
    /Enter an absolute/,
  );
});
test("settings edits after preview are never overwritten", (t) => {
  const { home, write, manager } = setup(t);
  write(path.join(home, ".agents/skills/demo/SKILL.md"), content);
  const config = path.join(home, ".codex/config.toml");
  write(config, 'model = "before"\n');
  const skill = manager.inventory().skills[0];
  const preview = manager.prepare({
    action: "toggle",
    skillId: skill.id,
    locationPath: skill.locations[0].path,
    enabled: false,
  });
  write(config, 'model = "changed"\n');
  assert.throws(() => manager.apply(preview.id), /changed after preview/);
  assert.equal(fs.readFileSync(config, "utf8"), 'model = "changed"\n');
});
test("install refuses out-of-scope projects, destination collisions and symlinks inside the source", (t) => {
  const { root, home, project, write, manager } = setup(t);
  const source = path.join(root, "source/demo");
  write(path.join(source, "SKILL.md"), content);
  fs.symlinkSync("/tmp", path.join(source, "outside"));
  assert.throws(
    () =>
      manager.prepare({
        action: "install",
        source,
        agent: "Codex",
        scope: "Project",
        project,
      }),
    /symlinks/,
  );
  fs.unlinkSync(path.join(source, "outside"));
  assert.throws(
    () =>
      manager.prepare({
        action: "install",
        source,
        agent: "Codex",
        scope: "Project",
        project: root,
      }),
    /scanned workspace/,
  );
  write(path.join(home, ".agents/skills/demo/SKILL.md"), content);
  assert.throws(
    () =>
      manager.prepare({
        action: "install",
        source,
        agent: "Codex",
        scope: "Global",
      }),
    /already exists/,
  );
});
test("repeated toggles leave one entry in the Codex settings", (t) => {
  const { home, write, manager } = setup(t);
  const config = path.join(home, ".codex/config.toml");
  write(path.join(home, ".agents/skills/demo/SKILL.md"), content);
  write(config, 'model = "example"\n');
  const skill = manager.inventory().skills[0];
  for (const enabled of [false, true, false]) {
    const plan = manager.prepare({
      action: "toggle",
      skillId: skill.id,
      locationPath: skill.locations[0].path,
      enabled,
    });
    manager.apply(plan.id);
    assert.equal(
      manager.inventory().skills[0].locations[0].control.enabled,
      enabled,
    );
  }
  const saved = fs.readFileSync(config, "utf8");
  assert.equal(saved.match(/\[\[skills\.config\]\]/g).length, 1);
  assert.match(saved, /^model = "example"\n/);
});
test("Codex toggles deduplicate entries written by earlier versions", (t) => {
  const { home, write, manager } = setup(t);
  write(path.join(home, ".agents/skills/demo/SKILL.md"), content);
  const skill = manager.inventory().skills[0];
  const locationPath = skill.locations[0].path;
  const config = path.join(home, ".codex/config.toml");
  const prefix = 'model = "example"\n# Keep user settings\n';
  const other = '\n\n[[skills.config]]\npath = "/other/SKILL.md"\nenabled = false\n';
  for (const history of [[false, true, false], [false, false, false], [true, true, false, false]]) {
    // Reproduce the append format used before deduplication was introduced.
    let previous = prefix + other;
    for (const enabled of history)
      previous = previous.trimEnd() + `\n\n[[skills.config]]\npath = ${JSON.stringify(locationPath)}\nenabled = ${enabled}\n`;
    write(config, previous);
    for (const enabled of [true, false, true]) {
      const plan = manager.prepare({
        action: "toggle", skillId: skill.id, locationPath, enabled,
      });
      manager.apply(plan.id);
      const saved = fs.readFileSync(config, "utf8");
      assert.equal(saved.split(`path = ${JSON.stringify(locationPath)}`).length - 1, 1);
      assert.ok(saved.startsWith(prefix));
      assert.ok(saved.includes(other.trimEnd()));
      assert.equal(manager.inventory().skills[0].locations[0].control.enabled, enabled);
    }
  }
});
test(
  "a skill at the root of a GitHub repository keeps the repository's name",
  { skip: process.platform === "win32" },
  (t) => {
    const { root, project, write, manager } = setup(t);
    // Stands in for git: "clones" a repository that is itself one skill.
    const bin = path.join(root, "bin");
    write(
      path.join(bin, "git"),
      '#!/bin/sh\nfor dir; do :; done\nmkdir -p "$dir" && printf hello > "$dir/SKILL.md"\n',
    );
    fs.chmodSync(path.join(bin, "git"), 0o755);
    const { PATH } = process.env;
    process.env.PATH = `${bin}${path.delimiter}${PATH}`;
    t.after(() => {
      process.env.PATH = PATH;
    });
    const plan = manager.prepare({
      action: "install",
      source: "someone/useful-skill",
      agent: "Claude Code",
      scope: "Project",
      project,
    });
    manager.apply(plan.id);
    assert.ok(
      fs.existsSync(path.join(project, ".claude/skills/useful-skill/SKILL.md")),
    );
  },
);
