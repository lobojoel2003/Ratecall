import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { demoDataset, type Dataset, type RateCase } from '@ratecall/core';
import { createApp } from './app.ts';
import { buildInfo } from './build-info.ts';
import { loadConfig, type Config } from './config.ts';
import { migrate } from './db/migrate.ts';
import { seed } from './db/seed.ts';
import { importZipCsv } from './import-zips.ts';
import { LogMailer, SmtpMailer, type Mailer } from './mailer.ts';
import { caseFileSchema } from './schema.ts';
import { MemoryStore } from './store/memory.ts';
import { PostgresStore } from './store/postgres.ts';
import type { Store } from './store/types.ts';
import { watchLoop, watchOnce } from './watcher.ts';

const HELP = `ratecall-server <command> [options]

Commands
  serve                      Run the API and serve the built web app
  migrate                    Apply database migrations
  seed --demo                Load the fictional sample dataset
  import-cases <file.json>…  Load curated case files (see data/cases/README.md)
  import-zips <file.csv>…    Load OpenEI utility-by-ZIP CSV files
  add-source <caseId> <adapter> <docket> <url> [options-json]
                             Watch a docket with a scraper adapter
  watch [--once]             Check watched dockets and send alerts
  version                    Print version and build

Environment: DATABASE_URL, PORT, PUBLIC_URL, SMTP_URL, MAIL_FROM,
RATECALL_DEMO, WATCH_INTERVAL_MINUTES, WEB_DIST, TRUST_PROXY,
MIGRATE_ON_START (default true).`;

function findWebDist(config: Config): string | undefined {
  if (config.webDist) return resolve(config.webDist);
  // The repository layout (and the container's): apps/server/dist/main.js next to apps/web/dist.
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 5; i += 1) {
    const candidate = join(dir, 'apps', 'web', 'dist');
    if (existsSync(join(candidate, 'index.html'))) return candidate;
    dir = dirname(dir);
  }
  return undefined;
}

function makeMailer(config: Config): Mailer {
  return config.smtpUrl ? new SmtpMailer(config.smtpUrl, config.mailFrom) : new LogMailer();
}

async function openStore(config: Config): Promise<Store> {
  if (!config.databaseUrl) {
    console.log('No DATABASE_URL set: using the in-memory store with the sample dataset.');
    return new MemoryStore(config.demo ? demoDataset() : undefined);
  }
  const store = PostgresStore.connect(config.databaseUrl);
  if (config.demo && (await store.listCases()).length === 0) {
    console.log(
      'Database has no rate cases: loading the sample dataset (RATECALL_DEMO=false to skip).',
    );
    await seed(store, demoDataset());
  }
  return store;
}

function requireDatabase(config: Config): string {
  if (!config.databaseUrl) throw new Error('This command needs DATABASE_URL');
  return config.databaseUrl;
}

