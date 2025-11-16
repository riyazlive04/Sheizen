import { google, sheets_v4 } from 'googleapis';
import { JWT } from 'google-auth-library';
import config from '../../config';
import logger from '../../utils/logger';
import { Client, Assessment, DailyLog, Message, Plan, Template } from '../../types';

export class GoogleSheetsService {
  private sheets: sheets_v4.Sheets;
  private auth: JWT;
  private spreadsheetId: string;

  constructor() {
    this.auth = new JWT({
      keyFile: config.google.credentialsPath,
      scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    this.sheets = google.sheets({ version: 'v4', auth: this.auth });
    this.spreadsheetId = config.google.sheetId;
  }

  // ============ CLIENTS TAB ============
  async createClient(client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client> {
    const id = `CLI_${Date.now()}`;
    const now = new Date().toISOString();
    const newClient: Client = {
      ...client,
      id,
      createdAt: now,
      updatedAt: now,
    };

    const row = this.clientToRow(newClient);
    await this.sheets.spreadsheets.values.append({
      spreadsheetId: this.spreadsheetId,
      range: 'Clients!A:Z',
      valueInputOption: 'RAW',
      requestBody: {
        values: [row],
      },
    });

    logger.info(`Client created: ${id}`);
    return newClient;
  }

  async getClient(id: string): Promise<Client | null> {
    const response = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: 'Clients!A:Z',
    });

    const rows = response.data.values || [];
    if (rows.length === 0) return null;

    const headerRow = rows[0];
    const dataRows = rows.slice(1);

    for (const row of dataRows) {
      if (row[0] === id) {
        return this.rowToClient(row, headerRow);
      }
    }

    return null;
  }

  async getAllClients(): Promise<Client[]> {
    const response = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: 'Clients!A:Z',
    });

    const rows = response.data.values || [];
    if (rows.length === 0) return [];

    const headerRow = rows[0];
    const dataRows = rows.slice(1);

