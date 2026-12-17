import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { compress } from 'hono/compress';
import { secureHeaders } from 'hono/secure-headers';
import { serveStatic } from '@hono/node-server/serve-static';
import { getConnInfo } from '@hono/node-server/conninfo';
import { buildIcs, normalizeZip, rateCaseEvents } from '@ratecall/core';
import type { BuildInfo } from './build-info.ts';
import { confirmationEmail } from './emails.ts';
import { caseFeed } from './feed.ts';
import type { Mailer } from './mailer.ts';
import { RateLimiter } from './rate-limit.ts';
import { watchRequestSchema } from './schema.ts';
import type { Store } from './store/types.ts';

export interface AppOptions {
  store: Store;
  mailer: Mailer;
  publicUrl: string;
  build: BuildInfo;
  webDist?: string;
  trustProxy?: boolean;
  log?: (message: string) => void;
}

function jsonError(c: Context, status: 400 | 404 | 429 | 500, code: string, message: string) {
  return c.json({ error: { code, message } }, status);
}

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{20,100}$/;

export function createApp(options: AppOptions): Hono {
  const { store, mailer, publicUrl, build } = options;
  const log = options.log ?? console.log;
  const app = new Hono();
  const watchLimiter = new RateLimiter(5, 60 * 60_000);
  const lookupLimiter = new RateLimiter(120, 60_000);

  const clientKey = (c: Context): string => {
    if (options.trustProxy) {
      const forwarded = c.req.header('x-forwarded-for')?.split(',')[0]?.trim();
      if (forwarded) return forwarded;
    }
    try {
      return getConnInfo(c).remote.address ?? 'unknown';
    } catch {
      return 'unknown';
    }
  };

  app.use(
    '*',
    secureHeaders({
      contentSecurityPolicy: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:'],
        fontSrc: ["'self'"],
        connectSrc: ["'self'"],
        workerSrc: ["'self'", 'blob:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
      },
      referrerPolicy: 'strict-origin-when-cross-origin',
      permissionsPolicy: { camera: [], microphone: [], geolocation: [] },
    }),
  );
  app.use('*', compress());
  app.use('/api/*', bodyLimit({ maxSize: 16 * 1024 }));
  app.use('/api/*', async (c, next) => {
    await next();
    if (!c.res.headers.has('cache-control')) c.header('cache-control', 'no-store');
  });

  app.onError((error, c) => {
    log(`[api] ${c.req.method} ${c.req.path}: ${error.stack ?? error.message}`);
    return jsonError(c, 500, 'internal', 'Something went wrong on our side.');
  });

  app.get('/api/health', (c) =>
    c.json({
      status: 'ok',
      version: build.version,
      buildNumber: build.buildNumber,
      commit: build.commit,
      store: store.kind,
      mailer: mailer.kind,
    }),
  );

  app.get('/api/stats', async (c) => {
    c.header('cache-control', 'public, max-age=300');
    return c.json(await store.stats());
  });

  app.get('/api/lookup', async (c) => {
    if (!lookupLimiter.take(clientKey(c))) {
      return jsonError(c, 429, 'rate_limited', 'Too many lookups. Try again in a minute.');
    }
    const zip = normalizeZip(c.req.query('zip') ?? '');
    if (!zip) return jsonError(c, 400, 'invalid_zip', 'Enter a five-digit ZIP code.');
    const result = await store.lookupZip(zip);
    c.header('cache-control', 'public, max-age=300');
    return c.json(result);
  });

  app.get('/api/cases', async (c) => {
    c.header('cache-control', 'public, max-age=300');
    return c.json({ cases: await store.listCases() });
  });

  app.get('/api/cases/:id', async (c) => {
    const detail = await store.getCase(c.req.param('id'));
    if (!detail) return jsonError(c, 404, 'not_found', 'We could not find that rate case.');
    c.header('cache-control', 'public, max-age=300');
    return c.json(detail);
  });

  app.get('/api/cases/:id/calendar.ics', async (c) => {
    const detail = await store.getCase(c.req.param('id'));
    if (!detail) return jsonError(c, 404, 'not_found', 'We could not find that rate case.');
    return c.body(buildIcs(rateCaseEvents(detail, publicUrl)), 200, {
      'content-type': 'text/calendar; charset=utf-8',
      'content-disposition': `attachment; filename="${detail.id}.ics"`,
    });
  });

  app.get('/api/cases/:id/feed.xml', async (c) => {
    const detail = await store.getCase(c.req.param('id'));
    if (!detail) return jsonError(c, 404, 'not_found', 'We could not find that rate case.');
    return c.body(caseFeed(detail, publicUrl), 200, {
      'content-type': 'application/atom+xml; charset=utf-8',
      'cache-control': 'public, max-age=900',
    });
  });

  app.post('/api/watch', async (c) => {
    if (!watchLimiter.take(clientKey(c))) {
      return jsonError(c, 429, 'rate_limited', 'Too many requests. Try again later.');
    }
    const body = await c.req.json().catch(() => undefined);
    const parsed = watchRequestSchema.safeParse(body);
    if (!parsed.success) {
      return jsonError(c, 400, 'invalid_request', 'Enter a valid email address.');
    }
    const detail = await store.getCase(parsed.data.caseId);
    if (!detail) return jsonError(c, 404, 'not_found', 'We could not find that rate case.');
    const token = randomBytes(24).toString('base64url');
    const sub = await store.createSubscription(detail.id, parsed.data.email, token);
    // Same response whether or not the address was already subscribed, so the
    // endpoint cannot be used to learn who follows a case.
    if (!sub.confirmedAt) {
      await mailer.send(
        confirmationEmail(detail, sub.email, `${publicUrl}/#/alerts/confirm/${sub.token}`),
      );
    }
    return c.json({ status: 'pending' }, 202);
  });

  const readToken = async (c: Context): Promise<string | undefined> => {
    const fromQuery = c.req.query('token');
    if (fromQuery) return fromQuery;
    const type = c.req.header('content-type') ?? '';
    if (type.includes('application/json')) {
      const body = (await c.req.json().catch(() => ({}))) as { token?: unknown };
      return typeof body.token === 'string' ? body.token : undefined;
    }
    const form = await c.req.parseBody().catch(() => ({}) as Record<string, unknown>);
    return typeof form.token === 'string' ? form.token : undefined;
  };

  // Links in emails open a page with a button, so mail scanners that follow
  // links cannot confirm or cancel on someone's behalf.
  app.get('/api/watch/confirm', (c) => {
    const token = c.req.query('token') ?? '';
    return c.redirect(`/#/alerts/confirm/${encodeURIComponent(token)}`, 303);
  });
  app.get('/api/watch/unsubscribe', (c) => {
    const token = c.req.query('token') ?? '';
    return c.redirect(`/#/alerts/stop/${encodeURIComponent(token)}`, 303);
  });

  app.post('/api/watch/confirm', async (c) => {
    const token = await readToken(c);
    if (!token || !TOKEN_PATTERN.test(token)) {
      return jsonError(c, 400, 'invalid_token', 'This link is not valid.');
    }
    const sub = await store.confirmSubscription(token);
    if (!sub) return jsonError(c, 404, 'not_found', 'This link has expired or was already used.');
    return c.json({ status: 'confirmed', caseId: sub.caseId });
  });

  app.post('/api/watch/unsubscribe', async (c) => {
    const token = await readToken(c);
    if (!token || !TOKEN_PATTERN.test(token)) {
      return jsonError(c, 400, 'invalid_token', 'This link is not valid.');
    }
    const sub = await store.unsubscribe(token);
    if (!sub) return jsonError(c, 404, 'not_found', 'This link is not valid.');
    return c.json({ status: 'unsubscribed', caseId: sub.caseId });
  });

  app.all('/api/*', (c) => jsonError(c, 404, 'not_found', 'No such endpoint.'));

  const webDist = options.webDist;
  if (webDist && existsSync(join(webDist, 'index.html'))) {
    const root = relative(process.cwd(), webDist) || '.';
    const indexHtml = readFileSync(join(webDist, 'index.html'), 'utf8');
    app.use('/assets/*', async (c, next) => {
      await next();
      if (c.res.status === 200) c.header('cache-control', 'public, max-age=31536000, immutable');
    });
    app.use('*', serveStatic({ root }));
    app.get('*', (c) => {
      c.header('cache-control', 'no-cache');
      return c.html(indexHtml);
    });
  } else {
    app.get('/', (c) =>
      c.text(
        `Ratecall API ${build.version}. Build the web app (npm run build) to serve it here, or run the Vite dev server.`,
      ),
    );
  }

  return app;
}
