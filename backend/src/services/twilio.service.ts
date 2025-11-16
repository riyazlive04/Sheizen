import twilio from 'twilio';
import config from '../config';
import logger from '../utils/logger';

export class TwilioService {
  private client: twilio.Twilio;
  private whatsappNumber: string;

  constructor() {
    this.client = twilio(config.twilio.accountSid, config.twilio.authToken);
    this.whatsappNumber = config.twilio.whatsappNumber;
  }

  async sendMessage(to: string, body: string): Promise<string> {
    try {
      const message = await this.client.messages.create({
        from: this.whatsappNumber,
        to: `whatsapp:${to}`,
        body,
      });

      logger.info(`Sent message to ${to}: ${message.sid}`);
      return message.sid;
    } catch (error) {
      logger.error(`Error sending message to ${to}:`, error);
      throw error;
    }
  }

  async sendMediaMessage(to: string, body: string, mediaUrl: string): Promise<string> {
    try {
      const message = await this.client.messages.create({
        from: this.whatsappNumber,
        to: `whatsapp:${to}`,
        body,
        mediaUrl: [mediaUrl],
      });

      logger.info(`Sent media message to ${to}: ${message.sid}`);
      return message.sid;
    } catch (error) {
      logger.error(`Error sending media message to ${to}:`, error);
      throw error;
    }
  }

  async sendVoiceNote(to: string, audioUrl: string, caption?: string): Promise<string> {
    try {
      const message = await this.client.messages.create({
        from: this.whatsappNumber,
        to: `whatsapp:${to}`,
        body: caption || '🎵 Voice message',
        mediaUrl: [audioUrl],
      });

      logger.info(`Sent voice note to ${to}: ${message.sid}`);
      return message.sid;
    } catch (error) {
      logger.error(`Error sending voice note to ${to}:`, error);
      throw error;
    }
  }

  validateWebhook(signature: string, url: string, params: any): boolean {
    try {
      return twilio.validateRequest(config.twilio.authToken, signature, url, params);
    } catch (error) {
      logger.error('Error validating webhook:', error);
      return false;
    }
  }
}

// Mock Twilio Service for testing
export class MockTwilioService extends TwilioService {
  private sentMessages: Array<{
    to: string;
    body: string;
    mediaUrl?: string;
    timestamp: string;
  }> = [];

  async sendMessage(to: string, body: string): Promise<string> {
    const mockSid = `SM${Date.now()}`;
    this.sentMessages.push({
      to,
      body,
      timestamp: new Date().toISOString(),
    });
    logger.info(`[MOCK] Sent message to ${to}`);
    return mockSid;
  }

  async sendMediaMessage(to: string, body: string, mediaUrl: string): Promise<string> {
    const mockSid = `MM${Date.now()}`;
    this.sentMessages.push({
      to,
      body,
      mediaUrl,
      timestamp: new Date().toISOString(),
    });
    logger.info(`[MOCK] Sent media message to ${to}`);
    return mockSid;
  }

  async sendVoiceNote(to: string, audioUrl: string, caption?: string): Promise<string> {
    const mockSid = `VM${Date.now()}`;
    this.sentMessages.push({
      to,
      body: caption || 'Voice note',
      mediaUrl: audioUrl,
      timestamp: new Date().toISOString(),
    });
    logger.info(`[MOCK] Sent voice note to ${to}`);
    return mockSid;
  }

  validateWebhook(): boolean {
    return true; // Always valid in mock mode
  }

  getSentMessages() {
    return this.sentMessages;
  }

  clearSentMessages() {
    this.sentMessages = [];
  }
}

const twilioService = config.features.enableMockTwilio
  ? new MockTwilioService()
  : new TwilioService();

export default twilioService;
