import express, { type Express } from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { pinoHttp } from 'pino-http';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { isDbConnected } from './db/connect.js';
import { csrfProtection } from './middleware/csrf.js';
import { errorHandler } from './middleware/error.js';
import { authRouter } from './modules/auth/routes.js';
import { eventsRouter } from './modules/events/routes.js';
import { groupsRouter } from './modules/groups/routes.js';
import { groupInvitesRouter, publicInvitesRouter } from './modules/invites/routes.js';
import { usersRouter } from './modules/users/routes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(): Express {
  const env = getEnv();
  const app = express();

  app.set('trust proxy', 1);

  if (env.NODE_ENV !== 'test') {
    app.use(pinoHttp({ logger }));
  }

  app.use(
    helmet({
      contentSecurityPolicy: env.NODE_ENV === 'production' ? undefined : false,
    }),
  );

  if (env.NODE_ENV === 'development') {
    app.use(
      cors({
        origin: env.APP_ORIGIN,
        credentials: true,
      }),
    );
  }

  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  const healthHandler = async (_req: express.Request, res: express.Response) => {
    let dbOk = isDbConnected();
    if (dbOk && mongoose.connection.db) {
      try {
        await mongoose.connection.db.admin().ping();
      } catch {
        dbOk = false;
      }
    }
    res.status(dbOk ? 200 : 503).json({
      ok: dbOk,
      api: true,
      db: dbOk,
    });
  };

  app.get('/healthz', healthHandler);
  app.get('/api/v1/healthz', healthHandler);

  app.use('/api/v1', csrfProtection);
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/me', usersRouter);
  app.use('/api/v1/invites', publicInvitesRouter);
  app.use('/api/v1/groups', groupsRouter);
  app.use('/api/v1/groups/:groupId/invites', groupInvitesRouter);
  app.use('/api/v1/groups/:groupId/events', eventsRouter);

  // Serve built web app in production
  if (env.NODE_ENV === 'production') {
    const webDist = path.resolve(__dirname, '../../web/dist');
    if (fs.existsSync(webDist)) {
      app.use(express.static(webDist));
      app.get('/{*splat}', (_req, res, next) => {
        if (_req.path.startsWith('/api/')) {
          return next();
        }
        res.sendFile(path.join(webDist, 'index.html'));
      });
    }
  }

  app.use('/api/{*splat}', (_req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: 'Route not found' },
    });
  });

  app.use(errorHandler);

  return app;
}
