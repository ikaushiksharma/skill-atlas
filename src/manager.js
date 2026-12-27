import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import TOML from "@iarna/toml";
import { scan } from "./scanner.js";

const exists = (p) => {
  try {
    fs.lstatSync(p);
    return true;
  } catch (e) {
    if (e.code === "ENOENT") return false;
    throw e;
  }
};
const within = (p, base) => p === base || p.startsWith(base + path.sep);
const digest = (s) => crypto.createHash("sha256").update(s).digest("hex");
const safeName = (name) =>
  typeof name === "string" &&
  /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(name) &&
  name !== "." &&
  name !== "..";
const readJSON = (p) =>
  exists(p) ? JSON.parse(fs.readFileSync(p, "utf8")) : {};
const readToml = (p) =>
  exists(p) ? TOML.parse(fs.readFileSync(p, "utf8")) : {};
function atomicWrite(file, content) {
  if (exists(file) && fs.lstatSync(file).isSymbolicLink())
    throw new Error("Settings file cannot be a symlink.");
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = path.join(
    path.dirname(file),
    `.skill-atlas-${crypto.randomUUID()}.tmp`,
  );
  try {
    fs.writeFileSync(tmp, content, {
      flag: "wx",
      mode: exists(file) ? fs.statSync(file).mode : 0o600,
    });
    fs.renameSync(tmp, file);
  } finally {
    fs.rmSync(tmp, { force: true });
  }
}
function treeHash(p) {
  const hash = crypto.createHash("sha256");
  function visit(f, relative = "") {
    const stat = fs.lstatSync(f);
    hash.update(`${relative}\0${stat.mode}\0`);
    if (stat.isSymbolicLink()) {
      hash.update(`link:${fs.readlinkSync(f)}`);
      return;
    }
    if (stat.isDirectory())
      for (const name of fs.readdirSync(f).sort())
        visit(path.join(f, name), path.join(relative, name));
    else if (stat.isFile()) hash.update(fs.readFileSync(f));
    else throw new Error("Special files cannot be managed.");
  }
  visit(p);
  return hash.digest("hex");
}
function assertCopyTree(p, base = fs.realpathSync(p)) {
  const st = fs.lstatSync(p);
  if (st.isSymbolicLink())
    throw new Error("Skills containing symlinks cannot be copied safely.");
  if (!within(fs.realpathSync(p), base))
    throw new Error("Skill contains a path outside its directory.");
  if (st.isDirectory())
    for (const e of fs.readdirSync(p)) assertCopyTree(path.join(p, e), base);
  else if (!st.isFile())
    throw new Error("Skills containing special files cannot be copied.");
}
function atomicCopy(src, dest) {
  const parent = path.dirname(dest);
  fs.mkdirSync(parent, { recursive: true });
  // Claim the destination atomically. Never let rename replace a newly created folder.
  fs.mkdirSync(dest);
  try {
    for (const name of fs.readdirSync(src))
      fs.cpSync(path.join(src, name), path.join(dest, name), {
        recursive: true,
        errorOnExist: true,
        force: false,
      });
  } catch (error) {
    fs.rmSync(dest, { recursive: true, force: true });
    throw error;
  }
}

