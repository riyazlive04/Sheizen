import vision from '@google-cloud/vision';
import config from '../../config';
import logger from '../../utils/logger';

export class GoogleVisionService {
  private client: vision.ImageAnnotatorClient;

  constructor() {
    this.client = new vision.ImageAnnotatorClient({
      keyFilename: config.google.credentialsPath,
    });
  }

  async detectFood(imageBuffer: Buffer): Promise<{
    labels: string[];
    foodItems: string[];
    confidence: number;
  }> {
    try {
      const [result] = await this.client.labelDetection(imageBuffer);
      const labels = result.labelAnnotations || [];

      const foodKeywords = [
        'food',
        'dish',
        'meal',
        'cuisine',
        'ingredient',
        'recipe',
        'breakfast',
        'lunch',
        'dinner',
        'snack',
        'dessert',
        'vegetable',
        'fruit',
        'meat',
        'fish',
        'bread',
        'rice',
        'pasta',
        'salad',
        'soup',
        'drink',
        'beverage',
      ];

      const detectedLabels = labels.map((label) => label.description || '').filter(Boolean);

      const foodItems = detectedLabels.filter((label) =>
        foodKeywords.some((keyword) => label.toLowerCase().includes(keyword))
      );

      const isFoodImage = foodItems.length > 0;
      const avgConfidence =
        labels.length > 0
          ? labels.reduce((sum, label) => sum + (label.score || 0), 0) / labels.length
          : 0;

      logger.info(
        `Vision API detected ${foodItems.length} food items with ${avgConfidence.toFixed(
          2
        )} confidence`
      );

      return {
        labels: detectedLabels,
        foodItems,
        confidence: avgConfidence,
      };
    } catch (error) {
      logger.error('Error detecting food:', error);
      throw error;
    }
  }

  async detectFoodFromUrl(imageUrl: string): Promise<{
    labels: string[];
    foodItems: string[];
    confidence: number;
  }> {
    try {
      const [result] = await this.client.labelDetection(imageUrl);
      const labels = result.labelAnnotations || [];

      const foodKeywords = [
        'food',
        'dish',
        'meal',
        'cuisine',
        'ingredient',
        'recipe',
        'breakfast',
        'lunch',
        'dinner',
        'snack',
        'dessert',
        'vegetable',
        'fruit',
        'meat',
        'fish',
        'bread',
        'rice',
        'pasta',
        'salad',
        'soup',
        'drink',
        'beverage',
      ];

      const detectedLabels = labels.map((label) => label.description || '').filter(Boolean);

      const foodItems = detectedLabels.filter((label) =>
        foodKeywords.some((keyword) => label.toLowerCase().includes(keyword))
      );

      const avgConfidence =
        labels.length > 0
          ? labels.reduce((sum, label) => sum + (label.score || 0), 0) / labels.length
          : 0;

      return {
        labels: detectedLabels,
        foodItems,
        confidence: avgConfidence,
      };
    } catch (error) {
      logger.error('Error detecting food from URL:', error);
      throw error;
    }
  }

  async analyzeImageText(imageBuffer: Buffer): Promise<string> {
    try {
      const [result] = await this.client.textDetection(imageBuffer);
      const detections = result.textAnnotations || [];

      if (detections.length > 0) {
        return detections[0].description || '';
      }

      return '';
    } catch (error) {
      logger.error('Error analyzing image text:', error);
      throw error;
    }
  }
}

export default new GoogleVisionService();
