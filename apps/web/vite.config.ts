import { cpSync, existsSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';

/**
 * pdf.js needs its standard font data and character maps to read text from
 * some PDFs. Serve them in development and copy them next to the build.
 */
function pdfjsAssets(): Plugin {
  const pdfjsRoot = dirname(createRequire(import.meta.url).resolve('pdfjs-dist/package.json'));
  const folders = ['standard_fonts', 'cmaps'];
  let outDir = 'dist';
  return {
    name: 'ratecall-pdfjs-assets',
    configResolved(config) {
      outDir = config.build.outDir;
    },
    configureServer(server) {
      server.middlewares.use('/pdfjs', (req, res, next) => {
        const path = normalize(decodeURIComponent((req.url ?? '').split('?')[0] ?? ''));
        const file = join(pdfjsRoot, path);
        if (
          !folders.some((f) => path.startsWith(`/${f}/`)) ||
          !existsSync(file) ||
          !statSync(file).isFile()
        ) {
          next();
          return;
        }
        res.setHeader('content-type', 'application/octet-stream');
        res.end(readFileSync(file));
      });
    },
    writeBundle() {
      for (const folder of folders) {
        cpSync(join(pdfjsRoot, folder), join(outDir, 'pdfjs', folder), { recursive: true });
      }
    },
  };
}

const root = fileURLToPath(new URL('../..', import.meta.url));
const infoPath = `${root}build-info.json`;
const pkg = JSON.parse(readFileSync(`${root}package.json`, 'utf8')) as { version: string };
const info = existsSync(infoPath)
  ? (JSON.parse(readFileSync(infoPath, 'utf8')) as Record<string, string>)
  : {
      version: pkg.version,
      buildNumber: 'dev',
      commit: 'local',
      builtAt: new Date().toISOString(),
    };

export default defineConfig(({ mode }) => ({
  plugins: [react(), pdfjsAssets()],
  // The static build is served from a sub-path on GitHub Pages.
  base: process.env.RATECALL_BASE ?? '/',
  define: {
    __APP_VERSION__: JSON.stringify(info.version),
    __BUILD_NUMBER__: JSON.stringify(info.buildNumber),
    __COMMIT_SHA__: JSON.stringify(info.commit),
    __BUILT_AT__: JSON.stringify(info.builtAt),
    // "static" bundles the sample data and needs no server.
    __STATIC_MODE__: JSON.stringify(mode === 'static' || process.env.VITE_STATIC === '1'),
  },
  server: {
    port: 5173,
    proxy: { '/api': 'http://localhost:8787' },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    chunkSizeWarningLimit: 900,
  },
  test: {
    name: 'web',
    root: fileURLToPath(new URL('.', import.meta.url)),
    include: ['src/**/*.test.{ts,tsx}'],
    environment: 'jsdom',
    setupFiles: ['./src/test-setup.ts'],
    env: { TZ: 'America/New_York' },
  },
}));