    return dataRows.map((row) => this.rowToClient(row, headerRow));
  }

  async updateClient(id: string, updates: Partial<Client>): Promise<void> {
    const response = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: 'Clients!A:Z',
    });

    const rows = response.data.values || [];
    if (rows.length === 0) throw new Error('No data found');

    const headerRow = rows[0];
    const dataRows = rows.slice(1);

    let rowIndex = -1;
    for (let i = 0; i < dataRows.length; i++) {
      if (dataRows[i][0] === id) {
        rowIndex = i + 2; // +2 because sheet is 1-indexed and we skip header
        break;
      }
    }

    if (rowIndex === -1) throw new Error('Client not found');

    const existingClient = this.rowToClient(dataRows[rowIndex - 2], headerRow);
    const updatedClient: Client = {
      ...existingClient,
      ...updates,
      updatedAt: new Date().toISOString(),
    };

    const updatedRow = this.clientToRow(updatedClient);
    await this.sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `Clients!A${rowIndex}:Z${rowIndex}`,
      valueInputOption: 'RAW',
      requestBody: {
        values: [updatedRow],
      },
    });

    logger.info(`Client updated: ${id}`);
  }

  private clientToRow(client: Client): any[] {
    return [
      client.id,
      client.name,
      client.phone,
      client.email || '',
      client.program || '',
      client.status,
      client.createdAt,
      client.updatedAt,
      client.goal || '',
      client.age?.toString() || '',
      client.gender || '',
      client.height?.toString() || '',
      client.currentWeight?.toString() || '',
      client.targetWeight?.toString() || '',
      client.medicalConditions || '',
      client.allergies || '',
      client.foodPreferences || '',
      client.programStartDate || '',
      client.programDay?.toString() || '',
    ];
  }

  private rowToClient(row: any[], headerRow: any[]): Client {
    return {
      id: row[0] || '',
      name: row[1] || '',
      phone: row[2] || '',
      email: row[3] || undefined,
      program: row[4] as any,
      status: (row[5] || 'lead') as any,
      createdAt: row[6] || '',
      updatedAt: row[7] || '',
      goal: row[8] || undefined,
      age: row[9] ? parseInt(row[9]) : undefined,
      gender: row[10] || undefined,
      height: row[11] ? parseFloat(row[11]) : undefined,
      currentWeight: row[12] ? parseFloat(row[12]) : undefined,
      targetWeight: row[13] ? parseFloat(row[13]) : undefined,
      medicalConditions: row[14] || undefined,
      allergies: row[15] || undefined,
      foodPreferences: row[16] || undefined,
      programStartDate: row[17] || undefined,
      programDay: row[18] ? parseInt(row[18]) : undefined,
    };
  }

  // ============ DAILY LOGS TAB ============
  async createDailyLog(log: Omit<DailyLog, 'id'>): Promise<DailyLog> {
    const id = `LOG_${Date.now()}`;
    const newLog: DailyLog = { ...log, id };

    const row = [
      id,
      log.clientId,
      log.date,
      log.weight?.toString() || '',
      JSON.stringify(log.meals),
      log.waterIntake?.toString() || '',
      log.exercise || '',
      log.sleep?.toString() || '',
      log.notes || '',
    ];

    await this.sheets.spreadsheets.values.append({
      spreadsheetId: this.spreadsheetId,
      range: 'DailyLogs!A:Z',
      valueInputOption: 'RAW',
      requestBody: {
        values: [row],
      },
    });

    logger.info(`Daily log created: ${id}`);
    return newLog;
  }

  async getDailyLogs(clientId: string, startDate?: string, endDate?: string): Promise<DailyLog[]> {
    const response = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: 'DailyLogs!A:Z',
    });

    const rows = response.data.values || [];
    if (rows.length <= 1) return [];

    const dataRows = rows.slice(1);
    const logs: DailyLog[] = [];

    for (const row of dataRows) {
      if (row[1] === clientId) {
        const log: DailyLog = {
          id: row[0],
          clientId: row[1],
          date: row[2],
          weight: row[3] ? parseFloat(row[3]) : undefined,
          meals: row[4] ? JSON.parse(row[4]) : [],
          waterIntake: row[5] ? parseFloat(row[5]) : undefined,
          exercise: row[6] || undefined,
          sleep: row[7] ? parseFloat(row[7]) : undefined,
          notes: row[8] || undefined,
        };

        if (startDate && log.date < startDate) continue;
        if (endDate && log.date > endDate) continue;

        logs.push(log);
      }
    }

    return logs;
  }

  // ============ MESSAGES TAB ============
  async createMessage(message: Omit<Message, 'id'>): Promise<Message> {
    const id = `MSG_${Date.now()}`;
    const newMessage: Message = { ...message, id };

    const row = [
      id,
      message.clientId,
      message.direction,
      message.type,
      message.content,
      message.mediaUrl || '',
      JSON.stringify(message.metadata || {}),
      message.timestamp,
      message.twilioSid || '',
    ];

    await this.sheets.spreadsheets.values.append({
      spreadsheetId: this.spreadsheetId,
      range: 'Messages!A:Z',
      valueInputOption: 'RAW',
      requestBody: {
        values: [row],
      },
    });

    return newMessage;
  }

  async getMessages(clientId: string, limit?: number): Promise<Message[]> {
    const response = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: 'Messages!A:Z',
    });

    const rows = response.data.values || [];
    if (rows.length <= 1) return [];

    const dataRows = rows.slice(1);
    const messages: Message[] = [];

    for (const row of dataRows) {
      if (row[1] === clientId) {
        messages.push({
          id: row[0],
          clientId: row[1],
          direction: row[2] as any,
          type: row[3] as any,
          content: row[4],
          mediaUrl: row[5] || undefined,
          metadata: row[6] ? JSON.parse(row[6]) : undefined,
          timestamp: row[7],
          twilioSid: row[8] || undefined,
        });
      }
    }

    messages.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    return limit ? messages.slice(0, limit) : messages;
  }

  // ============ PLANS TAB ============
  async createPlan(plan: Omit<Plan, 'id' | 'createdAt'>): Promise<Plan> {
    const id = `PLAN_${Date.now()}`;
    const now = new Date().toISOString();
    const newPlan: Plan = { ...plan, id, createdAt: now };

    const row = [
      id,
      plan.clientId,
      plan.type,
      plan.status,
      JSON.stringify(plan.content),
      now,
      plan.publishedAt || '',
    ];

    await this.sheets.spreadsheets.values.append({
      spreadsheetId: this.spreadsheetId,
      range: 'Plans!A:Z',
      valueInputOption: 'RAW',
      requestBody: {
        values: [row],
      },
    });

    logger.info(`Plan created: ${id}`);
    return newPlan;
  }

  async getPlansByClient(clientId: string): Promise<Plan[]> {
    const response = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: 'Plans!A:Z',
    });

    const rows = response.data.values || [];
    if (rows.length <= 1) return [];

    const dataRows = rows.slice(1);
    const plans: Plan[] = [];

    for (const row of dataRows) {
      if (row[1] === clientId) {
        plans.push({
          id: row[0],
          clientId: row[1],
          type: row[2] as any,
          status: row[3] as any,
          content: JSON.parse(row[4]),
          createdAt: row[5],
          publishedAt: row[6] || undefined,
        });
      }
    }

    return plans;
  }

  async updatePlanStatus(planId: string, status: 'draft' | 'published'): Promise<void> {
    const response = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: 'Plans!A:Z',
    });

    const rows = response.data.values || [];
    if (rows.length === 0) throw new Error('No data found');

    const dataRows = rows.slice(1);
    let rowIndex = -1;

    for (let i = 0; i < dataRows.length; i++) {
      if (dataRows[i][0] === planId) {
        rowIndex = i + 2;
        break;
      }
    }

    if (rowIndex === -1) throw new Error('Plan not found');

    const publishedAt = status === 'published' ? new Date().toISOString() : '';
    await this.sheets.spreadsheets.values.update({
      spreadsheetId: this.spreadsheetId,
      range: `Plans!D${rowIndex}:G${rowIndex}`,
      valueInputOption: 'RAW',
      requestBody: {
        values: [[status, '', '', publishedAt]],
      },
    });
  }

  // ============ TEMPLATES TAB ============
  async getTemplate(name: string): Promise<Template | null> {
    const response = await this.sheets.spreadsheets.values.get({
      spreadsheetId: this.spreadsheetId,
      range: 'Templates!A:Z',
    });

    const rows = response.data.values || [];
    if (rows.length <= 1) return null;

    const dataRows = rows.slice(1);

    for (const row of dataRows) {
      if (row[1] === name) {
        return {
          id: row[0],
          name: row[1],
          type: row[2] as any,
          content: row[3],
          variables: row[4] ? JSON.parse(row[4]) : undefined,
        };
      }
    }

    return null;
  }

  // ============ INITIALIZATION ============
  async initializeSheets(): Promise<void> {
    try {
      const spreadsheet = await this.sheets.spreadsheets.get({
        spreadsheetId: this.spreadsheetId,
      });

      const sheetTitles = spreadsheet.data.sheets?.map((s) => s.properties?.title) || [];

      const requiredSheets = [
        { title: 'Clients', headers: ['ID', 'Name', 'Phone', 'Email', 'Program', 'Status', 'CreatedAt', 'UpdatedAt', 'Goal', 'Age', 'Gender', 'Height', 'CurrentWeight', 'TargetWeight', 'MedicalConditions', 'Allergies', 'FoodPreferences', 'ProgramStartDate', 'ProgramDay'] },
        { title: 'Assessments', headers: ['ID', 'ClientID', 'Type', 'Responses', 'CreatedAt'] },
        { title: 'DailyLogs', headers: ['ID', 'ClientID', 'Date', 'Weight', 'Meals', 'WaterIntake', 'Exercise', 'Sleep', 'Notes'] },
        { title: 'Plans', headers: ['ID', 'ClientID', 'Type', 'Status', 'Content', 'CreatedAt', 'PublishedAt'] },
        { title: 'Messages', headers: ['ID', 'ClientID', 'Direction', 'Type', 'Content', 'MediaURL', 'Metadata', 'Timestamp', 'TwilioSID'] },
        { title: 'Templates', headers: ['ID', 'Name', 'Type', 'Content', 'Variables'] },
      ];

      for (const sheet of requiredSheets) {
        if (!sheetTitles.includes(sheet.title)) {
          await this.sheets.spreadsheets.batchUpdate({
            spreadsheetId: this.spreadsheetId,
            requestBody: {
              requests: [
                {
                  addSheet: {
                    properties: {
                      title: sheet.title,
                    },
                  },
                },
              ],
            },
          });

          await this.sheets.spreadsheets.values.update({
            spreadsheetId: this.spreadsheetId,
            range: `${sheet.title}!A1`,
            valueInputOption: 'RAW',
            requestBody: {
              values: [sheet.headers],
            },
          });

          logger.info(`Created sheet: ${sheet.title}`);
        }
      }
    } catch (error) {
      logger.error('Error initializing sheets:', error);
      throw error;
    }
  }
}

export default new GoogleSheetsService();
