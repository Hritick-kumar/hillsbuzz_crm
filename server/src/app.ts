import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import pinoHttp from 'pino-http';
import swaggerJsdoc from 'swagger-jsdoc';
import swaggerUi from 'swagger-ui-express';
import { env } from './config/env';
import { logger } from './config/logger';
import { sanitizeInput } from './middleware/sanitize.middleware';
import { apiLimiter } from './middleware/rateLimiter.middleware';
import { errorHandler, notFoundHandler } from './middleware/error.middleware';

import authRoutes from './routes/auth.routes';
import usersAndRolesRoutes from './routes/usersAndRoles.routes';
import dashboardRoutes from './routes/dashboard.routes';
import leadsRoutes from './routes/leads.routes';
import clientsRoutes from './routes/clients.routes';
import dealsRoutes from './routes/deals.routes';
import quotationsRoutes from './routes/quotations.routes';
import projectsRoutes from './routes/projects.routes';
import tasksRoutes from './routes/tasks.routes';
import hrRoutes from './routes/hr.routes';
import financeRoutes from './routes/finance.routes';
import invoicesRoutes from './routes/invoices.routes';
import ticketsRoutes from './routes/tickets.routes';
import marketingRoutes from './routes/marketing.routes';
import documentsRoutes from './routes/documents.routes';
import reportsRoutes from './routes/reports.routes';
import systemRoutes from './routes/system.routes';
import whatsappWebhookRoutes from './routes/whatsappWebhook.routes';

const app = express();

app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));
app.use(cookieParser());
app.use(sanitizeInput);

if (env.NODE_ENV !== 'test') {
  app.use(pinoHttp({ logger }));
}

app.use('/api', apiLimiter);

// Health check
app.get('/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'HillsBuzz CRM API',
    timestamp: new Date().toISOString(),
  });
});

// Swagger OpenAPI docs
const swaggerSpec = swaggerJsdoc({
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'HillsBuzz Private Limited — CRM & Business Management API',
      version: '1.0.0',
      description: 'REST API v1 for HillsBuzz CRM (Leads, Clients, Sales, Projects, HR, Finance, GST Invoicing, Support, Reports)',
    },
    servers: [{ url: '/api/v1' }],
    components: {
      securitySchemes: {
        bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
      },
    },
    security: [{ bearerAuth: [] }],
  },
  apis: [],
});
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// API v1 routes (public routes before router-level authenticate middleware)
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/webhooks/whatsapp', whatsappWebhookRoutes);
app.use('/api/v1', usersAndRolesRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/leads', leadsRoutes);
app.use('/api/v1/clients', clientsRoutes);
app.use('/api/v1/deals', dealsRoutes);
app.use('/api/v1/quotations', quotationsRoutes);
app.use('/api/v1/projects', projectsRoutes);
app.use('/api/v1/tasks', tasksRoutes);
app.use('/api/v1/hr', hrRoutes);
app.use('/api/v1/finance', financeRoutes);
app.use('/api/v1/invoices', invoicesRoutes);
app.use('/api/v1/tickets', ticketsRoutes);
app.use('/api/v1/campaigns', marketingRoutes);
app.use('/api/v1/documents', documentsRoutes);
app.use('/api/v1/reports', reportsRoutes);
app.use('/api/v1/system', systemRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
