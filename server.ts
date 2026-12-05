/**
 * ------------------------------------------------------------------
 * ATTENDEASE SERVER ENGINEROOM
 * ------------------------------------------------------------------
 * Starts the HTTP server, mounts the API, and serves the built PWA.
 * ------------------------------------------------------------------
 */
import express from 'express';
import path from 'path';
import { dbStore } from './src/server/db/store';
import { apiRouter } from './src/server/routes/router';
import { errorHandler } from './src/server/middleware/errorHandler';
import { requireAuth } from './src/server/middleware/auth';

function parsePort(value: string | undefined): number {
  const port = Number(value || 3000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT value: ${value}`);
  }
  return port;
}

function getAllowedOrigins(): Set<string> {
  return new Set(
    (process.env.CORS_ALLOWED_ORIGINS || '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  );
}

function scheduleExcusePhotoCleanup() {
  const runAtNextUtcMidnight = () => {
    const now = new Date();
    const next = new Date(now);
    next.setUTCHours(24, 0, 0, 0);
    return next.getTime() - now.getTime();
  };

  const schedule = () => {
    setTimeout(() => {
      dbStore.cleanupOldExcusePhotos().catch((err) => {
        console.error('[Server] Excuse photo cleanup failed:', err);
      });
      schedule();
    }, runAtNextUtcMidnight());
  };

  schedule();
}

export let appRef: express.Express | undefined;

async function startServer() {
  const app = express();
  appRef = app;
  const PORT = parsePort(process.env.PORT);
  const isProduction = process.env.NODE_ENV === 'production';
  const isTest = process.env.NODE_ENV === 'test';
  const allowedOrigins = getAllowedOrigins();

  if (isProduction && !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is required in production (server-only; no anon fallback)');
  }

  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Permissions-Policy', 'geolocation=(self), camera=(), microphone=()');
    if (isProduction) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    next();
  });

  app.use(express.json({ limit: process.env.JSON_BODY_LIMIT || '8mb' }));
  app.use(express.urlencoded({ extended: true, limit: '1mb' }));

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    const sameOrigin = !origin || origin === `${req.protocol}://${req.get('host')}`;

    if (origin && !sameOrigin && !allowedOrigins.has(origin)) {
      return res.status(403).json({ error: { message: 'Origin not allowed' } });
    }

    if (origin && (sameOrigin || allowedOrigins.has(origin))) {
      res.header('Access-Control-Allow-Origin', origin);
      res.header('Vary', 'Origin');
      res.header('Access-Control-Allow-Credentials', 'true');
      res.header(
        'Access-Control-Allow-Headers',
        'Origin, X-Requested-With, Content-Type, Accept, Authorization, x-user-id, x-user-role, x-user-name',
      );
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    }

    if (req.method === 'OPTIONS') {
      return res.sendStatus(204);
    }
    return next();
  });

  app.use('/api', requireAuth, apiRouter);
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { message: 'API endpoint not found' } });
  });

  if (!isProduction && !isTest) {
    console.log('[Server] Initializing Vite middleware for development mode...');
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    console.log('[Server] Running in production mode. Serving static assets from dist/...');
    const distPath = path.join(process.cwd(), 'dist');
    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          const relativePath = path.relative(distPath, filePath).replace(/\\/g, '/');
          if (relativePath.endsWith('.html')) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            return;
          }
          if (relativePath.startsWith('assets/')) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
            return;
          }
          if (
            relativePath === 'sw.js' ||
            relativePath === 'manifest.json' ||
            relativePath === 'OneSignalSDKWorker.js'
          ) {
            res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
            return;
          }
          res.setHeader('Cache-Control', 'public, max-age=86400');
        },
      }),
    );

    app.get('*', (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      res.sendFile(path.join(distPath, 'index.html'), (error) => {
        if (error) next(error);
      });
    });
  }

  app.use(errorHandler);

  if (!isTest) {
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`🚀 AttendEase Server running on http://0.0.0.0:${PORT}`);
    });

    const shutdown = (signal: string) => {
      console.log(`[Server] ${signal} received; shutting down...`);
      server.close(() => process.exit(0));
      setTimeout(() => process.exit(1), 10_000).unref();
    };

    process.once('SIGTERM', () => shutdown('SIGTERM'));
    process.once('SIGINT', () => shutdown('SIGINT'));

    scheduleExcusePhotoCleanup();
  }
}

startServer().catch((err) => {
  console.error('[Server Fatal Startup Error]:', err);
  process.exit(1);
});
