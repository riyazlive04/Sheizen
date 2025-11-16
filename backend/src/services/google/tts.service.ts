import textToSpeech from '@google-cloud/text-to-speech';
import config from '../../config';
import logger from '../../utils/logger';

export class GoogleTTSService {
  private client: textToSpeech.TextToSpeechClient;

  constructor() {
    this.client = new textToSpeech.TextToSpeechClient({
      keyFilename: config.google.credentialsPath,
    });
  }

  async synthesizeSpeech(text: string, languageCode = 'en-US'): Promise<Buffer> {
    try {
      const request = {
        input: { text },
        voice: {
          languageCode,
          name: 'en-US-Neural2-F', // Female voice
          ssmlGender: 'FEMALE' as const,
        },
        audioConfig: {
          audioEncoding: 'MP3' as const,
          speakingRate: 1.0,
          pitch: 0.0,
        },
      };

      const [response] = await this.client.synthesizeSpeech(request);

      if (!response.audioContent) {
        throw new Error('No audio content received from TTS');
      }

      logger.info(`Generated TTS audio for text (${text.length} chars)`);

      return Buffer.from(response.audioContent as Uint8Array);
    } catch (error) {
      logger.error('Error synthesizing speech:', error);
      throw error;
    }
  }

  async synthesizeWeeklySummary(summaryText: string): Promise<Buffer> {
    const formattedText = `
      Hi! Here's your weekly summary.

      ${summaryText}

      Keep up the great work! I'm proud of your progress.
    `;

    return this.synthesizeSpeech(formattedText);
  }

  async synthesizeMilestone(milestoneText: string): Promise<Buffer> {
    const formattedText = `
      Congratulations!

      ${milestoneText}

      You're doing amazing! Keep it up!
    `;

    return this.synthesizeSpeech(formattedText);
  }
}

export default new GoogleTTSService();
