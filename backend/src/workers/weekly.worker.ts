import { Worker } from 'bullmq';
import IORedis from 'ioredis';
import config from '../config';
import logger from '../utils/logger';
import twilioService from '../services/twilio.service';
import sheetsService from '../services/google/sheets.service';
import driveService from '../services/google/drive.service';
import ttsService from '../services/google/tts.service';
import claudeService from '../services/ai/claude.service';
import { JobData, WeeklyReport } from '../types';
import PDFDocument from 'pdfkit';

const connection = new IORedis(config.redis.url, {
  maxRetriesPerRequest: null,
});

async function generateWeeklyReportPDF(report: WeeklyReport): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument();
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.fontSize(24).text('Weekly Progress Report', { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).text(`Week ${report.weekNumber}`, { align: 'center' });
    doc.text(`${report.startDate} to ${report.endDate}`, { align: 'center' });
    doc.moveDown(2);

    // Summary Stats
    doc.fontSize(18).text('Summary', { underline: true });
    doc.moveDown();
    doc.fontSize(12);
    doc.text(`Average Weight: ${report.summary.avgWeight.toFixed(1)} kg`);
    doc.text(
      `Weight Change: ${report.summary.weightChange >= 0 ? '+' : ''}${report.summary.weightChange.toFixed(1)} kg`
    );
    doc.text(`Meals Logged: ${report.summary.mealsLogged}`);
    doc.text(`Compliance Rate: ${report.summary.complianceRate}%`);
    doc.moveDown(2);

    // Highlights
    if (report.summary.highlights.length > 0) {
      doc.fontSize(18).text('Highlights', { underline: true });
      doc.moveDown();
      doc.fontSize(12);
      report.summary.highlights.forEach((highlight) => {
        doc.text(`✓ ${highlight}`);
      });
      doc.moveDown(2);
    }

    // Concerns
    if (report.summary.concerns.length > 0) {
      doc.fontSize(18).text('Areas for Improvement', { underline: true });
      doc.moveDown();
      doc.fontSize(12);
      report.summary.concerns.forEach((concern) => {
        doc.text(`• ${concern}`);
      });
    }

    doc.end();
  });
}

export const weeklyWorker = new Worker<JobData>(
  'weekly-queue',
  async (job) => {
    const { clientId, payload } = job.data;
    const { weekNumber } = payload;

    try {
      const client = await sheetsService.getClient(clientId);
      if (!client) {
        throw new Error(`Client not found: ${clientId}`);
      }

      // Calculate date range
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - 7);

      // Get logs for the week
      const logs = await sheetsService.getDailyLogs(
        clientId,
        startDate.toISOString().split('T')[0],
        endDate.toISOString().split('T')[0]
      );

      // Calculate summary
      const weights = logs.map((log) => log.weight).filter((w): w is number => w !== undefined);
      const avgWeight = weights.length > 0 ? weights.reduce((a, b) => a + b, 0) / weights.length : 0;
      const weightChange = weights.length >= 2 ? weights[weights.length - 1] - weights[0] : 0;
      const mealsLogged = logs.reduce((sum, log) => sum + log.meals.length, 0);
      const complianceRate = Math.round((mealsLogged / (7 * 3)) * 100); // Assuming 3 main meals per day

      // Generate highlights and concerns
      const highlights: string[] = [];
      const concerns: string[] = [];

      if (weightChange < 0) {
        highlights.push(`Lost ${Math.abs(weightChange).toFixed(1)}kg this week!`);
      }
      if (complianceRate >= 80) {
        highlights.push('Excellent meal logging consistency!');
      }
      if (mealsLogged >= 18) {
        highlights.push('Great tracking throughout the week!');
      }

      if (complianceRate < 50) {
        concerns.push('Meal logging could be improved');
      }
      if (weightChange > 1) {
        concerns.push('Weight increased - let\'s review the plan');
      }

      // Create report object
      const report: Omit<WeeklyReport, 'id' | 'createdAt'> = {
        clientId,
        weekNumber: weekNumber || Math.floor(
          (Date.now() - new Date(client.programStartDate || Date.now()).getTime()) /
            (7 * 24 * 60 * 60 * 1000)
        ),
        startDate: startDate.toISOString().split('T')[0],
        endDate: endDate.toISOString().split('T')[0],
        summary: {
          avgWeight,
          weightChange,
          mealsLogged,
          complianceRate,
          highlights,
          concerns,
        },
      };

      // Generate PDF
      const pdfBuffer = await generateWeeklyReportPDF(report as WeeklyReport);
      const pdfFileName = `weekly_report_week${report.weekNumber}_${Date.now()}.pdf`;
      const { webViewLink: pdfUrl } = await driveService.uploadFile(
        clientId,
        'weekly_reports',
        pdfFileName,
        pdfBuffer,
        'application/pdf'
      );

      // Generate summary text for voice note
      const summaryText = await claudeService.generateWeeklySummary({
        clientName: client.name,
        weekNumber: report.weekNumber,
        avgWeight,
        weightChange,
        mealsLogged,
        complianceRate,
        highlights,
        concerns,
      });

      // Generate voice note
      const audioBuffer = await ttsService.synthesizeWeeklySummary(summaryText);
      const audioFileName = `weekly_summary_week${report.weekNumber}_${Date.now()}.mp3`;
      const { webViewLink: audioUrl } = await driveService.uploadFile(
        clientId,
        'weekly_reports',
        audioFileName,
        audioBuffer,
        'audio/mpeg'
      );

      // Make audio public for Twilio
      const publicAudioUrl = await driveService.getPublicUrl(
        audioUrl.split('/')[audioUrl.split('/').length - 1]
      );

      // Send WhatsApp message with PDF link and voice note
      const message = `📊 Your Weekly Report - Week ${report.weekNumber}\n\n${summaryText}\n\n📄 PDF Report: ${pdfUrl}`;

      await twilioService.sendMessage(client.phone, message);
      await twilioService.sendVoiceNote(
        client.phone,
        publicAudioUrl,
        '🎵 Listen to your weekly summary!'
      );

      logger.info(`Weekly report sent to ${client.phone}`);
    } catch (error) {
      logger.error(`Error in weekly worker for ${clientId}:`, error);
      throw error;
    }
  },
  { connection }
);

weeklyWorker.on('completed', (job) => {
  logger.info(`Weekly job ${job.id} completed`);
});

weeklyWorker.on('failed', (job, err) => {
  logger.error(`Weekly job ${job?.id} failed:`, err);
});

logger.info('Weekly worker started');
