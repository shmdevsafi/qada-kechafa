import { useState, useEffect, useRef, useCallback } from "react";
import { Send, Bot, Trash2, FileText, ChevronDown, ChevronUp, Loader2 } from "lucide-react";
import Header from "../components/Header";
import Sidebar from "../components/Sidebar";
import Footer from "../components/Footer";
import { getCurrentChef } from "../lib/authService";
import { API_BASE_URL } from "../lib/apiConfig";
import { getAuthHeaders } from "../lib/api";

// ---------------------------------------------------------------- types
interface Message { role: "user" | "assistant"; content: string; ts: number }

interface DocumentAction {
  action: "document";
  template: "hierarchy" | "technical" | "proposals" | "custom";
  data: Record<string, unknown>;
}

// ---------------------------------------------------------------- tables disponibles
const TABLE_LABELS: Record<string, string> = {
  member_profiles: "Membres",
  user_chefs: "Chefs",
  patrols: "Patrouilles",
  roles: "Rôles",
  sessions: "Séances",
  reports: "Rapports",
  daily_camp_reports: "Rapports de camp",
  ideas: "Idées",
  documents: "Documents",
};

// ---------------------------------------------------------------- extraction du bloc JSON IA
function extractDocumentAction(text: string): DocumentAction | null {
  const match = text.match(/```json\s*(\{[\s\S]*?\})\s*```/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]) as DocumentAction;
    if (parsed.action === "document" && parsed.template && parsed.data) return parsed;
  } catch { /* malformé */ }
  return null;
}

function stripJsonBlock(text: string): string {
  return text.replace(/```json[\s\S]*?```/g, "").trim();
}

// ---------------------------------------------------------------- génération via shm-rapports.js
declare global {
  interface Window {
    SHMRapports?: {
      print: (template: string, data: Record<string, unknown>) => void;
      buildDocument: (template: string, data: Record<string, unknown>) => unknown;
    };
  }
}

let shmRapportsLoaded = false;

function loadSHMRapports(): Promise<void> {
  if (shmRapportsLoaded || window.SHMRapports) { shmRapportsLoaded = true; return Promise.resolve(); }
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "/shm-rapports.js";
    s.onload = () => { shmRapportsLoaded = true; resolve(); };
    s.onerror = () => reject(new Error("Impossible de charger le moteur de rapports."));
    document.head.appendChild(s);
  });
}

async function printDocument(action: DocumentAction): Promise<void> {
  await loadSHMRapports();
  if (!window.SHMRapports) throw new Error("Moteur de rapports non disponible.");
  if (action.template === "custom") {
    // mode libre : on passe la structure Document directement
    const doc = { name: "Rapport SHM", pages: [{ blocks: action.data.blocks }] };
    const html = (window.SHMRapports as any).documentToHTML?.(doc);
    if (html) {
      const win = window.open("", "_blank");
      if (win) { win.document.write(html); win.document.close(); win.print(); }
    } else {
      window.SHMRapports.print("custom", action.data);
    }
  } else {
    window.SHMRapports.print(action.template, action.data);
  }
}