function checkDestination(root, relative, name) {
  if (!safeName(name)) throw new Error("Invalid skill folder name.");
  const base = fs.realpathSync(root),
    segments = relative.split("/");
  let cursor = base;
  for (const part of segments) {
    cursor = path.join(cursor, part);
    if (exists(cursor) && fs.lstatSync(cursor).isSymbolicLink())
      throw new Error(
        "A destination directory is a symlink. Choose a regular project directory.",
      );
  }
  const dir = path.join(base, ...segments, name);
  if (exists(dir)) throw new Error(`Destination already exists: ${dir}`);
  return dir;
}
function configInfo(home, location, skill) {
  if (
    location.cached ||
    location.path.includes(`${path.sep}.system${path.sep}`)
  )
    return { supported: false, reason: "Managed by a plugin or the agent." };
  if (location.agent === "Claude Code") {
    const file =
      location.scope === "Global"
        ? path.join(home, ".claude/settings.json")
        : path.join(location.project, ".claude/settings.local.json");
    try {
      const value = readJSON(file).skillOverrides?.[skill.name];
      return {
        supported: true,
        agent: "Claude Code",
        file,
        enabled: value !== "off",
        setting: value || "on",
        note: "Claude matches skill names; this can affect same-named skills in this scope. Other settings may override this setting.",
      };
    } catch (e) {
      return {
        supported: false,
        reason: `Cannot read Claude settings: ${e.message}`,
      };
    }
  }
  if (location.agent === "Shared" || location.agent === "Codex") {
    const file = path.join(home, ".codex/config.toml");
    try {
      const entries = readToml(file).skills?.config || [];
      let enabled = true;
      for (const item of entries)
        if (
          (item.path &&
            [location.path, location.canonical].includes(item.path)) ||
          item.name === skill.name
        )
          enabled = item.enabled !== false;
      return {
        supported: true,
        agent: "Codex",
        file,
        enabled,
        note: "Updates Codex user configuration for this path. Project or managed settings may override it; restart Codex to apply.",
      };
    } catch (e) {
      return {
        supported: false,
        reason: `Cannot read Codex settings: ${e.message}`,
      };
    }
  }
  return {
    supported: false,
    reason: "Agent-specific visibility control is not supported yet.",
  };
}
export function createManager({
  home = os.homedir(),
  roots = [process.cwd()],
  depth = 6,
} = {}) {
  const opts = { home, roots, depth };
  const plans = new Map();
  function inventory() {
    const data = scan(opts);
    for (const s of data.skills)
      for (const l of s.locations) l.control = configInfo(home, l, s);
    return data;
  }
  function prepare(input) {
    const data = inventory(),
      action = input?.action;
    if (!["toggle", "remove", "move", "install"].includes(action))
      throw new Error("Unknown action.");
    let plan = { action, id: crypto.randomUUID(), created: Date.now() };
    if (action === "install") {
      const source = String(input.source || "").trim();
      let sourceDir, staging;
      const github = source.match(
        /^(?:https:\/\/github\.com\/)?([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/,
      );
      if (github) {
        staging = fs.mkdtempSync(path.join(os.tmpdir(), "skill-atlas-"));
        // A skill at the root of a repository is named after this folder.
        const checkout = path.join(
          staging,
          safeName(github[2]) ? github[2] : "repo",
        );
        try {
          execFileSync(
            "git",
            [
              "-c",
              "protocol.file.allow=never",
              "clone",
              "--depth=1",
              "--no-tags",
              "--",
              `https://github.com/${github[1]}/${github[2]}.git`,
              checkout,
            ],
            {
              stdio: "pipe",
              timeout: 60000,
              env: { ...process.env, GIT_TERMINAL_PROMPT: "0" },
            },
          );
          sourceDir = checkout;
        } catch (e) {
          fs.rmSync(staging, { recursive: true, force: true });
          throw new Error(
            "Could not download the GitHub repository. Check the source and connection.",
          );
        }
      } else if (path.isAbsolute(source) && exists(source))
        sourceDir = fs.realpathSync(source);
      else
        throw new Error(
          "Enter an absolute local folder or a GitHub owner/repository.",
        );
      try {
        const found = [];
        function find(dir, level = 0) {
          if (level > 5) return;
          if (exists(path.join(dir, "SKILL.md"))) {
            found.push({ path: dir, name: path.basename(dir) });
            return;
          }
          for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
            if (
              e.isDirectory() &&
              !e.name.startsWith(".") &&
              e.name !== "node_modules"
            )
              find(path.join(dir, e.name), level + 1);
          }
        }
        find(sourceDir);
        if (!found.length)
          throw new Error("No SKILL.md files found in that source.");
        const chosen = found.find((x) => x.name === input.skillFolder);
        if (!chosen) {
          if (found.length !== 1) {
            if (staging) fs.rmSync(staging, { recursive: true, force: true });
            return {
              choices: found.map((x) => x.name),
              message: "Choose a skill from this pack.",
            };
          }
          input.skillFolder = found[0].name;
        }
        const item = chosen || found[0];
        if (found.filter((x) => x.name === item.name).length !== 1)
          throw new Error(
            "Source contains multiple folders with this name; select a local skill directory directly.",
          );
        const targetBase = destinationBase(data, input.scope, input.project);
        const relative = agentDirectory(input.agent);
        const dest = checkDestination(targetBase, relative, item.name);
        assertCopyTree(item.path);
        plan = {
          ...plan,
          source: item.path,
          sourceHash: treeHash(item.path),
          destination: dest,
          destinationBase: targetBase,
          destinationRelative: relative,
          staging,
          summary: `Install ${item.name} for ${input.agent} at ${input.scope.toLowerCase()} scope.`,
          details: [
            `Source: ${source}`,
            `Destination: ${dest}`,
            "Copies the skill directory and its supporting files.",
            ...(input.agent === "Codex"
              ? [
                  "Codex uses the shared .agents directory; other agents may also read it.",
                ]
              : []),
            "This installation is not added to external skill-manager lockfiles.",
          ],
        };
      } catch (e) {
        if (staging) fs.rmSync(staging, { recursive: true, force: true });
        throw e;
      }
    } else {
      const skill = data.skills.find((s) => s.id === input.skillId);
      const location = skill?.locations.find(
        (l) => l.path === input.locationPath,
      );
      if (!skill || !location)
        throw new Error("Skill installation changed. Rescan and try again.");
      if (
        location.cached ||
        location.path.includes(`${path.sep}.system${path.sep}`)
      )
        throw new Error(
          "Plugin and bundled skills are managed by their owner.",
        );
      const source = path.dirname(location.path),
        base = location.scope === "Global" ? home : location.project;
      if (!base || !within(source, path.resolve(base)))
        throw new Error("Invalid skill location.");
      if (action === "toggle") {
        const control = location.control;
        if (!control.supported) throw new Error(control.reason);
        if (typeof input.enabled !== "boolean")
          throw new Error("Choose an enabled state.");
        const current = exists(control.file)
          ? fs.readFileSync(control.file, "utf8")
          : "";
        plan = {
          ...plan,
          skillId: skill.id,
          locationPath: location.path,
          agent: control.agent,
          enabled: input.enabled,
          config: control.file,
          configHash: digest(current),
          name: skill.name,
          summary: `${input.enabled ? "Enable" : "Disable"} ${skill.name} for ${control.agent}.`,
          details: [
            `Settings: ${control.file}`,
            control.note,
            ...(control.agent === "Claude Code"
              ? [
                  "Existing Claude visibility modes will be replaced by the selected on/off value.",
                ]
              : []),
          ],
        };
      } else {
        const rel = path.relative(path.resolve(base), source).split(path.sep);
        if (
          !within(fs.realpathSync(path.dirname(source)), fs.realpathSync(base))
        )
          throw new Error("Skill parent resolves outside its scope.");
        if (
          rel.length !== 3 ||
          rel[1] !== "skills" ||
          ![".agents", ".claude", ".codex"].includes(rel[0])
        )
          throw new Error(
            "Only standalone, top-level Shared, Codex, and Claude skill folders can be moved or removed.",
          );
        const references = data.skills
          .flatMap((s) => s.locations)
          .filter(
            (l) =>
              l.path !== location.path &&
              l.linked &&
              within(l.canonical, fs.realpathSync(source)),
          );
        if (references.length)
          throw new Error(
            `This folder is used by ${references.length} linked installation(s). Remove or relocate those links first.`,
          );
        if (action === "remove") {
          const trash = path.join(path.resolve(base), ".skill-atlas-trash");
          if (exists(trash) && fs.lstatSync(trash).isSymbolicLink())
            throw new Error("Trash directory cannot be a symlink.");
          plan = {
            ...plan,
            source,
            sourceHash: treeHash(source),
            trash,
            summary: `Remove ${skill.name} from ${location.agent} (${location.scope.toLowerCase()}).`,
            details: [
              `Move ${source} to ${trash}`,
              location.linked
                ? "Only the link is removed; its target is preserved."
                : "The folder is kept in the local Skill Atlas trash.",
              "Existing skill-manager lockfiles are not changed.",
            ],
          };
        } else {
          const targetBase = destinationBase(data, input.scope, input.project);
          const dest = checkDestination(
            targetBase,
            `${rel[0]}/skills`,
            path.basename(source),
          );
          if (location.linked)
            throw new Error(
              "Moving a linked skill can break its target. Install a copy at the new scope, then remove the link.",
            );
          assertCopyTree(source);
          plan = {
            ...plan,
            source,
            sourceHash: treeHash(source),
            destination: dest,
            destinationBase: targetBase,
            destinationRelative: `${rel[0]}/skills`,
            trash: path.join(path.resolve(base), ".skill-atlas-trash"),
            summary: `Move ${skill.name} to ${input.scope.toLowerCase()} scope.`,
            details: [
              `From: ${source}`,
              `To: ${dest}`,
              "The original is moved to the local Skill Atlas trash after copying. Existing lockfiles are not changed.",
              "Agent visibility settings do not move with the file; the new location may be enabled.",
            ],
          };
        }
      }
    }
    plans.set(plan.id, plan);
    const expiry = setTimeout(
      () => {
        if (plans.delete(plan.id) && plan.staging)
          fs.rmSync(plan.staging, { recursive: true, force: true });
      },
      10 * 60 * 1000,
    );
    expiry.unref();
    return { id: plan.id, summary: plan.summary, details: plan.details };
  }
  function destinationBase(data, scope, project) {
    if (scope === "Global") return fs.realpathSync(home);
    if (scope !== "Project" || typeof project !== "string")
      throw new Error("Select a project.");
    const allowed = [...data.roots, ...data.projects].map((p) => {
      try {
        return fs.realpathSync(p);
      } catch {
        return null;
      }
    });
    const real = fs.realpathSync(project);
    if (!allowed.includes(real) || real === fs.realpathSync(home))
      throw new Error(
        "Project must be a scanned workspace or discovered project.",
      );
    return real;
  }
  function agentDirectory(agent) {
    if (agent === "Codex") return ".agents/skills";
    if (agent === "Claude Code") return ".claude/skills";
    throw new Error("Install supports Codex or Claude Code.");
  }
  function apply(id) {
    const plan = plans.get(id);
    if (!plan || Date.now() - plan.created > 10 * 60 * 1000)
      throw new Error("Preview expired. Review the action again.");
    plans.delete(id);
    try {
      if (plan.action === "toggle") {
        const current = exists(plan.config)
          ? fs.readFileSync(plan.config, "utf8")
          : "";
        if (digest(current) !== plan.configHash)
          throw new Error("Settings changed after preview. Review again.");
        if (plan.agent === "Codex") {
          if (current) TOML.parse(current);
          const block = (enabled) =>
            `\n\n[[skills.config]]\npath = ${JSON.stringify(plan.locationPath)}\nenabled = ${enabled}\n`;
          // Keep the trailing newline so adjacent entries can also match.
          // Only remove the exact blocks written by Skill Atlas.
          const kept = `${current.trimEnd()}\n`
            .replaceAll(block(true).slice(0, -1), "")
            .replaceAll(block(false).slice(0, -1), "");
          const next = kept.trimEnd() + block(plan.enabled);
          TOML.parse(next);
          atomicWrite(plan.config, next);
        } else {
          const obj = current ? JSON.parse(current) : {};
          obj.skillOverrides ||= {};
          obj.skillOverrides[plan.name] = plan.enabled ? "on" : "off";
          atomicWrite(plan.config, JSON.stringify(obj, null, 2) + "\n");
        }
      } else {
        if (!exists(plan.source) || treeHash(plan.source) !== plan.sourceHash)
          throw new Error("Source changed after preview. Review again.");
        if (plan.action === "install" || plan.action === "move") {
          if (exists(plan.destination))
            throw new Error("Destination already exists.");
          checkDestination(
            plan.destinationBase,
            plan.destinationRelative,
            path.basename(plan.destination),
          );
          assertCopyTree(plan.source);
          atomicCopy(plan.source, plan.destination);
        }
        if (plan.action === "remove" || plan.action === "move") {
          const fresh = inventory();
          if (
            fresh.skills
              .flatMap((s) => s.locations)
              .some(
                (l) =>
                  l.linked &&
                  path.dirname(l.path) !== plan.source &&
                  within(l.canonical, fs.realpathSync(plan.source)),
              )
          ) {
            if (plan.action === "move")
              fs.rmSync(plan.destination, { recursive: true, force: true });
            throw new Error(
              "A new link now depends on this skill. Review again.",
            );
          }
          if (exists(plan.trash) && fs.lstatSync(plan.trash).isSymbolicLink())
            throw new Error("Trash directory cannot be a symlink.");
          try {
            fs.mkdirSync(plan.trash, { recursive: true });
            fs.renameSync(
              plan.source,
              path.join(
                plan.trash,
                `${path.basename(plan.source)}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`,
              ),
            );
          } catch (e) {
            if (plan.action === "move")
              fs.rmSync(plan.destination, { recursive: true, force: true });
            throw e;
          }
        }
      }
      return { message: plan.summary, inventory: inventory() };
    } finally {
      if (plan.staging)
        fs.rmSync(plan.staging, { recursive: true, force: true });
    }
  }
  return {
    inventory,
    prepare,
    apply,
    close() {
      for (const p of plans.values())
        if (p.staging) fs.rmSync(p.staging, { recursive: true, force: true });
      plans.clear();
    },
  };
}
