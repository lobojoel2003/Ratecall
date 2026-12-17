export interface Config {
  port: number;
  host: string;
  databaseUrl?: string;
  publicUrl: string;
  smtpUrl?: string;
  mailFrom: string;
  demo: boolean;
  watchIntervalMinutes: number;
  /** Directory of the built web app to serve, if present. */
  webDist?: string;
  /** Trust X-Forwarded-For for rate limiting (set when behind a proxy). */
  trustProxy: boolean;
}

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.PORT ?? 8787);
  const publicUrl = (env.PUBLIC_URL ?? `http://localhost:${port}`).replace(/\/$/, '');
  return {
    port,
    host: env.HOST ?? '0.0.0.0',
    ...(env.DATABASE_URL ? { databaseUrl: env.DATABASE_URL } : {}),
    publicUrl,
    ...(env.SMTP_URL ? { smtpUrl: env.SMTP_URL } : {}),
    mailFrom: env.MAIL_FROM ?? 'Ratecall <alerts@localhost>',
    demo: bool(env.RATECALL_DEMO, true),
    watchIntervalMinutes: Math.max(5, Number(env.WATCH_INTERVAL_MINUTES ?? 60)),
    ...(env.WEB_DIST ? { webDist: env.WEB_DIST } : {}),
    trustProxy: bool(env.TRUST_PROXY, false),
  };
}
