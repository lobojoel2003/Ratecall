import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: 'core',
          root: './packages/core',
          include: ['src/**/*.test.ts'],
          environment: 'node',
          // Pin a zone so date formatting tests mean the same thing everywhere.
          env: { TZ: 'America/New_York' },
        },
      },
      {
        test: {
          name: 'scrapers',
          root: './packages/scrapers',
          include: ['test/**/*.test.ts'],
          environment: 'node',
        },
      },
      {
        test: {
          name: 'server',
          root: './apps/server',
          include: ['test/**/*.test.ts'],
          environment: 'node',
          // Postgres tests share one database, so files run one at a time.
          fileParallelism: false,
        },
      },
      './apps/web/vite.config.ts',
    ],
    coverage: {
      provider: 'v8',
      include: ['packages/*/src/**', 'apps/server/src/**', 'apps/web/src/**'],
      exclude: ['**/*.test.*', '**/main.ts', '**/cli.ts', '**/*.d.ts'],
      reporter: ['text-summary', 'lcov', 'json-summary'],
    },
  },
});
