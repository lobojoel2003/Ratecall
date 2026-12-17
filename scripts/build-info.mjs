// Writes build-info.json with the version, build number and commit, so the
// web app footer, the /api/health endpoint and `ratecall-server version`
// all report the same build. CI sets RATECALL_BUILD_NUMBER to the run number.
import { execSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const { version } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));

function git(args) {
  try {
    return execSync(`git ${args}`, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
  } catch {
    return undefined;
  }
}

const info = {
  version: process.env.RATECALL_VERSION ?? version,
  buildNumber: process.env.RATECALL_BUILD_NUMBER ?? process.env.GITHUB_RUN_NUMBER ?? 'local',
  commit:
    process.env.RATECALL_COMMIT ?? process.env.GITHUB_SHA ?? git('rev-parse HEAD') ?? 'unknown',
  builtAt: process.env.SOURCE_DATE_EPOCH
    ? new Date(Number(process.env.SOURCE_DATE_EPOCH) * 1000).toISOString()
    : new Date().toISOString(),
};

writeFileSync(new URL('build-info.json', root), `${JSON.stringify(info, null, 2)}\n`);
console.log(`build-info: ${info.version}+build.${info.buildNumber} (${info.commit.slice(0, 7)})`);
