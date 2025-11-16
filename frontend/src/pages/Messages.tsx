import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, MessageCircle, Image, Send } from 'lucide-react';
import { format } from 'date-fns';
import api from '../services/api';

export default function Messages() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [messages, setMessages] = useState<any[]>([]);
  const [client, setClient] = useState<any>(null);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [id]);

  const loadData = async () => {
    if (!id) return;

    try {
      const [clientData, messagesData] = await Promise.all([
        api.getClient(id),
        api.getMessages(id, 100),
      ]);
      setClient(clientData);
      setMessages(messagesData);
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      setLoading(false);
    }
  };

  const filteredMessages = messages.filter((msg) => {
    if (filter === 'all') return true;
    if (filter === 'photos') return msg.type === 'image';
    if (filter === 'text') return msg.type === 'text';
    return true;
  });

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
          <h1 className="text-2xl font-bold text-gray-900">
            Messages - {client?.name}
          </h1>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filters */}
        <div className="bg-white p-4 rounded-lg shadow mb-6">
          <div className="flex gap-2">
            <button
              onClick={() => setFilter('all')}
              className={`px-4 py-2 rounded ${
                filter === 'all' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilter('text')}
              className={`px-4 py-2 rounded ${
                filter === 'text' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'
              }`}
            >
              Text
            </button>
            <button
              onClick={() => setFilter('photos')}
              className={`px-4 py-2 rounded ${
                filter === 'photos' ? 'bg-blue-600 text-white' : 'bg-gray-200 text-gray-700'
              }`}
            >
              Photos
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-6 space-y-4 max-h-[600px] overflow-y-auto">
            {filteredMessages.length === 0 ? (
              <p className="text-center text-gray-500">No messages</p>
            ) : (
              filteredMessages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.direction === 'outbound' ? 'justify-end' : 'justify-start'
                  }`}
                >
                  <div
                    className={`max-w-xs lg:max-w-md px-4 py-2 rounded-lg ${
                      message.direction === 'outbound'
                        ? 'bg-green-600 text-white'
                        : 'bg-gray-200 text-gray-900'
                    }`}
                  >
                    <div className="flex items-start mb-1">
                      {message.type === 'image' && (
                        <Image className="h-4 w-4 mr-2 mt-1" />
                      )}
                      {message.type === 'text' && (
                        <MessageCircle className="h-4 w-4 mr-2 mt-1" />
                      )}
                      <div className="flex-1">
                        <p className="text-sm whitespace-pre-wrap">{message.content}</p>
                        {message.mediaUrl && (
                          <a
                            href={message.mediaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-xs underline mt-1 block"
                          >
                            View Media
                          </a>
                        )}
                      </div>
                    </div>
                    <p
                      className={`text-xs mt-1 ${
                        message.direction === 'outbound'
                          ? 'text-green-100'
                          : 'text-gray-500'
                      }`}
                    >
                      {format(new Date(message.timestamp), 'MMM d, h:mm a')}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mt-6">
          <div className="bg-white p-4 rounded-lg shadow">
            <p className="text-sm text-gray-600">Total Messages</p>
            <p className="text-2xl font-bold">{messages.length}</p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <p className="text-sm text-gray-600">Photos Shared</p>
            <p className="text-2xl font-bold">
              {messages.filter((m) => m.type === 'image').length}
            </p>
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <p className="text-sm text-gray-600">Last Message</p>
            <p className="text-sm font-medium">
              {messages.length > 0
                ? format(new Date(messages[0].timestamp), 'MMM d, h:mm a')
                : '-'}
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
