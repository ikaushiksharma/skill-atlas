import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';

const agents = {
  '.agents': 'Shared', '.codex': 'Codex', '.claude': 'Claude Code',
  '.cursor': 'Cursor', '.gemini': 'Gemini CLI', '.opencode': 'OpenCode',
  '.github': 'GitHub Copilot', '.cline': 'Cline', '.roo': 'Roo Code',
  '.windsurf': 'Windsurf', '.amp': 'Amp', '.kiro': 'Kiro', '.goose': 'Goose',
  '.pi': 'Pi', '.warp': 'Warp', '.zed': 'Zed', '.factory': 'Droid',
  '.kilocode': 'Kilo Code', '.kimi': 'Kimi Code', '.trae': 'Trae',
  '.continue': 'Continue', '.qwen': 'Qwen Code', '.codeium': 'Windsurf',
  '.adal': 'AdaL', '.augment': 'Augment', '.crush': 'Crush', '.commandcode': 'Command Code',
};
const skip = new Set(['node_modules', '.git', 'vendor', 'dist', 'build', '.next', '.venv', 'venv', 'Pods', '.cache', 'coverage', 'Library', 'Applications']);
const entries = p => { try { return fs.readdirSync(p, { withFileTypes: true }); } catch { return []; } };
const json = p => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return {}; } };
const exists = p => fs.existsSync(p);

