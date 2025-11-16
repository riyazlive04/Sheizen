import express from 'express';
import cors from 'cors';
import config from './config';
import logger from './utils/logger';

// Import routes
import authRoutes from './routes/auth.routes';
import webhookRoutes from './routes/webhook.routes';
import clientsRoutes from './routes/clients.routes';
import plansRoutes from './routes/plans.routes';
import reportsRoutes from './routes/reports.routes';

// Import workers
import './workers/reply.worker';
import './workers/daily.worker';
import './workers/weekly.worker';

// Import services (to initialize)
import sheetsService from './services/google/sheets.service';

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/webhook', webhookRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/plans', plansRoutes);
app.use('/api/reports', reportsRoutes);

// Error handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Initialize and start server
async function start() {
  try {
    // Initialize Google Sheets
    logger.info('Initializing Google Sheets...');
    await sheetsService.initializeSheets();

    // Start server
    app.listen(config.port, () => {
      logger.info(`🚀 Shiezen Backend started on port ${config.port}`);
      logger.info(`Environment: ${config.env}`);
      logger.info(`Mock Twilio: ${config.features.enableMockTwilio}`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Handle shutdown gracefully
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully...');
  process.exit(0);
});

start();
