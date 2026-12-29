import express from 'express';
import cookieParser from 'cookie-parser';
import { securityHeadersMiddleware } from './middleware/securityHeaders.ts';
import { mountAuthRoutes } from './routes/authRoutes.ts';
import { mountAccountRoutes } from './routes/accountRoutes.ts';
import { mountWorkspaceRoutes } from './routes/workspaceRoutes.ts';
import { mountAdminRoutes } from './routes/adminRoutes.ts';
import { mountHealthRoutes } from './routes/healthRoutes.ts';
import { mountAiRoutes } from './routes/aiRoutes.ts';
import { mountAgentRoutes } from './routes/agentRoutes.ts';
import { mountTenderIqRoutes } from './routes/tenderiqRoutes.ts';

export function createApp(): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.use(securityHeadersMiddleware);
  const uploadJsonParser = express.json({ limit: '8mb' });
  app.use(
    [
      '/api/agent/upload',
      '/api/workspace/documents',
      '/api/account/photo',
      '/api/tenders/upload',
      '/api/documents/upload',
      '/api/v1/documents/analyze',
      '/api/v1/assistant/query',
    ],
    uploadJsonParser
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

  mountAuthRoutes(app);
  mountAccountRoutes(app);
  mountWorkspaceRoutes(app);
  mountAdminRoutes(app);
  mountHealthRoutes(app);
  mountAiRoutes(app);
  mountAgentRoutes(app);
  mountTenderIqRoutes(app);

  return app;
}
