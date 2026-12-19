import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(currentDir, '..');

const readJson = (relativePath) =>
  JSON.parse(fs.readFileSync(path.join(repoRoot, relativePath), 'utf8'));

const readText = (relativePath) =>
  fs.readFileSync(path.join(repoRoot, relativePath), 'utf8');

test('.releaserc.json configura Semantic Release na main com changelog e npmPublish desabilitado', () => {
  const config = readJson('.releaserc.json');

  assert.deepEqual(config.branches, ['main']);
  assert.equal(config.tagFormat, 'v${version}');
  assert.ok(Array.isArray(config.plugins), 'plugins deve ser um array');

  const findPlugin = (name) =>
    config.plugins.find((entry) => (Array.isArray(entry) ? entry[0] === name : entry === name));

  const commitAnalyzer = findPlugin('@semantic-release/commit-analyzer');
  assert.ok(commitAnalyzer, 'deve incluir @semantic-release/commit-analyzer');
  assert.equal(commitAnalyzer[1].preset, 'conventionalcommits');

  const releaseNotes = findPlugin('@semantic-release/release-notes-generator');
  assert.ok(releaseNotes, 'deve incluir @semantic-release/release-notes-generator');
  assert.equal(releaseNotes[1].preset, 'conventionalcommits');

  const changelog = findPlugin('@semantic-release/changelog');
  assert.ok(changelog, 'deve incluir @semantic-release/changelog');
  assert.equal(changelog[1].changelogFile, 'CHANGELOG.md');

  const npmPlugin = findPlugin('@semantic-release/npm');
  assert.ok(npmPlugin, 'deve incluir @semantic-release/npm');
  assert.equal(npmPlugin[1].npmPublish, false);

  const gitPlugin = findPlugin('@semantic-release/git');
  assert.ok(gitPlugin, 'deve incluir @semantic-release/git');
  assert.deepEqual(gitPlugin[1].assets, ['CHANGELOG.md', 'package.json']);
  assert.match(gitPlugin[1].message, /\[skip ci\]/);

  const githubPlugin = findPlugin('@semantic-release/github');
  assert.ok(githubPlugin, 'deve incluir @semantic-release/github');
});

test('.github/workflows/release.yml valida antes de publicar e mantém o repo zero-dependency', () => {
  const workflow = readText('.github/workflows/release.yml');

  assert.match(workflow, /branches:\s*\n\s*-\s*main/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /contents:\s*write/);
  assert.match(workflow, /needs:\s*validate/);
  assert.match(workflow, /fetch-depth:\s*0/);
  assert.match(workflow, /uses:\s*cycjimmy\/semantic-release-action@v6/);
  assert.match(workflow, /@semantic-release\/changelog@6/);
  assert.match(workflow, /@semantic-release\/git@10/);
  assert.match(workflow, /conventional-changelog-conventionalcommits@9/);
  assert.match(workflow, /GITHUB_STEP_SUMMARY/);
  assert.doesNotMatch(workflow, /npm\s+ci/, 'não deve depender de package-lock.json inexistente');
});

test('package.json inclui CHANGELOG.md em files e permanece sem dependencies', () => {
  const pkg = readJson('package.json');

  assert.ok(Array.isArray(pkg.files) && pkg.files.includes('CHANGELOG.md'));
  assert.equal(pkg.dependencies, undefined);
  assert.equal(pkg.devDependencies, undefined);
});
