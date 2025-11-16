import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, FileText, Send, Plus } from 'lucide-react';
import api from '../services/api';

export default function PlanEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [client, setClient] = useState<any>(null);
  const [plans, setPlans] = useState<any[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    if (!id) return;

    try {
      const [clientData, plansData] = await Promise.all([
        api.getClient(id),
        api.getClientPlans(id),
      ]);
      setClient(clientData);
      setPlans(plansData);
      if (plansData.length > 0) {
        setSelectedPlan(plansData[0]);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleGeneratePlan = async () => {
    if (!id) return;

    setGenerating(true);
    try {
      const result = await api.generatePlan(id);
      alert('Plan generated successfully!');
      await loadData();
    } catch (error) {
      console.error('Error generating plan:', error);
      alert('Failed to generate plan');
    } finally {
      setGenerating(false);
    }
  };

  const handlePublishPlan = async () => {
    if (!id || !selectedPlan) return;

    if (!confirm('Publish this plan to WhatsApp?')) return;

    setPublishing(true);
    try {
      await api.publishPlan(selectedPlan.id, id);
      alert('Plan published successfully!');
      await loadData();
    } catch (error) {
      console.error('Error publishing plan:', error);
      alert('Failed to publish plan');
    } finally {
      setPublishing(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-xl text-gray-600">Loading...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <button
            onClick={() => navigate(`/clients/${id}`)}
            className="flex items-center text-gray-600 hover:text-gray-900 mb-4"
          >
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Client
          </button>
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                Diet Plan - {client?.name}
              </h1>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleGeneratePlan}
                disabled={generating}
                className="flex items-center px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg disabled:opacity-50"
              >
                <Plus className="h-4 w-4 mr-2" />
                {generating ? 'Generating...' : 'Generate New Plan'}
              </button>
              {selectedPlan && selectedPlan.status === 'draft' && (
                <button
                  onClick={handlePublishPlan}
                  disabled={publishing}
                  className="flex items-center px-4 py-2 bg-green-600 hover:bg-green-700 text-white rounded-lg disabled:opacity-50"
                >
                  <Send className="h-4 w-4 mr-2" />
                  {publishing ? 'Publishing...' : 'Publish to WhatsApp'}
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {plans.length === 0 ? (
          <div className="bg-white rounded-lg shadow p-12 text-center">
            <FileText className="h-16 w-16 mx-auto text-gray-400 mb-4" />
            <h2 className="text-xl font-bold text-gray-900 mb-2">No Plans Yet</h2>
            <p className="text-gray-600 mb-6">
              Generate a personalized diet plan for this client
            </p>
            <button
              onClick={handleGeneratePlan}
              disabled={generating}
              className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-lg font-medium disabled:opacity-50"
            >
              {generating ? 'Generating...' : 'Generate Plan'}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            {/* Plan Selector */}
            <div className="bg-white rounded-lg shadow p-4">
              <h3 className="font-bold mb-4">Plans</h3>
              <div className="space-y-2">
                {plans.map((plan) => (
                  <button
                    key={plan.id}
                    onClick={() => setSelectedPlan(plan)}
                    className={`w-full text-left px-3 py-2 rounded ${
                      selectedPlan?.id === plan.id
                        ? 'bg-purple-600 text-white'
                        : 'bg-gray-100 hover:bg-gray-200'
                    }`}
                  >
                    <p className="font-medium text-sm">
                      {plan.type === 'diet' ? 'Diet Plan' : 'Action Plan'}
                    </p>
                    <p className="text-xs">
                      {plan.status === 'draft' ? '📝 Draft' : '✅ Published'}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Plan Content */}
            <div className="lg:col-span-3 bg-white rounded-lg shadow">
              {selectedPlan ? (
                <div className="p-6">
                  <div className="mb-6">
                    <div className="flex justify-between items-start mb-4">
                      <div>
                        <h2 className="text-2xl font-bold">
                          {selectedPlan.type === 'diet' ? 'Diet Plan' : 'Action Plan'}
                        </h2>
                        <p className="text-gray-600">
                          Status:{' '}
                          <span
                            className={
                              selectedPlan.status === 'published'
                                ? 'text-green-600 font-medium'
                                : 'text-yellow-600 font-medium'
                            }
                          >
                            {selectedPlan.status}
                          </span>
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Plan Cards */}
                  <div className="space-y-6">
                    {selectedPlan.content.map((dayPlan: any, index: number) => (
                      <div key={index} className="border rounded-lg p-4 bg-gray-50">
                        <h3 className="text-lg font-bold mb-4">{dayPlan.day}</h3>

                        <div className="space-y-3">
                          <div>
                            <p className="font-medium text-sm text-gray-700">
                              🌅 Breakfast
                            </p>
                            <p className="text-sm">{dayPlan.meals.breakfast}</p>
                          </div>

                          {dayPlan.meals.midMorningSnack && (
                            <div>
                              <p className="font-medium text-sm text-gray-700">
                                ☕ Mid-Morning Snack
                              </p>
                              <p className="text-sm">{dayPlan.meals.midMorningSnack}</p>
                            </div>
                          )}

                          <div>
                            <p className="font-medium text-sm text-gray-700">🍽️ Lunch</p>
                            <p className="text-sm">{dayPlan.meals.lunch}</p>
                          </div>

                          {dayPlan.meals.eveningSnack && (
                            <div>
                              <p className="font-medium text-sm text-gray-700">
                                🥤 Evening Snack
                              </p>
                              <p className="text-sm">{dayPlan.meals.eveningSnack}</p>
                            </div>
                          )}

                          <div>
                            <p className="font-medium text-sm text-gray-700">🌙 Dinner</p>
                            <p className="text-sm">{dayPlan.meals.dinner}</p>
                          </div>

                          {dayPlan.notes && (
                            <div className="mt-3 pt-3 border-t">
                              <p className="font-medium text-sm text-gray-700">📝 Notes</p>
                              <p className="text-sm text-gray-600">{dayPlan.notes}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="p-12 text-center text-gray-500">
                  Select a plan to view details
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