async function loadCaseFile(path: string): Promise<{ dataset: Dataset; sources: number }> {
  const parsed = caseFileSchema.safeParse(JSON.parse(await readFile(path, 'utf8')));
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  ${i.path.join('.')}: ${i.message}`).join('\n');
    throw new Error(`${path} is not a valid case file:\n${issues}`);
  }
  const file = parsed.data;
  return {
    dataset: {
      utilities: file.utilities,
      serviceAreas: file.serviceAreas,
      cases: file.cases as RateCase[],
      filings: file.filings,
    },
    sources: file.sources.length,
  };
}

async function main(argv: string[]): Promise<number> {
  const [command, ...args] = argv;
  const config = loadConfig();
  const build = buildInfo();

  switch (command) {
    case 'serve': {
      // Containers start with an up-to-date schema; the advisory lock makes this safe to race.
      if (config.databaseUrl && process.env.MIGRATE_ON_START !== 'false') {
        await migrate(config.databaseUrl);
      }
      const store = await openStore(config);
      const mailer = makeMailer(config);
      const webDist = findWebDist(config);
      const app = createApp({
        store,
        mailer,
        publicUrl: config.publicUrl,
        build,
        trustProxy: config.trustProxy,
        ...(webDist ? { webDist } : {}),
      });
      const server = serve(
        { fetch: app.fetch, port: config.port, hostname: config.host },
        (info) => {
          console.log(
            `Ratecall ${build.version} (build ${build.buildNumber}) listening on http://${info.address}:${info.port} · store=${store.kind} mailer=${mailer.kind}${webDist ? '' : ' · web app not built'}`,
          );
        },
      );
      const shutdown = () => {
        server.close(() => void store.close().then(() => process.exit(0)));
        setTimeout(() => process.exit(0), 5_000).unref();
      };
      process.on('SIGINT', shutdown);
      process.on('SIGTERM', shutdown);
      return new Promise(() => undefined);
    }
    case 'migrate': {
      await migrate(requireDatabase(config));
      return 0;
    }
    case 'seed': {
      if (!args.includes('--demo')) {
        console.error('Only the sample dataset can be seeded this way: seed --demo');
        return 2;
      }
      const store = PostgresStore.connect(requireDatabase(config));
      await seed(store, demoDataset());
      await store.close();
      console.log('Loaded the sample dataset.');
      return 0;
    }
    case 'import-cases': {
      if (args.length === 0) throw new Error('Give one or more case files');
      const store = PostgresStore.connect(requireDatabase(config));
      try {
        for (const path of args) {
          const { dataset } = await loadCaseFile(path);
          await seed(store, dataset);
          const file = caseFileSchema.parse(JSON.parse(await readFile(path, 'utf8')));
          for (const s of file.sources) {
            await store.addSource(s.caseId, {
              adapter: s.adapter,
              docket: s.docket,
              url: s.url,
              ...(s.options ? { options: s.options } : {}),
            });
          }
          console.log(
            `${path}: ${dataset.cases.length} case(s), ${dataset.utilities.length} utilit(ies), ${file.sources.length} source(s)`,
          );
        }
      } finally {
        await store.close();
      }
      return 0;
    }
    case 'import-zips': {
      if (args.length === 0) throw new Error('Give one or more CSV files');
      const store = PostgresStore.connect(requireDatabase(config));
      try {
        for (const path of args) await importZipCsv(store, path);
      } finally {
        await store.close();
      }
      return 0;
    }
    case 'add-source': {
      const [caseId, adapter, docket, url, optionsJson] = args;
      if (!caseId || !adapter || !docket || !url) {
        throw new Error('Usage: add-source <caseId> <adapter> <docket> <url> [options-json]');
      }
      const store = PostgresStore.connect(requireDatabase(config));
      try {
        if (!(await store.getCase(caseId))) throw new Error(`No case with id ${caseId}`);
        const options = optionsJson
          ? (JSON.parse(optionsJson) as Record<string, unknown>)
          : undefined;
        const source = await store.addSource(caseId, {
          adapter,
          docket,
          url,
          ...(options ? { options } : {}),
        });
        console.log(`Watching ${url} for ${caseId} (source ${source.id})`);
      } finally {
        await store.close();
      }
      return 0;
    }
    case 'watch': {
      const store = PostgresStore.connect(requireDatabase(config));
      const mailer = makeMailer(config);
      try {
        if (args.includes('--once')) {
          const report = await watchOnce({ store, mailer, publicUrl: config.publicUrl });
          console.log(JSON.stringify(report, null, 2));
          return report.errors.length > 0 ? 1 : 0;
        }
        const controller = new AbortController();
        process.on('SIGINT', () => controller.abort());
        process.on('SIGTERM', () => controller.abort());
        await watchLoop({
          store,
          mailer,
          publicUrl: config.publicUrl,
          intervalMinutes: config.watchIntervalMinutes,
          signal: controller.signal,
        });
      } finally {
        await store.close();
      }
      return 0;
    }
    case 'version':
    case '--version':
      console.log(`${build.version}+build.${build.buildNumber} (${build.commit.slice(0, 7)})`);
      return 0;
    case undefined:
    case 'help':
    case '--help':
      console.log(HELP);
      return 0;
    default:
      console.error(`Unknown command "${command}"\n\n${HELP}`);
      return 2;
  }
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  },
);
