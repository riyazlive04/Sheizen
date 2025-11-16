import { MockTwilioService } from '../services/twilio.service';

describe('Twilio Service', () => {
  let twilioService: MockTwilioService;

  beforeEach(() => {
    twilioService = new MockTwilioService();
    twilioService.clearSentMessages();
  });

  test('should send text message', async () => {
    const sid = await twilioService.sendMessage('+1234567890', 'Hello!');
    expect(sid).toMatch(/^SM/);

    const messages = twilioService.getSentMessages();
    expect(messages).toHaveLength(1);
    expect(messages[0].to).toBe('+1234567890');
    expect(messages[0].body).toBe('Hello!');
  });

  test('should send media message', async () => {
    const sid = await twilioService.sendMediaMessage(
      '+1234567890',
      'Check this out',
      'https://example.com/image.jpg'
    );
    expect(sid).toMatch(/^MM/);

    const messages = twilioService.getSentMessages();
    expect(messages).toHaveLength(1);
    expect(messages[0].mediaUrl).toBe('https://example.com/image.jpg');
  });

  test('should validate webhook in mock mode', () => {
    const isValid = twilioService.validateWebhook('signature', 'url', {});
    expect(isValid).toBe(true);
  });
});
