import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, User, Activity, Target, FileText } from 'lucide-react';
import api from '../services/api';

export default function ClientDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [client, setClient] = useState<any>(null);
  const [logs, setLogs] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProgram, setSelectedProgram] = useState<'one-time' | '100-day' | ''>('');

  useEffect(() => {
    loadClientData();
  }, [id]);

  const loadClientData = async () => {
    if (!id) return;

    try {
      const [clientData, logsData] = await Promise.all([
        api.getClient(id),
        api.getLogs(id),
      ]);
      setClient(clientData);
      setLogs(logsData);
    } catch (error) {
      console.error('Error loading client:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSetProgram = async () => {
    if (!id || !selectedProgram) return;

    try {
      await api.setProgram(id, selectedProgram);
      alert(`Program set to ${selectedProgram}`);
      loadClientData();
    } catch (error) {
      console.error('Error setting program:', error);
      alert('Failed to set program');
    }
  };

  const handleGenerateReport = async () => {
    if (!id) return;

    try {
      await api.generateWeeklyReport(id);
      alert('Weekly report generated and sent!');
    } catch (error) {
      console.error('Error generating report:', error);
      alert('Failed to generate report');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-xl text-gray-600">Loading...</div>
      </div>
    );
  }

  if (!client) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-xl text-gray-600">Client not found</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Dashboard
          </button>
          <h1 className="text-2xl font-bold text-gray-900">{client.name}</h1>
          <p className="text-gray-600">{client.phone}</p>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Client Info */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow p-6 mb-6">
              <h2 className="text-xl font-bold mb-4 flex items-center">
                <User className="h-5 w-5 mr-2" />
                Client Information
              </h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Status</p>
                  <p className="font-medium">{client.status}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Program</p>
                  <p className="font-medium">{client.program || 'Not set'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Age</p>
                  <p className="font-medium">{client.age || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Gender</p>
                  <p className="font-medium">{client.gender || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Height</p>
                  <p className="font-medium">{client.height ? `${client.height}cm` : '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Current Weight</p>
                  <p className="font-medium">
                    {client.currentWeight ? `${client.currentWeight}kg` : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Target Weight</p>
                  <p className="font-medium">
                    {client.targetWeight ? `${client.targetWeight}kg` : '-'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Program Day</p>
                  <p className="font-medium">{client.programDay || '-'}</p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-sm text-gray-600">Goal</p>
                <p className="font-medium">{client.goal || '-'}</p>
              </div>

              {client.allergies && (
                <div className="mt-4">
                  <p className="text-sm text-gray-600">Allergies</p>
                  <p className="font-medium">{client.allergies}</p>
                </div>
              )}

              {client.medicalConditions && (
                <div className="mt-4">
                  <p className="text-sm text-gray-600">Medical Conditions</p>
                  <p className="font-medium">{client.medicalConditions}</p>
                </div>
              )}
            </div>

            {/* Recent Logs */}
            <div className="bg-white rounded-lg shadow p-6">
              <h2 className="text-xl font-bold mb-4 flex items-center">
                <Activity className="h-5 w-5 mr-2" />
                Recent Logs
              </h2>
              {logs.length === 0 ? (
                <p className="text-gray-500">No logs yet</p>
              ) : (
                <div className="space-y-4">
                  {logs.slice(0, 7).map((log) => (
                    <div key={log.id} className="border-b pb-4">
                      <p className="font-medium text-gray-900">{log.date}</p>
                      {log.weight && (
                        <p className="text-sm text-gray-600">Weight: {log.weight}kg</p>
                      )}
                      <p className="text-sm text-gray-600">
                        Meals logged: {log.meals.length}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Actions Sidebar */}
          <div className="space-y-6">
            {/* Set Program */}
            {!client.program && (
              <div className="bg-white rounded-lg shadow p-6">
                <h3 className="font-bold mb-4 flex items-center">
                  <Target className="h-5 w-5 mr-2" />
                  Set Program
                </h3>
                <select
                  value={selectedProgram}
                  onChange={(e) => setSelectedProgram(e.target.value as any)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg mb-4"
                >
                  <option value="">Select program...</option>
                  <option value="one-time">One-Time Consultation</option>
                  <option value="100-day">100-Day Program</option>
                </select>
                <button
                  onClick={handleSetProgram}
                  disabled={!selectedProgram}
                  className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg disabled:opacity-50"
                >
                  Set Program
                </button>
              </div>
            )}

            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow p-6">
              <h3 className="font-bold mb-4 flex items-center">
                <FileText className="h-5 w-5 mr-2" />
                Quick Actions
              </h3>
              <div className="space-y-2">
                <button
                  onClick={() => navigate(`/clients/${id}/messages`)}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-lg"
                >
                  View Messages
                </button>
                <button
                  onClick={() => navigate(`/clients/${id}/plan`)}
                  className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded-lg"
                >
                  Manage Plan
                </button>
                <button
                  onClick={handleGenerateReport}
                  className="w-full bg-green-600 hover:bg-green-700 text-white py-2 px-4 rounded-lg"
                >
                  Generate Weekly Report
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
