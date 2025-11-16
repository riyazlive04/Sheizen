export interface Client {
  id: string;
  name: string;
  phone: string;
  email?: string;
  program?: 'one-time' | '100-day';
  status: 'lead' | 'intro-call' | 'active' | 'completed' | 'churned';
  createdAt: string;
  updatedAt: string;
  goal?: string;
  age?: number;
  gender?: string;
  height?: number;
  currentWeight?: number;
  targetWeight?: number;
  medicalConditions?: string;
  allergies?: string;
  foodPreferences?: string;
  programStartDate?: string;
  programDay?: number;
}

export interface Assessment {
  id: string;
  clientId: string;
  type: 'health' | 'stress' | 'sleep';
  responses: Record<string, any>;
  createdAt: string;
}

export interface DailyLog {
  id: string;
  clientId: string;
  date: string;
  weight?: number;
  meals: MealLog[];
  waterIntake?: number;
  exercise?: string;
  sleep?: number;
  notes?: string;
}

export interface MealLog {
  id: string;
  timestamp: string;
  type: 'breakfast' | 'lunch' | 'dinner' | 'snack';
  description?: string;
  imageUrl?: string;
  visionTags?: string[];
  aiResponse?: string;
  aiResponseType?: 'short' | 'medium' | 'detailed' | 'correction';
}

export interface Plan {
  id: string;
  clientId: string;
  type: 'diet' | 'action';
  status: 'draft' | 'published';
  content: DietCard[];
  createdAt: string;
  publishedAt?: string;
}

export interface DietCard {
  day: string;
  meals: {
    breakfast: string;
    midMorningSnack?: string;
    lunch: string;
    eveningSnack?: string;
    dinner: string;
  };
  notes?: string;
}

export interface Message {
  id: string;
  clientId: string;
  direction: 'inbound' | 'outbound';
  type: 'text' | 'image' | 'audio' | 'video';
  content: string;
  mediaUrl?: string;
  metadata?: Record<string, any>;
  timestamp: string;
  twilioSid?: string;
}

export interface Template {
  id: string;
  name: string;
  type: 'morning' | 'night' | 'weight' | 'meal' | 'weekly' | 'milestone';
  content: string;
  variables?: string[];
}

export interface WeeklyReport {
  id: string;
  clientId: string;
  weekNumber: number;
  startDate: string;
  endDate: string;
  summary: {
    avgWeight: number;
    weightChange: number;
    mealsLogged: number;
    complianceRate: number;
    highlights: string[];
    concerns: string[];
  };
  pdfUrl?: string;
  audioUrl?: string;
  createdAt: string;
}

export interface JobData {
  type: string;
  clientId: string;
  payload: any;
}

export interface IntentClassification {
  intent:
    | 'weight_update'
    | 'meal_photo'
    | 'question'
    | 'greeting'
    | 'feedback'
    | 'other';
  confidence: number;
  entities?: Record<string, any>;
}
