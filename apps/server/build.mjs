// Bundles the server into one ESM file. Workspace packages are inlined;
// npm dependencies stay external and are installed in the runtime image.
import { readFileSync, existsSync } from 'node:fs';
import { build } from 'esbuild';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
const external = Object.keys(pkg.dependencies).filter((name) => !name.startsWith('@ratecall/'));
const infoPath = new URL('../../build-info.json', import.meta.url);
const info = existsSync(infoPath) ? JSON.parse(readFileSync(infoPath, 'utf8')) : undefined;

await build({
  entryPoints: ['src/main.ts'],
  outfile: 'dist/main.js',
  bundle: true,
  platform: 'node',
  target: 'node22',
  format: 'esm',
  sourcemap: true,
  external,
  banner: { js: '#!/usr/bin/env node' },
  define: { __RATECALL_BUILD_INFO__: info ? JSON.stringify(info) : 'undefined' },
  legalComments: 'linked',
  logLevel: 'info',
});
