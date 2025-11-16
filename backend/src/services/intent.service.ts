import claudeService from './ai/claude.service';
import logger from '../utils/logger';
import { IntentClassification } from '../types';

export class IntentService {
  async classifyMessage(messageText: string): Promise<IntentClassification> {
    try {
      // Quick regex-based classification for common patterns
      const weightPattern = /(\d+\.?\d*)\s*(kg|kgs|kilos?|lbs?|pounds?)/i;
      const greetingPattern = /^(hi|hello|hey|good morning|good evening|good night)/i;

      // Check for weight update
      const weightMatch = messageText.match(weightPattern);
      if (weightMatch) {
        const weight = parseFloat(weightMatch[1]);
        const unit = weightMatch[2].toLowerCase();
        return {
          intent: 'weight_update',
          confidence: 0.95,
          entities: {
            weight,
            unit: unit.startsWith('kg') || unit.startsWith('kilo') ? 'kg' : 'lbs',
          },
        };
      }

      // Check for greeting
      if (greetingPattern.test(messageText)) {
        return {
          intent: 'greeting',
          confidence: 0.9,
        };
      }

      // Check for questions
      if (messageText.includes('?')) {
        return {
          intent: 'question',
          confidence: 0.85,
        };
      }

      // Fall back to Claude for complex classification
      const result = await claudeService.classifyIntent(messageText);
      logger.info(`Intent classified: ${result.intent} (${result.confidence})`);
      return result;
    } catch (error) {
      logger.error('Error classifying intent:', error);
      return {
        intent: 'other',
        confidence: 0.5,
      };
    }
  }

  async extractMealType(messageText: string, timestamp: string): Promise<string> {
    const hour = new Date(timestamp).getHours();

    // Time-based meal detection
    if (hour >= 5 && hour < 11) return 'breakfast';
    if (hour >= 11 && hour < 16) return 'lunch';
    if (hour >= 18 && hour < 23) return 'dinner';

    // Keyword-based detection
    const lower = messageText.toLowerCase();
    if (lower.includes('breakfast') || lower.includes('morning')) return 'breakfast';
    if (lower.includes('lunch')) return 'lunch';
    if (lower.includes('dinner') || lower.includes('evening')) return 'dinner';
    if (lower.includes('snack')) return 'snack';

    return 'snack';
  }

  determineResponseType(
    foodItems: string[],
    clientGoal: string,
    mealType: string
  ): 'short' | 'medium' | 'detailed' | 'correction' {
    // Check for unhealthy items
    const unhealthyKeywords = [
      'fried',
      'fast food',
      'junk',
      'pizza',
      'burger',
      'fries',
      'soda',
      'candy',
      'dessert',
      'cake',
      'ice cream',
    ];

    const hasUnhealthyItems = foodItems.some((item) =>
      unhealthyKeywords.some((keyword) => item.toLowerCase().includes(keyword))
    );

    if (hasUnhealthyItems && clientGoal.toLowerCase().includes('weight loss')) {
      return 'correction';
    }

    // Detailed response for main meals
    if (mealType === 'breakfast' || mealType === 'lunch' || mealType === 'dinner') {
      return Math.random() < 0.3 ? 'detailed' : 'medium';
    }

    // Short response for snacks
    return 'short';
  }
}

export default new IntentService();
