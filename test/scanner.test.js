import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { scan, frontmatter } from '../src/scanner.js';

test('parses display metadata including folded descriptions', () => {
  assert.deepEqual(frontmatter('---\nname: "demo"\ndescription: >-\n  First line\n  second line\n---\nInstructions'), { name: 'demo', description: 'First line second line' });
});
test('inventories shared links, project copies, plugin versions and broken links', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-atlas-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const home = path.join(root, 'home'), project = path.join(root, 'workspace/app');
  const write = (p, s) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, s); };
  const skill = '---\nname: demo\ndescription: An example\n---\n# Instructions';
  write(path.join(home, '.agents/skills/demo/SKILL.md'), skill);
  write(path.join(home, '.agents/.skill-lock.json'), JSON.stringify({ skills: { demo: { source: 'owner/pack' } } }));
  fs.mkdirSync(path.join(home, '.claude/skills'), { recursive: true });
  fs.symlinkSync(path.join(home, '.agents/skills/demo'), path.join(home, '.claude/skills/demo'));
  fs.symlinkSync('/missing-skill-atlas-fixture', path.join(home, '.claude/skills/broken'));
  write(path.join(project, '.codex/skills/demo/SKILL.md'), skill);
  write(path.join(project, 'node_modules/hidden/.claude/skills/nope/SKILL.md'), skill);
  for (const version of ['1.0', '2.0']) {
    const pack = path.join(home, '.codex/plugins/cache/store/toolkit', version);
    write(path.join(pack, '.codex-plugin/plugin.json'), JSON.stringify({ name: 'toolkit', version }));
    write(path.join(pack, 'skills/utility/SKILL.md'), '---\nname: utility\n---\nHello');
  }
  const inventory = scan({ home, roots: [path.dirname(project)], depth: 4 });
  const demo = inventory.skills.find(s => s.name === 'demo');
  assert.equal(demo.pack, 'owner/pack');
  assert.equal(demo.locations.length, 3);
  assert.ok(demo.locations.some(l => l.linked && l.agent === 'Claude Code'));
  assert.ok(demo.locations.some(l => l.scope === 'Project' && l.agent === 'Codex'));
  const utility = inventory.skills.find(s => s.name === 'utility');
  assert.equal(utility.locations.length, 2);
  assert.ok(utility.locations.every(l => l.state === 'Cached'));
  assert.ok(inventory.skills.some(s => s.locations.some(l => l.state === 'Broken')));
  assert.equal(inventory.skills.length, 3);
});
test('filters do not invent agent compatibility for shared-only skills', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'skill-atlas-'));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const skillDir = path.join(root, '.agents/skills/shared');
  fs.mkdirSync(skillDir, { recursive: true });
  fs.writeFileSync(path.join(skillDir, 'SKILL.md'), '---\nname: shared\n---');
  const inventory = scan({ home: root, roots: [] });
  assert.deepEqual(inventory.agents, ['Shared']);
});

test('offline snapshots cannot turn skill content into HTML scripts', async () => {
  const { snapshot } = await import('../src/snapshot.js');
  const html = snapshot({ skills: [{ content: '</script><script>alert(1)</script>' }] });
  assert.ok(!html.includes('</script><script>alert(1)'));
  assert.ok(html.includes('\\u003c/script>'));
  assert.ok(!html.includes('src="/app.js"'));
  assert.ok(!html.includes('href="/style.css"'));
});