// Read only the display fields; never execute or interpret skill instructions.
export function frontmatter(raw) {
  const block = raw.replace(/^\uFEFF/, '').match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/)?.[1] || '';
  const result = {};
  const lines = block.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^(name|description):\s*(.*)$/);
    if (!m) continue;
    let value = m[2];
    if (/^[>|][-+]?\s*$/.test(value)) {
      const parts = [];
      while (i + 1 < lines.length && /^(\s+|$)/.test(lines[i + 1])) parts.push(lines[++i].trim());
      value = parts.join(' ').trim();
    }
    result[m[1]] = value.replace(/^(['"])([\s\S]*)\1$/, '$2');
  }
  return result;
}

export function scan({ home = os.homedir(), roots = [process.cwd()], depth = 6 } = {}) {
  const records = new Map(), warnings = [], scanned = new Set(), projects = new Set();
  const globalLock = json(path.join(home, '.agents/.skill-lock.json')).skills || {};
  function add(file, context, lock = {}) {
    let raw = '', canonical = file, broken = false;
    try { canonical = fs.realpathSync(file); raw = fs.readFileSync(file, 'utf8'); }
    catch (e) { broken = true; warnings.push({ path: file, message: e.code || 'Unreadable skill' }); }
    const folder = path.basename(path.dirname(file));
    const meta = frontmatter(raw), source = lock[folder] || globalLock[folder] || {};
    // Only apply the global lock when this is its actual shared skill or an identical copy.
    let provenance = lock[folder];
    if (!provenance && source.source) {
      try { if (fs.readFileSync(path.join(home, '.agents/skills', folder, 'SKILL.md'), 'utf8') === raw) provenance = source; } catch {}
    }
    const pack = context.pack || provenance?.source || (file.includes(`${path.sep}.system${path.sep}`) ? 'Built-in skills' : 'Standalone skills');
    const hash = createHash('sha256').update(raw || file).digest('hex');
    const name = meta.name || folder;
    const key = createHash('sha256').update(`${name}\0${pack}\0${hash}`).digest('hex').slice(0, 20);
    if (!records.has(key)) records.set(key, { id: key, name, description: meta.description || '', pack, source: provenance?.source || null, content: raw, locations: [] });
    const record = records.get(key);
    if (record.locations.some(l => l.path === file)) return;
    let linked = false;
    try { linked = fs.realpathSync(path.dirname(file)) !== path.dirname(file) || fs.lstatSync(file).isSymbolicLink(); } catch {}
    record.locations.push({ ...context, path: file, canonical, linked, state: broken ? 'Broken' : context.cached ? 'Cached' : 'Installed' });
  }
  function skillTree(dir, context, lock, level = 0, ancestors = new Set()) {
    if (level > 9) { warnings.push({ path: dir, message: 'Skill nesting limit reached' }); return; }
    let real;
    try { real = fs.realpathSync(dir); } catch { return; }
    if (ancestors.has(real)) return;
    const next = new Set([...ancestors, real]);
    if (exists(path.join(dir, 'SKILL.md'))) { add(path.join(dir, 'SKILL.md'), context, lock); return; }
    for (const e of entries(dir)) {
      if (e.name === 'node_modules' || e.name === '.git') continue;
      const child = path.join(dir, e.name);
      if (e.isDirectory() || e.isSymbolicLink()) {
        if (e.isSymbolicLink() && !exists(child)) { add(path.join(child, 'SKILL.md'), context, lock); continue; }
        skillTree(child, context, lock, level + 1, next);
      }
    }
  }
  function pluginTree(dir, context, level = 0) {
    if (level > 5) return;
    const manifests = ['.codex-plugin/plugin.json', '.claude-plugin/plugin.json'];
    const manifest = manifests.map(p => path.join(dir, p)).find(exists);
    if (manifest) {
      const m = json(manifest);
      const packContext = { ...context, pack: m.name || path.basename(dir), version: m.version || path.basename(dir), cached: true };
      // Convention roots plus plugin-declared relative skill paths, constrained to this pack.
      const declared = Array.isArray(m.skills) ? m.skills : [m.skills];
      const dirs = new Set([path.join(dir, 'skills')]);
      for (const p of declared) if (typeof p === 'string') {
        const target = path.resolve(dir, p);
        if (target.startsWith(dir + path.sep)) dirs.add(target);
      }
      for (const p of dirs) skillTree(p, packContext, {});
      return;
    }
    for (const e of entries(dir)) if (e.isDirectory()) pluginTree(path.join(dir, e.name), context, level + 1);
  }
  function scope(base, kind) {
    const local = json(path.join(base, '.agents/.skill-lock.json')).skills || json(path.join(base, 'skills-lock.json')).skills || {};
    for (const [folder, agent] of Object.entries(agents)) {
      const agentRoot = path.join(base, folder);
      const context = { scope: kind, project: kind === 'Project' ? base : null, agent };
      skillTree(path.join(agentRoot, 'skills'), context, local);
      if (folder === '.pi') skillTree(path.join(agentRoot, 'agent/skills'), context, local);
      if (folder === '.codeium') skillTree(path.join(agentRoot, 'windsurf/skills'), context, local);
      if (['.codex', '.claude'].includes(folder)) pluginTree(path.join(agentRoot, 'plugins/cache'), context);
      if (folder === '.codex') pluginTree(path.join(agentRoot, 'plugins'), context);
    }
    for (const [p, agent] of [['.config/opencode/skills', 'OpenCode'], ['.config/agents/skills', 'Shared'], ['.config/amp/skills', 'Amp']]) skillTree(path.join(base, p), { scope: kind, project: kind === 'Project' ? base : null, agent }, local);
  }
  scope(home, 'Global');
  function visit(dir, level) {
    let real;
    try { real = fs.realpathSync(dir); } catch (e) { warnings.push({ path: dir, message: e.code }); return; }
    if (scanned.has(real) || real === home) return;
    scanned.add(real);
    if (Object.keys(agents).some(a => exists(path.join(dir, a, 'skills'))) || exists(path.join(dir, '.config/opencode/skills'))) projects.add(dir);
    scope(dir, 'Project');
    if (level >= depth) return;
    for (const e of entries(dir)) if (e.isDirectory() && !e.name.startsWith('.') && !skip.has(e.name)) visit(path.join(dir, e.name), level + 1);
  }
  // Include ancestor project installations, as agents can inherit these from a parent folder.
  for (const root of roots) {
    const resolved = path.resolve(root);
    if (!exists(resolved)) { warnings.push({ path: resolved, message: 'Scan root does not exist' }); continue; }
    let parent = path.dirname(resolved);
    while (parent !== path.dirname(parent) && parent !== home) { if (!scanned.has(parent)) { scope(parent, 'Project'); scanned.add(parent); } parent = path.dirname(parent); }
    visit(resolved, 0);
  }
  const skills = [...records.values()].sort((a, b) => a.name.localeCompare(b.name));
  return { skills, warnings, scannedAt: new Date().toISOString(), home, roots: roots.map(p => path.resolve(p)), depth, projects: [...projects], agents: [...new Set(skills.flatMap(s => s.locations.map(l => l.agent)))].sort(), stats: { skills: skills.length, packs: new Set(skills.map(s => s.pack)).size, installations: skills.reduce((n, s) => n + s.locations.length, 0) } };
}