// ---------------------------------------------------------------- composant principal
export default function Adnane() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [chefFirstName, setChefFirstName] = useState("Chef");
  const [showContext, setShowContext] = useState(false);
  const [selectedTables, setSelectedTables] = useState<string[]>([]);
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [availableTables, setAvailableTables] = useState<string[]>(Object.keys(TABLE_LABELS));
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    getCurrentChef().then((c) => { if (c) setChefFirstName(c.firstName); });
    // Charger la liste des tables disponibles
    getAuthHeaders().then((h) =>
      fetch(`${API_BASE_URL}/api/ai/tables`, { headers: h as HeadersInit }).then((r) => r.json()).then((d) => {
        if (Array.isArray(d.tables)) setAvailableTables(d.tables);
      }).catch(() => {}),
    );
    // Message de bienvenue
    setMessages([{
      role: "assistant",
      content: `مرحباً! أنا **Adnane.ai**، مساعدك الذكي.\n\nBonjour ! Je suis **Adnane.ai**, votre assistant intelligent SHM Al Amal.\n\nJe suis là pour vous **aider**, vous **assister** et **faciliter** votre travail.\n\nDites-moi ce dont vous avez besoin — analyse de données, bilan de séquence, fiche technique de séance, liste de patrouille…`,
      ts: Date.now(),
    }]);
  }, []);

  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  const sendMessage = useCallback(async () => {
    const text = input.trim();
    if (!text || loading) return;

    const userMsg: Message = { role: "user", content: text, ts: Date.now() };
    const history = [...messages, userMsg];
    setMessages(history);
    setInput("");
    setLoading(true);
    setError(null);

    try {
      const headers = await getAuthHeaders() as Record<string, string>;
      headers["Content-Type"] = "application/json";

      const res = await fetch(`${API_BASE_URL}/api/ai/chat`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          messages: history.map(({ role, content }) => ({ role, content })),
          tables: selectedTables.length > 0 ? selectedTables : undefined,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          chefFirstName,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || `HTTP ${res.status}`);
      }

      const data = await res.json() as { reply: string };
      setMessages((prev) => [...prev, { role: "assistant", content: data.reply, ts: Date.now() }]);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Erreur inconnue.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [input, loading, messages, selectedTables, dateFrom, dateTo, chefFirstName]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const clearConversation = () => {
    setMessages(messages.slice(0, 1)); // garder le message de bienvenue
    setError(null);
  };

  const toggleTable = (t: string) =>
    setSelectedTables((prev) => prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]);

  // ---------------------------------------------------------------- rendu d'un message
  const MessageBubble: React.FC<{ msg: Message }> = ({ msg }) => {
    const docAction = msg.role === "assistant" ? extractDocumentAction(msg.content) : null;
    const displayText = docAction ? stripJsonBlock(msg.content) : msg.content;

    return (
      <div className={`flex gap-3 ${msg.role === "user" ? "flex-row-reverse" : ""}`}>
        {msg.role === "assistant" && (
          <div className="flex-shrink-0 w-8 h-8 rounded-full bg-gradient-to-br from-shm-red to-shm-purple flex items-center justify-center">
            <Bot size={16} className="text-white" />
          </div>
        )}
        <div className={`flex flex-col gap-2 max-w-[80%] ${msg.role === "user" ? "items-end" : "items-start"}`}>
          <div
            className={`rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
              msg.role === "user"
                ? "bg-gradient-to-br from-shm-red to-shm-purple text-white rounded-tr-none"
                : "bg-white border border-gray-100 shadow-sm text-gray-800 rounded-tl-none"
            }`}
          >
            {displayText || <span className="opacity-50 italic">(réponse vide)</span>}
          </div>
          {docAction && (
            <button
              onClick={() => printDocument(docAction).catch((e) => setError(String(e)))}
              className="flex items-center gap-2 px-3 py-2 bg-shm-red text-white rounded-lg text-xs hover:bg-red-700 transition-colors"
            >
              <FileText size={14} /> Générer et imprimer le document
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className='flex min-h-screen bg-gray-50'>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      <div className="flex-1 flex flex-col">
        <Header onMenuClick={() => setSidebarOpen(true)} />

        <main className="flex-1 flex flex-col max-w-4xl w-full mx-auto px-4 py-6 gap-4">
          {/* En-tête */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-shm-red to-shm-purple flex items-center justify-center">
                <Bot size={20} className="text-white" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Adnane.ai</h1>
                <p className="text-xs text-gray-500">Assistant intelligent SHM Al Amal</p>
              </div>
            </div>
            <button
              onClick={clearConversation}
              title="Effacer la conversation"
              className="flex items-center gap-1 px-3 py-1.5 text-xs text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
            >
              <Trash2 size={14} /> Effacer
            </button>
          </div>

          {/* Panneau de contexte */}
          <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
            <button
              onClick={() => setShowContext((v) => !v)}
              className="w-full flex items-center justify-between px-4 py-3 text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <span>Données à analyser {selectedTables.length > 0 && <span className="ml-1 text-shm-red">({selectedTables.length} sélectionnée{selectedTables.length > 1 ? "s" : ""})</span>}</span>
              {showContext ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>
            {showContext && (
              <div className="px-4 pb-4 space-y-3 border-t border-gray-100">
                <p className="text-xs text-gray-500 pt-2">Sélectionnez les données à inclure dans votre question. Laissez vide pour une conversation générale.</p>
                <div className="flex flex-wrap gap-2">
                  {availableTables.map((t) => (
                    <button
                      key={t}
                      onClick={() => toggleTable(t)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                        selectedTables.includes(t)
                          ? "bg-shm-red text-white"
                          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                      }`}
                    >
                      {TABLE_LABELS[t] ?? t}
                    </button>
                  ))}
                </div>
                {selectedTables.length > 0 && (
                  <div className="flex gap-3 items-center">
                    <div className="flex flex-col gap-1 flex-1">
                      <label className="text-xs text-gray-500">Du</label>
                      <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)}
                        className="border border-gray-200 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20" />
                    </div>
                    <div className="flex flex-col gap-1 flex-1">
                      <label className="text-xs text-gray-500">Au</label>
                      <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)}
                        className="border border-gray-200 rounded-lg px-2 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20" />
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Zone de conversation */}
          <div className="flex-1 bg-white rounded-xl border border-gray-100 shadow-sm flex flex-col min-h-[400px]">
            <div className="flex-1 overflow-y-auto p-4 space-y-4">
              {messages.map((m, i) => <MessageBubble key={i} msg={m} />)}
              {loading && (
                <div className="flex gap-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-shm-red to-shm-purple flex items-center justify-center">
                    <Bot size={16} className="text-white" />
                  </div>
                  <div className="bg-white border border-gray-100 shadow-sm rounded-2xl rounded-tl-none px-4 py-3 flex items-center gap-2">
                    <Loader2 size={14} className="animate-spin text-shm-red" />
                    <span className="text-sm text-gray-500">Adnane réfléchit…</span>
                  </div>
                </div>
              )}
              {error && (
                <div className="bg-red-50 border border-red-100 rounded-xl px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Zone de saisie */}
            <div className="border-t border-gray-100 p-3 flex gap-2 items-end">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKey}
                placeholder="Écrivez votre question… (Entrée pour envoyer)"
                rows={2}
                className="flex-1 resize-none border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20 text-gray-800 placeholder-gray-400"
              />
              <button
                onClick={sendMessage}
                disabled={!input.trim() || loading}
                className="flex-shrink-0 w-10 h-10 bg-gradient-to-br from-shm-red to-shm-purple text-white rounded-xl flex items-center justify-center hover:opacity-90 disabled:opacity-40 transition-all"
              >
                <Send size={16} />
              </button>
            </div>
          </div>
        </main>

        <Footer />
      </div>
    </div>
  );
}
