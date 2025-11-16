import dotenv from 'dotenv';

dotenv.config();

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  logLevel: process.env.LOG_LEVEL || 'info',

  twilio: {
    accountSid: process.env.TWILIO_ACCOUNT_SID || '',
    authToken: process.env.TWILIO_AUTH_TOKEN || '',
    whatsappNumber: process.env.TWILIO_WHATSAPP_NUMBER || '',
  },

  google: {
    credentialsPath: process.env.GOOGLE_APPLICATION_CREDENTIALS || '',
    sheetId: process.env.GOOGLE_SHEET_ID || '',
    driveFolderId: process.env.GOOGLE_DRIVE_FOLDER_ID || '',
  },

  redis: {
    url: process.env.REDIS_URL || 'redis://localhost:6379',
  },

  claude: {
    apiKey: process.env.CLAUDE_API_KEY || '',
  },

  auth: {
    jwtSecret: process.env.JWT_SECRET || 'change-this-secret',
    adminPassword: process.env.ADMIN_PASSWORD || 'admin',
  },

  features: {
    enableVisionAPI: process.env.ENABLE_VISION_API === 'true',
    enableTTS: process.env.ENABLE_TTS === 'true',
    enableMockTwilio: process.env.ENABLE_MOCK_TWILIO === 'true',
  },

  delays: {
    minReplyDelay: parseInt(process.env.MIN_REPLY_DELAY || '120000', 10),
    maxReplyDelay: parseInt(process.env.MAX_REPLY_DELAY || '300000', 10),
  },
};

export default config;
