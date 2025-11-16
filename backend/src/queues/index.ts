import { Queue, Worker, QueueEvents } from 'bullmq';
import IORedis from 'ioredis';
import config from '../config';
import logger from '../utils/logger';
import { JobData } from '../types';

const connection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null,
});

// ============ QUEUES ============
export const replyQueue = new Queue<JobData>('reply-queue', { connection });
export const dailyQueue = new Queue<JobData>('daily-queue', { connection });
export const weeklyQueue = new Queue<JobData>('weekly-queue', { connection });
export const biWeeklyQueue = new Queue<JobData>('biweekly-queue', { connection });

// ============ QUEUE EVENTS ============
const replyQueueEvents = new QueueEvents('reply-queue', { connection });
const dailyQueueEvents = new QueueEvents('daily-queue', { connection });
const weeklyQueueEvents = new QueueEvents('weekly-queue', { connection });
const biWeeklyQueueEvents = new QueueEvents('biweekly-queue', { connection });

replyQueueEvents.on('completed', ({ jobId }) => {
  logger.info(`Reply job completed: ${jobId}`);
});

replyQueueEvents.on('failed', ({ jobId, failedReason }) => {
  logger.error(`Reply job failed: ${jobId} - ${failedReason}`);
});

// ============ HELPER FUNCTIONS ============
export function getRandomDelay(): number {
  const min = config.delays.minReplyDelay;
  const max = config.delays.maxReplyDelay;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export async function scheduleDelayedReply(
  clientId: string,
  message: string,
  mediaUrl?: string
): Promise<void> {
  const delay = getRandomDelay();

  await replyQueue.add(
    'send-reply',
    {
      type: 'send-reply',
      clientId,
      payload: {
        message,
        mediaUrl,
      },
    },
    {
      delay,
    }
  );

  logger.info(`Scheduled reply for ${clientId} with ${delay}ms delay`);
}

export async function scheduleDailyMessage(
  clientId: string,
  messageType: 'morning' | 'evening' | 'night',
  scheduledTime: Date
): Promise<void> {
  const delay = scheduledTime.getTime() - Date.now();

  if (delay <= 0) {
    logger.warn(`Scheduled time is in the past for ${clientId}`);
    return;
  }

  await dailyQueue.add(
    `daily-${messageType}`,
    {
      type: `daily-${messageType}`,
      clientId,
      payload: { messageType },
    },
    {
      delay,
    }
  );

  logger.info(`Scheduled ${messageType} message for ${clientId} at ${scheduledTime}`);
}

export async function scheduleWeeklyReport(clientId: string, weekNumber: number): Promise<void> {
  await weeklyQueue.add(
    'weekly-report',
    {
      type: 'weekly-report',
      clientId,
      payload: { weekNumber },
    },
    {
      delay: 0, // Execute immediately when called
    }
  );

  logger.info(`Scheduled weekly report for ${clientId}, week ${weekNumber}`);
}

export async function scheduleRecurringDailyMessages(clientId: string): Promise<void> {
  // Schedule morning message (6:30 AM)
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(6, 30, 0, 0);

  await dailyQueue.add(
    'daily-morning',
    {
      type: 'daily-morning',
      clientId,
      payload: {},
    },
    {
      repeat: {
        pattern: '30 6 * * *', // Every day at 6:30 AM
      },
    }
  );

  // Schedule night message (9:00 PM)
  await dailyQueue.add(
    'daily-night',
    {
      type: 'daily-night',
      clientId,
      payload: {},
    },
    {
      repeat: {
        pattern: '0 21 * * *', // Every day at 9:00 PM
      },
    }
  );

  logger.info(`Scheduled recurring daily messages for ${clientId}`);
}

export async function scheduleWeeklyRecurringReport(clientId: string): Promise<void> {
  await weeklyQueue.add(
    'weekly-report',
    {
      type: 'weekly-report',
      clientId,
      payload: {},
    },
    {
      repeat: {
        pattern: '0 10 * * 0', // Every Sunday at 10:00 AM
      },
    }
  );

  logger.info(`Scheduled recurring weekly reports for ${clientId}`);
}

export async function getQueueStats() {
  const replyStats = await replyQueue.getJobCounts();
  const dailyStats = await dailyQueue.getJobCounts();
  const weeklyStats = await weeklyQueue.getJobCounts();
  const biWeeklyStats = await biWeeklyQueue.getJobCounts();

  return {
    reply: replyStats,
    daily: dailyStats,
    weekly: weeklyStats,
    biWeekly: biWeeklyStats,
  };
}

logger.info('Queues initialized successfully');
