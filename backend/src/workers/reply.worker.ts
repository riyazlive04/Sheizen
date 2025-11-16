import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import config from '../config';
import logger from '../utils/logger';
import twilioService from '../services/twilio.service';
import sheetsService from '../services/google/sheets.service';
import { JobData } from '../types';

const connection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null,
});

export const replyWorker = new Worker<JobData>(
  'reply-queue',
  async (job) => {
    const { clientId, payload } = job.data;
    const { message, mediaUrl } = payload;

    try {
      const client = await sheetsService.getClient(clientId);
      if (!client) {
        throw new Error(`Client not found: ${clientId}`);
      }

      let twilioSid: string;

      if (mediaUrl) {
        twilioSid = await twilioService.sendMediaMessage(client.phone, message, mediaUrl);
      } else {
        twilioSid = await twilioService.sendMessage(client.phone, message);
      }

      // Log message to sheets
      await sheetsService.createMessage({
        clientId,
        direction: 'outbound',
        type: mediaUrl ? 'image' : 'text',
        content: message,
        mediaUrl,
        timestamp: new Date().toISOString(),
        twilioSid,
      });

      logger.info(`Reply sent to ${client.phone}: ${message.substring(0, 50)}...`);
    } catch (error) {
      logger.error(`Error in reply worker for ${clientId}:`, error);
      throw error;
    }
  },
  { connection }
);

replyWorker.on('completed', (job) => {
  logger.info(`Reply job ${job.id} completed`);
});

replyWorker.on('failed', (job, err) => {
  logger.error(`Reply job ${job?.id} failed:`, err);
});

logger.info('Reply worker started');
