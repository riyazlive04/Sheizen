import { Router } from 'express';
import multer from 'multer';
import axios from 'axios';
import twilioService from '../services/twilio.service';
import sheetsService from '../services/google/sheets.service';
import driveService from '../services/google/drive.service';
import visionService from '../services/google/vision.service';
import intentService from '../services/intent.service';
import claudeService from '../services/ai/claude.service';
import { scheduleDelayedReply, scheduleRecurringDailyMessages } from '../queues';
import logger from '../utils/logger';

const router = Router();
const upload = multer({ storage: multer.memoryStorage() });

// Twilio webhook handler
router.post('/twilio', async (req, res) => {
  try {
    // Validate Twilio signature
    const signature = req.headers['x-twilio-signature'] as string;
    const url = `${req.protocol}://${req.get('host')}${req.originalUrl}`;

    if (!twilioService.validateWebhook(signature, url, req.body)) {
      logger.warn('Invalid Twilio signature');
      return res.status(403).send('Forbidden');
    }

    const {
      From: from,
      Body: body,
      MediaUrl0: mediaUrl,
      MediaContentType0: mediaType,
      MessageSid: messageSid,
    } = req.body;

    // Extract phone number
    const phone = from.replace('whatsapp:', '');

    // Find or create client
    const clients = await sheetsService.getAllClients();
    let client = clients.find((c) => c.phone === phone);

    if (!client) {
      logger.info(`New client from Twilio: ${phone}`);
      client = await sheetsService.createClient({
        name: 'Unknown',
        phone,
        status: 'lead',
      });
    }

    const clientId = client.id;

    // Determine message type
    let messageType: 'text' | 'image' | 'audio' | 'video' = 'text';
    if (mediaUrl) {
      if (mediaType?.startsWith('image')) messageType = 'image';
      else if (mediaType?.startsWith('audio')) messageType = 'audio';
      else if (mediaType?.startsWith('video')) messageType = 'video';
    }

    // Log inbound message
    await sheetsService.createMessage({
      clientId,
      direction: 'inbound',
      type: messageType,
      content: body || '',
      mediaUrl,
      timestamp: new Date().toISOString(),
      twilioSid: messageSid,
    });

    // Process based on message type
    if (messageType === 'image' && mediaUrl) {
      await handleImageMessage(clientId, client, body, mediaUrl);
    } else if (messageType === 'text' && body) {
      await handleTextMessage(clientId, client, body);
    }

    res.status(200).send('OK');
  } catch (error) {
    logger.error('Error processing Twilio webhook:', error);
    res.status(500).send('Internal Server Error');
  }
});

async function handleImageMessage(
  clientId: string,
  client: any,
  caption: string,
  imageUrl: string
) {
  try {
    // Download image
    const response = await axios.get(imageUrl, { responseType: 'arraybuffer' });
    const imageBuffer = Buffer.from(response.data);

    // Upload to Drive
    const fileName = `meal_${Date.now()}.jpg`;
    await driveService.uploadFile(clientId, 'media', fileName, imageBuffer, 'image/jpeg');

    // Detect food with Vision API
    const { foodItems, labels } = await visionService.detectFood(imageBuffer);

    if (foodItems.length === 0) {
      await scheduleDelayedReply(
        clientId,
        "Hmm, I'm not sure if that's food! 🤔 Could you tell me what you're eating?"
      );
      return;
    }

    // Extract meal type
    const mealType = await intentService.extractMealType(caption, new Date().toISOString());

    // Determine response type
    const responseType = intentService.determineResponseType(
      foodItems,
      client.goal || 'general health',
      mealType
    );

    // Generate AI response
    const aiResponse = await claudeService.generateMealResponse(
      foodItems,
      `${mealType} - ${caption}`,
      responseType,
      client.goal
    );

    // Log meal to daily logs
    const today = new Date().toISOString().split('T')[0];
    const existingLogs = await sheetsService.getDailyLogs(clientId, today, today);

    if (existingLogs.length > 0) {
      // Update existing log (Note: would need to implement updateDailyLog method)
      logger.info('Would update existing daily log');
    } else {
      await sheetsService.createDailyLog({
        clientId,
        date: today,
        meals: [
          {
            id: `MEAL_${Date.now()}`,
            timestamp: new Date().toISOString(),
            type: mealType as any,
            description: caption,
            imageUrl,
            visionTags: foodItems,
            aiResponse,
            aiResponseType: responseType,
          },
        ],
      });
    }

    // Schedule delayed reply
    await scheduleDelayedReply(clientId, aiResponse);

    logger.info(`Processed meal image for ${clientId}: ${foodItems.join(', ')}`);
  } catch (error) {
    logger.error('Error handling image message:', error);
    await scheduleDelayedReply(
      clientId,
      "I'm having trouble analyzing that image right now. Can you describe what you ate? 😊"
    );
  }
}

