import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SKILLS_DIR = join(ROOT, 'skills');
const MARKETPLACE_PATH = join(ROOT, '.claude-plugin', 'marketplace.json');

const parseFrontmatter = (content) => {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(match, 'SKILL.md must start with YAML frontmatter delimited by ---');

  const lines = match[1].split(/\r?\n/);
  const data = {};
  let currentMapKey = null;

  for (const rawLine of lines) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;

    const nestedMatch = rawLine.match(/^\s{2,}([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (nestedMatch && currentMapKey) {
      data[currentMapKey][nestedMatch[1]] = nestedMatch[2].trim().replace(/^["']|["']$/g, '');
      continue;
    }

    const topMatch = rawLine.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (topMatch) {
      const key = topMatch[1];
      const value = topMatch[2].trim();
      if (!value) {
        data[key] = {};
        currentMapKey = key;
      } else {
        data[key] = value.replace(/^["']|["']$/g, '');
        currentMapKey = null;
      }
    }
  }

  return data;
};

describe('agentskills.io frontmatter and marketplace manifest', () => {
  it('validates all tracked SKILL.md files against agentskills.io constraints', () => {
    const skillDirs = readdirSync(SKILLS_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);

    assert.ok(skillDirs.length >= 3, 'Expected at least 3 skills in skills/');

    for (const dirName of skillDirs) {
      const skillFile = join(SKILLS_DIR, dirName, 'SKILL.md');
      assert.ok(existsSync(skillFile), `Missing ${skillFile}`);

      const content = readFileSync(skillFile, 'utf8');
      const fm = parseFrontmatter(content);

      assert.equal(fm.name, dirName, `Skill name must match directory name (${dirName})`);
      assert.match(fm.name, /^[a-z0-9]+(-[a-z0-9]+)*$/, `Invalid skill name format: ${fm.name}`);
      assert.ok(fm.name.length <= 64, `Skill name exceeds 64 chars: ${fm.name}`);

      assert.equal(typeof fm.description, 'string', `Missing description in ${dirName}`);
      assert.ok(fm.description.length > 20, `Description too short in ${dirName}`);
      assert.ok(fm.description.length <= 1024, `Description exceeds 1024 chars in ${dirName}`);

      assert.equal(fm.license, 'MIT', `Expected MIT license in ${dirName}`);
      assert.equal(typeof fm.compatibility, 'string', `Missing compatibility in ${dirName}`);
      assert.ok(fm.compatibility.length <= 500, `Compatibility exceeds 500 chars in ${dirName}`);

      assert.equal(typeof fm.metadata, 'object', `Missing metadata map in ${dirName}`);
      assert.ok(fm.metadata.author, `Missing metadata.author in ${dirName}`);
      assert.ok(fm.metadata.version, `Missing metadata.version in ${dirName}`);
    }
  });

  it('validates .claude-plugin/marketplace.json structure and skill references', () => {
    assert.ok(existsSync(MARKETPLACE_PATH), 'Missing .claude-plugin/marketplace.json');

    const manifest = JSON.parse(readFileSync(MARKETPLACE_PATH, 'utf8'));
    assert.equal(manifest.name, 'agent-standards');
    assert.ok(manifest.owner?.name, 'marketplace.json must define owner.name');
    assert.ok(Array.isArray(manifest.plugins) && manifest.plugins.length >= 3, 'Expected >= 3 plugins');

    for (const plugin of manifest.plugins) {
      assert.ok(plugin.name, 'Plugin entry must have a name');
      assert.ok(plugin.description, `Plugin ${plugin.name} must have a description`);
      assert.ok(plugin.source, `Plugin ${plugin.name} must have a source path`);
      const skillPath = resolve(ROOT, plugin.source, 'SKILL.md');
      assert.ok(existsSync(skillPath), `Referenced SKILL.md not found for ${plugin.name}: ${skillPath}`);
    }

    const trackedSkills = readdirSync(SKILLS_DIR, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    const manifestSkills = manifest.plugins.map((plugin) => plugin.name).sort();
    assert.deepEqual(
      manifestSkills,
      trackedSkills,
      'marketplace.json plugins must match tracked skills/ directories bidirectionally'
    );
  });

  it('keeps README.md (English) and README.pt-BR.md cross-linked', () => {
    const enReadme = readFileSync(join(ROOT, 'README.md'), 'utf8');
    const ptReadme = readFileSync(join(ROOT, 'README.pt-BR.md'), 'utf8');

    assert.ok(enReadme.includes('./README.pt-BR.md'), 'README.md must link to README.pt-BR.md');
    assert.ok(enReadme.includes('npx skills add ApenasGabs/agent-standards'), 'README.md must include 1-line skills install');
    assert.ok(ptReadme.includes('./README.md'), 'README.pt-BR.md must link back to README.md');
  });
});
