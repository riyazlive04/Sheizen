import { Router } from 'express';
import sheetsService from '../services/google/sheets.service';
import driveService from '../services/google/drive.service';
import claudeService from '../services/ai/claude.service';
import { authenticateToken } from '../middleware/auth';
import { scheduleRecurringDailyMessages, scheduleWeeklyRecurringReport } from '../queues';
import logger from '../utils/logger';

const router = Router();

// Apply authentication to all routes
router.use(authenticateToken);

// Get all clients
router.get('/', async (req, res) => {
  try {
    const clients = await sheetsService.getAllClients();
    res.json(clients);
  } catch (error) {
    logger.error('Error fetching clients:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get single client
router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const client = await sheetsService.getClient(id);

    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    res.json(client);
  } catch (error) {
    logger.error('Error fetching client:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update client
router.patch('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updates = req.body;

    await sheetsService.updateClient(id, updates);

    const updatedClient = await sheetsService.getClient(id);
    res.json(updatedClient);
  } catch (error) {
    logger.error('Error updating client:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Set client program
router.post('/:id/set-program', async (req, res) => {
  try {
    const { id } = req.params;
    const { program } = req.body;

    if (!program || !['one-time', '100-day'].includes(program)) {
      return res.status(400).json({ error: 'Invalid program type' });
    }

    await sheetsService.updateClient(id, {
      program,
      status: 'active',
      programStartDate: new Date().toISOString().split('T')[0],
      programDay: 0,
    });

    // If 100-day program, set up recurring automations
    if (program === '100-day') {
      await scheduleRecurringDailyMessages(id);
      await scheduleWeeklyRecurringReport(id);
      logger.info(`Set up 100-day program automations for ${id}`);
    }

    res.json({ success: true, program });
  } catch (error) {
    logger.error('Error setting program:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get client messages
router.get('/:id/messages', async (req, res) => {
  try {
    const { id } = req.params;
    const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;

    const messages = await sheetsService.getMessages(id, limit);
    res.json(messages);
  } catch (error) {
    logger.error('Error fetching messages:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get client daily logs
router.get('/:id/logs', async (req, res) => {
  try {
    const { id } = req.params;
    const { startDate, endDate } = req.query;

    const logs = await sheetsService.getDailyLogs(
      id,
      startDate as string,
      endDate as string
    );
    res.json(logs);
  } catch (error) {
    logger.error('Error fetching logs:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get client files from Drive
router.get('/:id/files', async (req, res) => {
  try {
    const { id } = req.params;
    const { subfolder } = req.query;

    const files = await driveService.listFiles(
      id,
      subfolder as 'media' | 'assessments' | 'plans' | 'weekly_reports' | undefined
    );
    res.json(files);
  } catch (error) {
    logger.error('Error fetching files:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Update client intake/assessment
router.post('/:id/update-intake', async (req, res) => {
  try {
    const { id } = req.params;
    const {
      age,
      gender,
      height,
      currentWeight,
      targetWeight,
      medicalConditions,
      allergies,
      foodPreferences,
    } = req.body;

    await sheetsService.updateClient(id, {
      age,
      gender,
      height,
      currentWeight,
      targetWeight,
      medicalConditions,
      allergies,
      foodPreferences,
    });

    res.json({ success: true });
  } catch (error) {
    logger.error('Error updating intake:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
