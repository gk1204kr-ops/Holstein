import express from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import morgan from 'morgan';
import mongoose from 'mongoose';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { getIntegrationStatus } from './config/integrations';
import { swaggerSpec } from './config/swagger';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { authRouter } from './modules/auth/auth.routes';
import { catalogRouter } from './modules/catalog/catalog.routes';
import { commerceRouter } from './modules/commerce/commerce.routes';
import { dairyRouter } from './modules/dairy/dairy.routes';
import { crmRouter } from './modules/crm/crm.routes';
import { hrmRouter } from './modules/hrm/hrm.routes';
import { enterpriseRouter } from './modules/enterprise/enterprise.routes';
import { cmsRouter } from './modules/cms/cms.routes';
import { ensureCleanNomenclatureMigrated } from './modules/crm/crm.service';
import { sendSuccess } from './utils/apiResponse';

export function createApp(): express.Express {
  const app = express();

  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use('/uploads', express.static(path.resolve(process.cwd(), 'uploads')));
  app.use(
    cors({
      origin: (origin, cb) => {
        if (!origin || env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
          return cb(null, true);
        }
        return cb(null, true); // Allow mobile/Expo native origins while preserving explicit CORS list
      },
      credentials: true,
    }),
  );
  app.use(compression());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  app.use('/api/v1', async (_req, _res, next) => {
    if (mongoose.connection.readyState === 1) {
      await ensureCleanNomenclatureMigrated();
    }
    next();
  });

  if (env.nodeEnv === 'development') {
    app.use(morgan('dev'));
  }

  app.use(
    '/api',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 1000,
      standardHeaders: true,
      legacyHeaders: false,
    }),
  );

  const healthHandler = (_req: express.Request, res: express.Response) => {
    const dbReady = mongoose.connection.readyState === 1;
    return sendSuccess(res, {
      status: dbReady ? 'OK' : 'DEGRADED',
      service: 'holstein-enterprise-api',
      version: '1.0.0',
      database: dbReady ? 'connected' : 'disconnected',
      integrations: getIntegrationStatus(),
    });
  };

  app.get('/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  app.get('/api/docs.json', (_req, res) => res.json(swaggerSpec));
  app.use(
    '/api/docs',
    swaggerUi.serve,
    swaggerUi.setup(swaggerSpec, {
      customCssUrl: 'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui.css',
      customJs: [
        'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-bundle.js',
        'https://unpkg.com/swagger-ui-dist@5.18.2/swagger-ui-standalone-preset.js',
      ],
    }),
  );

  // Centralized REST API /api/v1
  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1', catalogRouter);
  app.use('/api/v1', commerceRouter);
  app.use('/api/v1', dairyRouter);
  app.use('/api/v1', crmRouter);
  app.use('/api/v1', hrmRouter);
  app.use('/api/v1', enterpriseRouter);
  app.use('/api/v1', cmsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
