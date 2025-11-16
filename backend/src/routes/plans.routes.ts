import { Router } from 'express';
import sheetsService from '../services/google/sheets.service';
import driveService from '../services/google/drive.service';
import claudeService from '../services/ai/claude.service';
import twilioService from '../services/twilio.service';
import { authenticateToken } from '../middleware/auth';
import { scheduleDelayedReply } from '../queues';
import logger from '../utils/logger';
import PDFDocument from 'pdfkit';

const router = Router();

// Apply authentication to all routes
router.use(authenticateToken);

// Generate diet plan
router.post('/generate', async (req, res) => {
  try {
    const { clientId } = req.body;

    if (!clientId) {
      return res.status(400).json({ error: 'Client ID required' });
    }

    const client = await sheetsService.getClient(clientId);
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    // Generate plan using Claude
    const dietCards = await claudeService.generateDietPlan({
      name: client.name,
      goal: client.goal || 'general health',
      currentWeight: client.currentWeight || 70,
      targetWeight: client.targetWeight || 65,
      allergies: client.allergies,
      foodPreferences: client.foodPreferences,
      medicalConditions: client.medicalConditions,
    });

    // Save as draft
    const plan = await sheetsService.createPlan({
      clientId,
      type: 'diet',
      status: 'draft',
      content: dietCards,
    });

    logger.info(`Generated diet plan for ${clientId}: ${plan.id}`);

    res.json({ success: true, planId: plan.id, content: dietCards });
  } catch (error) {
    logger.error('Error generating plan:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get client plans
router.get('/client/:clientId', async (req, res) => {
  try {
    const { clientId } = req.params;

    const plans = await sheetsService.getPlansByClient(clientId);
    res.json(plans);
  } catch (error) {
    logger.error('Error fetching plans:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Get plan draft
router.get('/:planId', async (req, res) => {
  try {
    const { planId } = req.params;

    const allPlans = await sheetsService.getAllClients(); // This would need a getPlan method
    // Simplified: just return success for now
    res.json({ success: true });
  } catch (error) {
    logger.error('Error fetching plan:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// Publish plan to WhatsApp
router.post('/publish', async (req, res) => {
  try {
    const { planId, clientId } = req.body;

    if (!planId || !clientId) {
      return res.status(400).json({ error: 'Plan ID and Client ID required' });
    }

    const client = await sheetsService.getClient(clientId);
    if (!client) {
      return res.status(404).json({ error: 'Client not found' });
    }

    const plans = await sheetsService.getPlansByClient(clientId);
    const plan = plans.find((p) => p.id === planId);

    if (!plan) {
      return res.status(404).json({ error: 'Plan not found' });
    }

    // Generate formatted cards for WhatsApp
    const cards = plan.content.map((dayPlan) => {
      let card = `📅 *${dayPlan.day}*\n\n`;
      card += `🌅 *Breakfast*\n${dayPlan.meals.breakfast}\n\n`;

      if (dayPlan.meals.midMorningSnack) {
        card += `☕ *Mid-Morning Snack*\n${dayPlan.meals.midMorningSnack}\n\n`;
      }

      card += `🍽️ *Lunch*\n${dayPlan.meals.lunch}\n\n`;

      if (dayPlan.meals.eveningSnack) {
        card += `🥤 *Evening Snack*\n${dayPlan.meals.eveningSnack}\n\n`;
      }

      card += `🌙 *Dinner*\n${dayPlan.meals.dinner}\n\n`;

      if (dayPlan.notes) {
        card += `📝 *Notes*\n${dayPlan.notes}\n`;
      }

      return card;
    });

    // Send intro message
    await scheduleDelayedReply(
      clientId,
      `🎉 Your personalized ${plan.content.length}-day meal plan is ready! 🎉\n\nI've designed this specially for you to help achieve your goal. Let's make it happen! 💪`
    );

    // Send each day's card with delays
    for (let i = 0; i < cards.length; i++) {
      setTimeout(() => {
        scheduleDelayedReply(clientId, cards[i]);
      }, i * 30000); // 30 seconds between each card
    }

    // Generate PDF
    const pdfBuffer = await generatePlanPDF(client.name, plan.content);
    const pdfFileName = `diet_plan_${Date.now()}.pdf`;
    const { webViewLink } = await driveService.uploadFile(
      clientId,
      'plans',
      pdfFileName,
      pdfBuffer,
      'application/pdf'
    );

    // Update plan status
    await sheetsService.updatePlanStatus(planId, 'published');

    logger.info(`Published plan ${planId} for ${clientId}`);

    res.json({ success: true, pdfUrl: webViewLink });
  } catch (error) {
    logger.error('Error publishing plan:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

async function generatePlanPDF(clientName: string, content: any[]): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument();
    const chunks: Buffer[] = [];

    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    // Header
    doc.fontSize(24).text('Personalized Diet Plan', { align: 'center' });
    doc.moveDown();
    doc.fontSize(14).text(`For: ${clientName}`, { align: 'center' });
    doc.moveDown(2);

    // Each day
    content.forEach((dayPlan, index) => {
      if (index > 0) doc.addPage();

      doc.fontSize(18).text(dayPlan.day, { underline: true });
      doc.moveDown();

      doc.fontSize(14).text('Breakfast', { underline: true });
      doc.fontSize(11).text(dayPlan.meals.breakfast);
      doc.moveDown();

      if (dayPlan.meals.midMorningSnack) {
        doc.fontSize(14).text('Mid-Morning Snack', { underline: true });
        doc.fontSize(11).text(dayPlan.meals.midMorningSnack);
        doc.moveDown();
      }

      doc.fontSize(14).text('Lunch', { underline: true });
      doc.fontSize(11).text(dayPlan.meals.lunch);
      doc.moveDown();

      if (dayPlan.meals.eveningSnack) {
        doc.fontSize(14).text('Evening Snack', { underline: true });
        doc.fontSize(11).text(dayPlan.meals.eveningSnack);
        doc.moveDown();
      }

      doc.fontSize(14).text('Dinner', { underline: true });
      doc.fontSize(11).text(dayPlan.meals.dinner);
      doc.moveDown();

      if (dayPlan.notes) {
        doc.fontSize(14).text('Notes', { underline: true });
        doc.fontSize(11).text(dayPlan.notes);
      }
    });

    doc.end();
  });
}

export default router;
