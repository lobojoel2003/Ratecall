// Bumps the version everywhere it lives and opens a CHANGELOG section for it.
//
//   npm run version:bump -- patch        1.0.0 -> 1.0.1
//   npm run version:bump -- minor        1.0.0 -> 1.1.0
//   npm run version:bump -- major        1.0.0 -> 2.0.0
//   npm run version:bump -- 1.2.0-rc.1   set an exact version
//
// Then commit and merge to main: the Release workflow sees a version with no
// tag, runs the checks, creates the tag and publishes the release and image.
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const WORKSPACES = ['packages/core', 'packages/scrapers', 'apps/server', 'apps/web'];
const SEMVER = /^(\d+)\.(\d+)\.(\d+)(-[0-9A-Za-z.-]+)?$/;

const readJson = (path) => JSON.parse(readFileSync(new URL(path, root), 'utf8'));
const writeJson = (path, value) =>
  writeFileSync(new URL(path, root), `${JSON.stringify(value, null, 2)}\n`);

export function nextVersion(current, bump) {
  const m = SEMVER.exec(current);
  if (!m) throw new Error(`Current version ${current} is not semver`);
  const [major, minor, patch] = m.slice(1, 4).map(Number);
  if (bump === 'major') return `${major + 1}.0.0`;
  if (bump === 'minor') return `${major}.${minor + 1}.0`;
  if (bump === 'patch')
    return m[4] ? `${major}.${minor}.${patch}` : `${major}.${minor}.${patch + 1}`;
  if (SEMVER.test(bump)) return bump;
  throw new Error(`Use major, minor, patch or an exact version, not "${bump}"`);
}

function main() {
  const bump = process.argv[2];
  if (!bump) {
    console.error('Usage: npm run version:bump -- <major|minor|patch|x.y.z>');
    process.exit(2);
  }
  const pkg = readJson('package.json');
  const previous = pkg.version;
  const version = nextVersion(previous, bump);

  pkg.version = version;
  writeJson('package.json', pkg);
  for (const dir of WORKSPACES) {
    const ws = readJson(`${dir}/package.json`);
    ws.version = version;
    for (const deps of [ws.dependencies, ws.devDependencies]) {
      for (const name of Object.keys(deps ?? {})) {
        if (name.startsWith('@ratecall/')) deps[name] = version;
      }
    }
    writeJson(`${dir}/package.json`, ws);
  }

  const lock = readJson('package-lock.json');
  lock.version = version;
  for (const key of ['', ...WORKSPACES]) {
    const entry = lock.packages[key];
    if (!entry) continue;
    entry.version = version;
    for (const deps of [entry.dependencies, entry.devDependencies]) {
      for (const name of Object.keys(deps ?? {})) {
        if (name.startsWith('@ratecall/')) deps[name] = version;
      }
    }
  }
  writeJson('package-lock.json', lock);

  const changelogPath = new URL('CHANGELOG.md', root);
  const changelog = readFileSync(changelogPath, 'utf8');
  const today = new Date().toISOString().slice(0, 10);
  if (!changelog.includes(`## [${version}]`)) {
    const updated = changelog
      .replace('## [Unreleased]', `## [Unreleased]\n\n## [${version}] - ${today}`)
      .replace(
        /\[Unreleased\]: (.+)\/compare\/v[^.]+\.[^.]+\.[^.\s]+\.\.\.HEAD/,
        `[Unreleased]: $1/compare/v${version}...HEAD\n[${version}]: $1/compare/v${previous}...v${version}`,
      );
    writeFileSync(changelogPath, updated);
  }

  console.log(`Version is now ${version}. Next:
  1. Fill in the ${version} section of CHANGELOG.md
  2. git commit -am "Release v${version}" and merge to main
  3. The Release workflow tags v${version} and publishes the release and image`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
