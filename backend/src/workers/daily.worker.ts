import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import config from '../config';
import logger from '../utils/logger';
import twilioService from '../services/twilio.service';
import sheetsService from '../services/google/sheets.service';
import claudeService from '../services/ai/claude.service';
import { JobData } from '../types';
import { getRandomDelay } from '../queues';

const connection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null,
});

const MORNING_MESSAGES = [
  "Good morning! ☀️ Ready to crush today's goals? Let's make it amazing!",
  '🌅 Rise and shine! Another day to treat your body right. How are you feeling?',
  "Morning superstar! 🌟 Today's going to be a great day for healthy choices!",
  "Good morning! 💪 Remember, every healthy choice counts. You've got this!",
  '☀️ New day, new opportunities! Ready to make today count?',
];

const NIGHT_MESSAGES = [
  "Sleep well! 😴 You did great today. Rest up and let's do it again tomorrow!",
  '🌙 Time to recharge! Your body deserves good rest. Sweet dreams!',
  "Night night! 💤 Proud of your efforts today. Tomorrow's another chance to shine!",
  '✨ End of another day! Reflect on your wins, big or small. Sleep tight!',
  '🌟 Rest well tonight! Your consistency is building amazing results!',
];

const EVENING_TIPS = [
  '💡 Tip: Drink water before your meal to help with portion control!',
  '🥗 Remember: Fill half your plate with vegetables for optimal nutrition!',
  '⏰ Timing matters: Try to eat dinner at least 2-3 hours before bed!',
  '🧘‍♀️ Quick reminder: Stress affects digestion. Take a few deep breaths before eating!',
  '📝 Food journal: Noticed any patterns in your eating habits this week?',
];

export const dailyWorker = new Worker<JobData>(
  'daily-queue',
  async (job) => {
    const { type, clientId } = job.data;

    try {
      const client = await sheetsService.getClient(clientId);
      if (!client) {
        throw new Error(`Client not found: ${clientId}`);
      }

      let message = '';

      switch (type) {
        case 'daily-morning':
          message = MORNING_MESSAGES[Math.floor(Math.random() * MORNING_MESSAGES.length)];
          message += "\n\nDon't forget to share your weight today! 📊";
          break;

        case 'daily-evening':
          message = EVENING_TIPS[Math.floor(Math.random() * EVENING_TIPS.length)];
          break;

        case 'daily-night':
          message = NIGHT_MESSAGES[Math.floor(Math.random() * NIGHT_MESSAGES.length)];
          break;

        default:
          logger.warn(`Unknown daily message type: ${type}`);
          return;
      }

      const twilioSid = await twilioService.sendMessage(client.phone, message);

      await sheetsService.createMessage({
        clientId,
        direction: 'outbound',
        type: 'text',
        content: message,
        timestamp: new Date().toISOString(),
        twilioSid,
      });

      logger.info(`Daily ${type} message sent to ${client.phone}`);
    } catch (error) {
      logger.error(`Error in daily worker for ${clientId}:`, error);
      throw error;
    }
  },
  { connection }
);

dailyWorker.on('completed', (job) => {
  logger.info(`Daily job ${job.id} completed`);
});

dailyWorker.on('failed', (job, err) => {
  logger.error(`Daily job ${job?.id} failed:`, err);
});

logger.info('Daily worker started');
