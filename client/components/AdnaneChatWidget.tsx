import { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Send, X, Loader2 } from 'lucide-react';
import { getCurrentChef } from '../lib/authService';
import { API_BASE_URL } from '../lib/apiConfig';
import { getAuthHeaders } from '../lib/api';

const ADNANE_IMAGE_URL =
  'https://cdn.builder.io/api/v1/image/assets%2F3c8dbc5b9d2f42edbf274d7a110efd35%2Fd9e15fbd78e74a999219f3c6c43ef2d7?format=webp&width=800&height=1200';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export default function AdnaneChatWidget() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();

  useEffect(() => {
    getCurrentChef().then((chef) => setIsAuthenticated(Boolean(chef)));
  }, [pathname]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!isAuthenticated) return null;

  const sendMessage = async () => {
    const text = input.trim();
    if (!text || loading) return;

    const history: Message[] = [...messages, { role: 'user', content: text }];
    setMessages(history);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      const headers = (await getAuthHeaders()) as Record<string, string>;
      headers['Content-Type'] = 'application/json';

      const tablesRes = await fetch(`${API_BASE_URL}/api/ai/tables`, { headers });
      const tablesData = (await tablesRes.json()) as { tables?: string[] };

      const res = await fetch(`${API_BASE_URL}/api/ai/chat`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          messages: history,
          tables: tablesData.tables ?? [],
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status}`);
      }

      const data = (await res.json()) as { reply: string };
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur inconnue.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {!isOpen && (
        <button
          onClick={() => setIsOpen(true)}
          className="fixed bottom-6 right-6 z-40 w-16 h-16 rounded-full overflow-hidden bg-white shadow-lg hover:shadow-xl transition-shadow border-2 border-shm-red"
          aria-label="Ouvrir Adnane.ai"
          title="Adnane.ai"
        >
          <img src={ADNANE_IMAGE_URL} alt="Adnane.ai" className="w-full h-full object-cover" />
        </button>
      )}

      {isOpen && (
        <div className="fixed bottom-6 right-6 z-50 w-96 max-w-[calc(100vw-3rem)] h-[32rem] max-h-[80vh] bg-white rounded-lg shadow-2xl flex flex-col animate-fade-in">
          <div className="bg-gradient-to-r from-shm-red to-shm-purple text-white p-4 rounded-t-lg flex items-center justify-between">
            <div>
              <h3 className="font-bold">Adnane.ai</h3>
              <p className="text-xs opacity-90">Assistant de la plateforme SHM</p>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 hover:bg-white/20 rounded transition-colors"
              aria-label="Fermer Adnane.ai"
            >
              <X size={20} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 text-sm">
            {messages.length === 0 && (
              <p className="text-gray-500 text-center">
                Posez une question sur le fonctionnement de la plateforme ou sur les membres.
              </p>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`rounded-2xl px-3 py-2 max-w-[85%] whitespace-pre-wrap leading-relaxed ${
                    m.role === 'user'
                      ? 'bg-gradient-to-br from-shm-red to-shm-purple text-white'
                      : 'bg-gray-100 text-gray-800'
                  }`}
                >
                  {m.content}
                </div>
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-gray-500">
                <Loader2 size={14} className="animate-spin text-shm-red" />
                <span>Adnane réfléchit…</span>
              </div>
            )}
            {error && (
              <div className="bg-red-50 border border-red-100 rounded-lg px-3 py-2 text-red-700">{error}</div>
            )}
            <div ref={bottomRef} />
          </div>

          <div className="border-t border-gray-200 p-3 flex gap-2 items-end">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder="Votre question… (Entrée pour envoyer)"
              rows={2}
              className="flex-1 resize-none border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || loading}
              className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-shm-red to-shm-purple text-white rounded-lg flex items-center justify-center disabled:opacity-40"
              aria-label="Envoyer"
            >
              <Send size={16} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
