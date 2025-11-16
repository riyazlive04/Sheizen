import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const axiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

class API {
  setAuthToken(token: string | null) {
    if (token) {
      axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axiosInstance.defaults.headers.common['Authorization'];
    }
  }

  // Auth
  async login(password: string) {
    const response = await axiosInstance.post('/api/auth/login', { password });
    return response.data;
  }

  // Clients
  async getClients() {
    const response = await axiosInstance.get('/api/clients');
    return response.data;
  }

  async getClient(id: string) {
    const response = await axiosInstance.get(`/api/clients/${id}`);
    return response.data;
  }

  async updateClient(id: string, data: any) {
    const response = await axiosInstance.patch(`/api/clients/${id}`, data);
    return response.data;
  }

  async setProgram(id: string, program: 'one-time' | '100-day') {
    const response = await axiosInstance.post(`/api/clients/${id}/set-program`, {
      program,
    });
    return response.data;
  }

  async getMessages(clientId: string, limit?: number) {
    const response = await axiosInstance.get(`/api/clients/${clientId}/messages`, {
      params: { limit },
    });
    return response.data;
  }

  async getLogs(clientId: string, startDate?: string, endDate?: string) {
    const response = await axiosInstance.get(`/api/clients/${clientId}/logs`, {
      params: { startDate, endDate },
    });
    return response.data;
  }

  async getFiles(clientId: string, subfolder?: string) {
    const response = await axiosInstance.get(`/api/clients/${clientId}/files`, {
      params: { subfolder },
    });
    return response.data;
  }

  // Plans
  async generatePlan(clientId: string) {
    const response = await axiosInstance.post('/api/plans/generate', { clientId });
    return response.data;
  }

  async getClientPlans(clientId: string) {
    const response = await axiosInstance.get(`/api/plans/client/${clientId}`);
    return response.data;
  }

  async publishPlan(planId: string, clientId: string) {
    const response = await axiosInstance.post('/api/plans/publish', {
      planId,
      clientId,
    });
    return response.data;
  }

  // Reports
  async generateWeeklyReport(clientId: string, weekNumber?: number) {
    const response = await axiosInstance.post('/api/reports/weekly', {
      clientId,
      weekNumber,
    });
    return response.data;
  }

  async getQueueStats() {
    const response = await axiosInstance.get('/api/reports/queue-stats');
    return response.data;
  }
}

export default new API();
