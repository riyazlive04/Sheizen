import { Router } from 'express';
import sheetsService from '../services/google/sheets.service';
import { authenticateToken } from '../middleware/auth';
import { scheduleWeeklyReport, getQueueStats } from '../queues';
import logger from '../utils/logger';

const router = Router();

// Apply authentication to all routes
router.use(authenticateToken);

// Generate weekly report
router.post('/weekly', async (req, res) => {
  try {
    const { clientId, weekNumber } = req.body;

    if (!clientId) {
      return res.status(400).json({ error: 'Client ID required' });
    }

    const client = await sheetsService.getClient(clientId);
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    await scheduleWeeklyReport(clientId, weekNumber || 0);

    logger.info(`Scheduled weekly report for ${clientId}`);
    res.json({ success: true });
  } catch (error) {
    logger.error('Error scheduling weekly report:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get queue statistics
router.get('/queue-stats', async (req, res) => {
  try {
    const stats = await getQueueStats();
    res.json(stats);
  } catch (error) {
    logger.error('Error fetching queue stats:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
