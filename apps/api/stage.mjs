import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const root = fileURLToPath(new URL('../../', import.meta.url));
const webDist = fileURLToPath(new URL('../web/dist/', import.meta.url));
export const STAGE_ADMIN_EMAIL = 'stage-admin@warehouse.local';
const DEMO_TTL_SECONDS = 60 * 60;
const STAGE_ORIGINS = new Set(['https://stage.reservoir.pp.ua', 'https://warehouse-stage.onrender.com']);

// Deliberately fail closed: never fall back to the production DATABASE_URL.
export function stageEnv(env = process.env) {
  if (env.WAREHOUSE_STAGE !== '1') throw new Error('WAREHOUSE_STAGE=1 required');
  let db;
  try { db = new URL(env.STAGE_DATABASE_URL); }
  catch { throw new Error('STAGE_DATABASE_URL is missing or invalid'); }
  if (!['postgres:', 'postgresql:'].includes(db.protocol) ||
      !db.hostname.endsWith('.neon.tech') || db.hostname.includes('-pooler.') ||
      db.pathname !== '/warehouse_stage' ||
      !['require', 'verify-full'].includes(db.searchParams.get('sslmode')) ||
      !db.username || !db.password) {
    throw new Error('Stage requires a direct TLS Neon warehouse_stage database URL');
  }
  if (env.DATABASE_URL && env.DATABASE_URL !== env.STAGE_DATABASE_URL) {
    throw new Error('Conflicting DATABASE_URL: refusing to start stage');
  }
  if (!env.SESSION_SECRET || env.SESSION_SECRET.length < 32) {
    throw new Error('A separate stage SESSION_SECRET of at least 32 characters is required');
  }
  if (!env.STAGE_ADMIN_PASSWORD || env.STAGE_ADMIN_PASSWORD.length < 16) {
    throw new Error('STAGE_ADMIN_PASSWORD of at least 16 characters is required');
  }
  return { ...env, DATABASE_URL: env.STAGE_DATABASE_URL, NODE_ENV: 'production',
    CORS_ORIGIN: 'https://stage.reservoir.pp.ua' };
}

// Registered only by the isolated Stage entrypoint, never createApp()/production.
export function registerStageDemo(app, env, { findAdmin, signSessionToken, getSessionCookieOptions, cookieName }) {
  stageEnv(env);
  app.get('/api/demo/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.json({ enabled: true });
  });
  app.post('/api/demo/login', async (req, res) => {
    const { API_ERROR_CODE, createApiErrorResponse } = await import('@warehouse/shared');
    res.setHeader('Cache-Control', 'no-store');
    // No cross-site POSTs (including a form submission that would replace the session).
    if (!STAGE_ORIGINS.has(req.get('origin')) ||
        (req.get('sec-fetch-site') && req.get('sec-fetch-site') !== 'same-origin')) {
      return res.status(403).json(createApiErrorResponse(API_ERROR_CODE.DEMO_UNAVAILABLE));
    }
    try {
      const user = await findAdmin();
      if (!user || !user.isActive || user.email !== STAGE_ADMIN_EMAIL || user.role !== 'admin') {
        return res.status(503).json(createApiErrorResponse(API_ERROR_CODE.DEMO_UNAVAILABLE));
      }
      const token = signSessionToken(user.id, user.role, DEMO_TTL_SECONDS);
      res.cookie(cookieName, token, {
        ...getSessionCookieOptions(), secure: true, httpOnly: true, sameSite: 'lax',
        maxAge: DEMO_TTL_SECONDS * 1000,
      });
      return res.json({ ok: true });
    } catch {
      console.error('Stage demo login failed');
      return res.status(503).json(createApiErrorResponse(API_ERROR_CODE.DEMO_UNAVAILABLE));
    }
  });
}

function isApiPath(path) {
  return path === '/api' || path.startsWith('/api/');
}

export function stageResponseHeaders(env, webContentSecurityPolicy) {
  const commit = env.RENDER_GIT_COMMIT;
  const revision = typeof commit === 'string' && commit.length === 40 && /^[a-f0-9]{40}$/.test(commit) ? commit : null;
  return (req, res, next) => {
    res.setHeader('X-Robots-Tag', 'noindex, nofollow');
    if (!isApiPath(req.path)) res.setHeader('Content-Security-Policy', webContentSecurityPolicy);
    if (req.path === '/api/ready') {
      res.setHeader('Cache-Control', 'no-store');
      if (revision) res.setHeader('X-Reservoir-Revision', revision);
    }
    next();
  };
}

function npm(args, env) {
  const result = spawnSync('npm', args, { cwd: root, env, stdio: 'inherit' });
  if (result.status !== 0) throw new Error('Stage build or migration failed');
}

async function start(env) {
  if (!existsSync(resolve(webDist, 'index.html'))) throw new Error('Build the web app before starting stage');
  Object.assign(process.env, env);
  npm(['exec', '-w', 'apps/api', '--', 'prisma', 'db', 'migrate', '--no-advance-ref'], env);

  const { db } = await import('./dist/prisma/db.js');
  const { hashPassword, signSessionToken, getSessionCookieOptions, SESSION_COOKIE_NAME } = await import('./dist/lib/crypto.js');
  const email = STAGE_ADMIN_EMAIL;
  const existing = await db.orm.public.User.select('id').where({ email }).first();
  if (!existing) {
    await db.orm.public.User.select('id').create({
      email, name: 'Stage Admin', role: 'admin', isActive: true,
      passwordHash: await hashPassword(env.STAGE_ADMIN_PASSWORD),
    });
  }
  const { createApp } = await import('./dist/app.js');
  const { default: express } = await import('express');
  const { securityHeaders } = await import('./dist/middleware/security.js');
  const { WEB_CONTENT_SECURITY_POLICY } = await import('@warehouse/shared');
  const api = createApp([...STAGE_ORIGINS]);
  const app = express();
  app.disable('x-powered-by');
  app.use(securityHeaders);
  app.use(stageResponseHeaders(env, WEB_CONTENT_SECURITY_POLICY));
  registerStageDemo(app, env, {
    findAdmin: () => db.orm.public.User.select('id', 'email', 'role', 'isActive').where({ email: STAGE_ADMIN_EMAIL }).first(),
    signSessionToken, getSessionCookieOptions, cookieName: SESSION_COOKIE_NAME,
  });
  app.use((req, res, next) => {
    if (isApiPath(req.path)) return api(req, res, next);
    next();
  });
  app.use(express.static(webDist, { index: false }));
  app.get(/.*/, (_req, res) => res.sendFile(resolve(webDist, 'index.html')));
  app.use((_req, res) => res.sendStatus(404));
  const port = Number(env.PORT || 10000);
  if (!Number.isInteger(port) || port <= 0 || port > 65535) throw new Error('Invalid PORT');
  const server = app.listen(port, '0.0.0.0', () => console.log('Warehouse Stage ready'));
  for (const signal of ['SIGTERM', 'SIGINT']) {
    process.once(signal, () => server.close(() => {
      db.close().then(() => process.exit(0), () => process.exit(1));
    }));
  }
}

async function main() {
  const env = stageEnv();
  if (process.argv[2] === 'build') npm(['run', 'build'], env);
  else if (process.argv[2] === 'start') await start(env);
  else throw new Error('Expected build or start');
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch(() => {
    console.error('Stage startup failed; check stage configuration, build and migration logs.');
    process.exit(1);
  });
}
