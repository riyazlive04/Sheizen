import { Router } from 'express';
import { generateToken } from '../middleware/auth';
import config from '../config';
import logger from '../utils/logger';

const router = Router();

router.post('/login', async (req, res) => {
  try {
    const { password } = req.body;

    if (!password) {
      return res.status(400).json({ error: 'Password required' });
    }

    if (password !== config.auth.adminPassword) {
      logger.warn('Failed login attempt');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const token = generateToken('admin');

    logger.info('Admin login successful');
    res.json({ token, user: { id: 'admin', role: 'admin' } });
  } catch (error) {
    logger.error('Login error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