async function handleTextMessage(clientId: string, client: any, messageText: string) {
  try {
    // Classify intent
    const { intent, entities } = await intentService.classifyMessage(messageText);

    logger.info(`Intent for ${clientId}: ${intent}`);

    switch (intent) {
      case 'weight_update':
        await handleWeightUpdate(clientId, client, entities);
        break;

      case 'greeting':
        await handleGreeting(clientId, client);
        break;

      case 'question':
        await handleQuestion(clientId, client, messageText);
        break;

      case 'feedback':
        await handleFeedback(clientId, client, messageText);
        break;

      default:
        await handleGenericMessage(clientId, client, messageText);
        break;
    }
  } catch (error) {
    logger.error('Error handling text message:', error);
    await scheduleDelayedReply(clientId, "I'm here! Let me get back to you in a moment. 😊");
  }
}

async function handleWeightUpdate(clientId: string, client: any, entities: any) {
  const { weight, unit } = entities;

  // Convert to kg if needed
  const weightKg = unit === 'lbs' ? weight * 0.453592 : weight;

  // Update client weight
  await sheetsService.updateClient(clientId, { currentWeight: weightKg });

  // Log to daily logs
  const today = new Date().toISOString().split('T')[0];
  const existingLogs = await sheetsService.getDailyLogs(clientId, today, today);

  if (existingLogs.length > 0) {
    logger.info('Would update existing daily log with weight');
  } else {
    await sheetsService.createDailyLog({
      clientId,
      date: today,
      weight: weightKg,
      meals: [],
    });
  }

  // Generate response based on progress
  const previousWeight = client.currentWeight;
  let response = `Got it! Your weight today is ${weightKg.toFixed(1)}kg 📊\n\n`;

  if (previousWeight) {
    const change = weightKg - previousWeight;
    if (change < -0.5) {
      response += `Amazing! You lost ${Math.abs(change).toFixed(1)}kg! 🎉 Keep it up!`;
    } else if (change > 0.5) {
      response += `Your weight is up by ${change.toFixed(1)}kg. Let's review your meals and stay focused! 💪`;
    } else {
      response += `Your weight is stable. Consistency is key! Keep going! 🌟`;
    }
  } else {
    response += "Thanks for sharing! I'll track your progress from here. 🚀";
  }

  await scheduleDelayedReply(clientId, response);
}

async function handleGreeting(clientId: string, client: any) {
  const greetings = [
    `Hi ${client.name}! 👋 How are you doing today?`,
    `Hey there! 😊 Ready to crush your goals today?`,
    `Hello! 🌟 Great to hear from you! How can I help?`,
  ];

  const response = greetings[Math.floor(Math.random() * greetings.length)];
  await scheduleDelayedReply(clientId, response);
}

async function handleQuestion(clientId: string, client: any, question: string) {
  const systemPrompt = `You are Aysha, a friendly nutrition coach. Answer the client's question in a warm, helpful way. Keep it concise but informative. Use Option-B style (emoji-rich, friendly).`;

  const context = `Client: ${client.name}
Goal: ${client.goal || 'general health'}
Current weight: ${client.currentWeight || 'unknown'}
Question: ${question}`;

  const response = await claudeService.generateResponse(context, systemPrompt, 512);
  await scheduleDelayedReply(clientId, response);
}

async function handleFeedback(clientId: string, client: any, feedback: string) {
  const response = `Thank you so much for sharing that! 🙏 Your feedback helps me support you better. I'm here for you every step of the way! 💕`;
  await scheduleDelayedReply(clientId, response);

  logger.info(`Feedback from ${clientId}: ${feedback}`);
}

async function handleGenericMessage(clientId: string, client: any, message: string) {
  const response = `I got your message! 😊 I'm here to help with your nutrition journey. Feel free to share your meals, weight updates, or any questions!`;
  await scheduleDelayedReply(clientId, response);
}

// Interest form webhook
router.post('/interest-form', async (req, res) => {
  try {
    const { name, phone, email, goal } = req.body;

    if (!name || !phone) {
      return res.status(400).json({ error: 'Name and phone required' });
    }

    // Create client
    const client = await sheetsService.createClient({
      name,
      phone,
      email,
      goal,
      status: 'lead',
    });

    // Schedule welcome message (2-minute delay)
    const welcomeMessage = `Hi ${name}! 👋 Welcome to Shiezen AI Nutrition! 🌟

I'm Aysha, your personal nutrition coach. I'm so excited to help you achieve your goal: ${goal || 'better health'}!

I'll be guiding you through your journey with personalized meal plans, daily tips, and constant support. 💪

Looking forward to working with you! 🎉`;

    await scheduleDelayedReply(client.id, welcomeMessage);

    logger.info(`New lead created: ${client.id}`);

    res.json({ success: true, clientId: client.id });
  } catch (error) {
    logger.error('Error processing interest form:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
