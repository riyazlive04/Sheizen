import Anthropic from '@anthropic-ai/sdk';
import config from '../../config';
import logger from '../../utils/logger';

export class ClaudeService {
  private client: Anthropic;

  constructor() {
    this.client = new Anthropic({
      apiKey: config.claude.apiKey,
    });
  }

  async generateResponse(
    prompt: string,
    systemPrompt?: string,
    maxTokens = 1024
  ): Promise<string> {
    try {
      const message = await this.client.messages.create({
        model: 'claude-3-5-sonnet-20241022',
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: [
          {
            role: 'user',
            content: prompt,
          },
        ],
      });

      const textContent = message.content.find((block) => block.type === 'text');
      if (!textContent || textContent.type !== 'text') {
        throw new Error('No text content in response');
      }

      logger.info(`Generated Claude response (${textContent.text.length} chars)`);
      return textContent.text;
    } catch (error) {
      logger.error('Error generating Claude response:', error);
      throw error;
    }
  }

  async classifyIntent(messageText: string): Promise<{
    intent: string;
    confidence: number;
    entities?: Record<string, any>;
  }> {
    const systemPrompt = `You are an intent classifier for a nutrition assistant. Classify the user's message into one of these intents:
- weight_update: User is sharing their weight
- meal_photo: User is sharing what they ate (usually with photo)
- question: User is asking a question
- greeting: User is saying hi/hello/good morning
- feedback: User is sharing feedback or concerns
- other: Anything else

Respond with JSON only: {"intent": "...", "confidence": 0.0-1.0, "entities": {...}}

For weight_update, extract: {"weight": number, "unit": "kg"|"lbs"}
For meal_photo, extract: {"meal_type": "breakfast"|"lunch"|"dinner"|"snack"}`;

    const response = await this.generateResponse(messageText, systemPrompt, 256);

    try {
      const parsed = JSON.parse(response);
      return parsed;
    } catch {
      return {
        intent: 'other',
        confidence: 0.5,
      };
    }
  }

  async generateMealResponse(
    foodItems: string[],
    mealContext: string,
    responseType: 'short' | 'medium' | 'detailed' | 'correction',
    clientGoal?: string
  ): Promise<string> {
    const systemPrompts = {
      short: `You are Aysha, a friendly nutrition coach. Respond warmly and briefly (1-2 sentences) to the client's meal. Use emojis. Keep it positive and encouraging.`,
      medium: `You are Aysha, a friendly nutrition coach. Respond with 3-4 sentences about the meal. Comment on what's good, suggest minor improvements if needed. Use emojis and be encouraging.`,
      detailed: `You are Aysha, a friendly nutrition coach. Provide a detailed response (5-6 sentences) about this meal. Discuss nutritional value, portions, and how it aligns with their goal: ${clientGoal}. Be educational but friendly. Use emojis.`,
      correction: `You are Aysha, a friendly nutrition coach. This meal needs correction. Gently explain what's not ideal and suggest better alternatives. Be kind but clear. Use emojis.`,
    };

    const prompt = `Food items detected: ${foodItems.join(', ')}
Context: ${mealContext}
Client goal: ${clientGoal || 'general health'}

Generate an appropriate response.`;

    return this.generateResponse(prompt, systemPrompts[responseType], 512);
  }

  async generateWeeklySummary(weekData: {
    clientName: string;
    weekNumber: number;
    avgWeight: number;
    weightChange: number;
    mealsLogged: number;
    complianceRate: number;
    highlights: string[];
    concerns: string[];
  }): Promise<string> {
    const systemPrompt = `You are Aysha, a friendly nutrition coach. Create a warm, encouraging weekly summary for your client. Use Option-B style (emoji-rich, friendly, personal). Format as a message, not a report.`;

    const prompt = `Create a weekly summary for ${weekData.clientName}:
- Week ${weekData.weekNumber} of their journey
- Average weight: ${weekData.avgWeight}kg (${weightData.weightChange > 0 ? '+' : ''}${weekData.weightChange}kg)
- Logged ${weekData.mealsLogged} meals
- Compliance: ${weekData.complianceRate}%
- Highlights: ${weekData.highlights.join(', ')}
- Areas to improve: ${weekData.concerns.join(', ')}

Make it personal, encouraging, and actionable.`;

    return this.generateResponse(prompt, systemPrompt, 1024);
  }

  async generateDietPlan(clientData: {
    name: string;
    goal: string;
    currentWeight: number;
    targetWeight: number;
    allergies?: string;
    foodPreferences?: string;
    medicalConditions?: string;
  }): Promise<Array<{
    day: string;
    meals: {
      breakfast: string;
      midMorningSnack?: string;
      lunch: string;
      eveningSnack?: string;
      dinner: string;
    };
    notes?: string;
  }>> {
    const systemPrompt = `You are Aysha, a professional nutritionist. Create a 7-day diet plan in Option-B style (emoji-rich, friendly, clear). Each meal should be detailed with portions.`;

    const prompt = `Create a 7-day diet plan for:
Name: ${clientData.name}
Goal: ${clientData.goal}
Current: ${clientData.currentWeight}kg → Target: ${clientData.targetWeight}kg
Allergies: ${clientData.allergies || 'None'}
Preferences: ${clientData.foodPreferences || 'No specific preferences'}
Medical: ${clientData.medicalConditions || 'None'}

Return as JSON array with this structure:
[{
  "day": "Monday",
  "meals": {
    "breakfast": "...",
    "midMorningSnack": "...",
    "lunch": "...",
    "eveningSnack": "...",
    "dinner": "..."
  },
  "notes": "..."
}, ...]`;

    const response = await this.generateResponse(prompt, systemPrompt, 4096);

    try {
      const parsed = JSON.parse(response);
      return parsed;
    } catch (error) {
      logger.error('Error parsing diet plan JSON:', error);
      throw new Error('Failed to parse diet plan');
    }
  }

  async generateActionPlan(clientData: {
    name: string;
    goal: string;
    assessments: Record<string, any>;
  }): Promise<string[]> {
    const systemPrompt = `You are Aysha, a wellness coach. Create an action plan with 5-7 specific, actionable items. Use Option-B style (emoji bullets, friendly tone).`;

    const prompt = `Create an action plan for ${clientData.name}:
Goal: ${clientData.goal}
Assessment data: ${JSON.stringify(clientData.assessments)}

Return as JSON array of strings: ["✅ Action 1", "✅ Action 2", ...]`;

    const response = await this.generateResponse(prompt, systemPrompt, 1024);

    try {
      return JSON.parse(response);
    } catch {
      return response.split('\n').filter((line) => line.trim().length > 0);
    }
  }
}

export default new ClaudeService();
