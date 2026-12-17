import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

export interface BuildInfo {
  version: string;
  buildNumber: string;
  commit: string;
  builtAt: string;
}

// Replaced by esbuild at build time; undefined when running from source.
declare const __RATECALL_BUILD_INFO__: BuildInfo | undefined;

function fromFile(): BuildInfo | undefined {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 5; i += 1) {
    const candidate = join(dir, 'build-info.json');
    if (existsSync(candidate)) {
      return JSON.parse(readFileSync(candidate, 'utf8')) as BuildInfo;
    }
    dir = dirname(dir);
  }
  return undefined;
}

export function buildInfo(): BuildInfo {
  const baked =
    typeof __RATECALL_BUILD_INFO__ !== 'undefined' ? __RATECALL_BUILD_INFO__ : undefined;
  const info = baked ?? fromFile();
  return {
    version: process.env.RATECALL_VERSION ?? info?.version ?? '0.0.0-dev',
    buildNumber: process.env.RATECALL_BUILD_NUMBER ?? info?.buildNumber ?? 'local',
    commit: process.env.RATECALL_COMMIT ?? info?.commit ?? 'unknown',
    builtAt: info?.builtAt ?? new Date(0).toISOString(),
  };
}
