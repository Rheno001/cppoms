import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { authenticateJwt } from './middleware/auth.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import { responseEnvelopeAndLogger } from './middleware/responseHandler.js';
import { adminRouter } from './modules/admin/admin.router.js';
import { authRouter } from './modules/auth/auth.router.js';
import { dashboardRouter } from './modules/dashboard/dashboard.router.js';
import { inventoryRouter } from './modules/inventory/inventory.router.js';
import { leaveRouter } from './modules/leave/leave.router.js';
import { notificationsRouter } from './modules/notifications/notifications.router.js';
import { reportsRouter } from './modules/reports/reports.router.js';
import { requestsRouter } from './modules/requests/requests.router.js';
import { transportRouter } from './modules/transport/transport.router.js';
import { webhooksRouter } from './modules/webhooks/webhooks.router.js';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json());
  app.use(responseEnvelopeAndLogger);

  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      service: 'cppoms-api',
      timestamp: new Date().toISOString(),
    });
  });

  // Public auth & signed webhook/email-action routes
  app.use('/api/auth', authRouter);
  app.use('/api', webhooksRouter);

  // All remaining /api routes require a valid JWT Bearer token (or demo header in dev)
  app.use('/api', authenticateJwt);

  app.use('/api/dashboard', dashboardRouter);
  app.use('/api', transportRouter);
  app.use('/api', inventoryRouter);
  app.use('/api/leave', leaveRouter);
  app.use('/api/requests', requestsRouter);
  app.use('/api/notifications', notificationsRouter);
  app.use('/api/reports', reportsRouter);
  app.use('/api', adminRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
