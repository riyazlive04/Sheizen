import intentService from '../services/intent.service';

describe('Intent Service', () => {
  test('should detect weight update', async () => {
    const result = await intentService.classifyMessage('My weight today is 75.5 kg');

    expect(result.intent).toBe('weight_update');
    expect(result.confidence).toBeGreaterThan(0.9);
    expect(result.entities).toHaveProperty('weight');
    expect(result.entities?.weight).toBe(75.5);
    expect(result.entities?.unit).toBe('kg');
  });

  test('should detect weight in lbs', async () => {
    const result = await intentService.classifyMessage('I weigh 165 lbs');

    expect(result.intent).toBe('weight_update');
    expect(result.entities?.weight).toBe(165);
    expect(result.entities?.unit).toBe('lbs');
  });

  test('should detect greeting', async () => {
    const result = await intentService.classifyMessage('Good morning!');

    expect(result.intent).toBe('greeting');
    expect(result.confidence).toBeGreaterThan(0.8);
  });

  test('should detect question', async () => {
    const result = await intentService.classifyMessage(
      'How many calories should I eat?'
    );

    expect(result.intent).toBe('question');
  });

  test('should extract breakfast meal type', async () => {
    const mealType = await intentService.extractMealType(
      'Had eggs for breakfast',
      '2024-01-15T08:30:00Z'
    );

    expect(mealType).toBe('breakfast');
  });

  test('should extract lunch meal type by time', async () => {
    const mealType = await intentService.extractMealType(
      'Just ate',
      '2024-01-15T13:00:00Z'
    );

    expect(mealType).toBe('lunch');
  });

  test('should determine correction response for unhealthy food', () => {
    const responseType = intentService.determineResponseType(
      ['fried chicken', 'fries'],
      'weight loss',
      'lunch'
    );

    expect(responseType).toBe('correction');
  });

  test('should determine short response for snacks', () => {
    const responseType = intentService.determineResponseType(
      ['apple', 'almonds'],
      'weight loss',
      'snack'
    );

    expect(responseType).toBe('short');
  });
});
