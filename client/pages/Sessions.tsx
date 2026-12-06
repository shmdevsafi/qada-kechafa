import { useState, useEffect } from 'react';
import { Plus, Search, Trash2, Edit, Calendar, MapPin, X, WifiOff, Save, Loader2 } from 'lucide-react';
import SessionForm5W from '../components/SessionForm5W';
import { fetchData, mutateData } from '../lib/api';
import { toast } from '@/hooks/use-toast';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import Footer from '../components/Footer';
import { getCachedSessions, getSessionsLastSyncedAt, hasAnyOfflineAccess, type CachedSession } from '../lib/offline';

type Session = CachedSession;

export default function Sessions() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [isShowingOfflineData, setIsShowingOfflineData] = useState(false);
  const [offlineSyncedAt, setOfflineSyncedAt] = useState<Date | null>(null);
  const [offlineNotice, setOfflineNotice] = useState<string | null>(null);
  const [editingSession, setEditingSession] = useState<Session | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteSession = async (session: Session) => {
    if (!confirm(`Supprimer définitivement la séance "${session.title || 'sans titre'}" ?`)) return;
    setDeletingId(session.id);
    try {
      await mutateData(`/sessions/${session.id}`, 'DELETE');
      setSessions((prev) => prev.filter((s) => s.id !== session.id));
      toast({ title: 'Séance supprimée', description: 'La séance a été supprimée définitivement.' });
    } catch (err) {
      toast({
        title: 'Erreur',
        description: err instanceof Error ? err.message : 'Impossible de supprimer la séance',
        variant: 'destructive',
      });
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    const fetchSessions = async (silent = false) => {
      try {
        if (!silent) setIsLoading(true);
        const data = await fetchData<Session[]>('/sessions');
        setSessions(data || []);
        setIsShowingOfflineData(false);
        setOfflineNotice(null);
      } catch (error) {
        // Actualisation automatique silencieuse : un échec ponctuel ne change rien à l'écran.
        if (silent) return;
        console.error('[ERROR] Failed to fetch sessions:', error);

        // Offline fallback, same access-agnostic pattern as
        // Members.tsx: works whether this device has personal device
        // trust or the shared team passphrase. Per the v2.0 strategy,
        // only the sessions relevant to the device's 10-day trust
        // window were ever cached (see client/lib/offline/sessionsCache.ts) —
        // this is intentionally NOT the full session history.
        const trusted = await hasAnyOfflineAccess();

        if (!trusted) {
          setSessions([]);
          setIsLoading(false);
          return;
        }

        const cached = await getCachedSessions();
        const lastSynced = await getSessionsLastSyncedAt();
        setSessions(cached);
        setIsShowingOfflineData(true);
        setOfflineSyncedAt(lastSynced);
        setOfflineNotice(
          cached.length === 0
            ? "Aucune séance en cache pour la période en cours. Elles seront disponibles après une prochaine connexion."
            : null,
        );
      } finally {
        setIsLoading(false);
      }
    };

    fetchSessions();

    // Actualisation automatique (remplace l'ancien abonnement temps réel direct à la base).
    const interval = setInterval(() => fetchSessions(true), 30000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const filteredSessions = sessions.filter(
    (session) =>
      (session.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (session.location || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (session.target_audience || '').toLowerCase().includes(searchTerm.toLowerCase())
  );

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('fr-FR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getSessionStatus = (createdAt: string) => {
    const created = new Date(createdAt);
    const now = new Date();
    const diffDays = Math.floor((now.getTime() - created.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays < 7) return { text: 'Récente', color: 'bg-green-100 text-green-700' };
    if (diffDays < 30) return { text: 'En cours', color: 'bg-blue-100 text-blue-700' };
    return { text: 'Archivée', color: 'bg-gray-100 text-gray-700' };
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} userName="Chef Principal" />

      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <main className="flex-1 container mx-auto px-4 py-8">
          {isShowingOfflineData && (
            <div className="mb-6 flex items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4">
              <WifiOff className="text-amber-600 flex-shrink-0" size={20} />
              <p className="text-sm text-amber-800">
                Mode hors ligne — séances de la période en cours uniquement
                {offlineSyncedAt ? `, synchronisées le ${offlineSyncedAt.toLocaleString('fr-FR')}` : ''}.
                L'ajout et l'historique complet nécessitent une connexion.
              </p>
            </div>
          )}
          {offlineNotice && (
            <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-amber-800 text-sm">{offlineNotice}</p>
            </div>
          )}

          {showForm && !isShowingOfflineData && (
            <div className="mb-8 bg-white rounded-lg shadow-md p-6">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-bold text-gray-900">Ajouter une Séance (5W)</h2>
                <button
                  onClick={() => setShowForm(false)}
                  className="text-gray-500 hover:text-gray-700"
                >
                  <X size={24} />
                </button>
              </div>
              <SessionForm5W
                onSuccess={() => {
                  setShowForm(false);
                  // Refresh the sessions list
                  const fetchSessions = async () => {
                    try {
                      const data = await fetchData<Session[]>('/sessions');
                      setSessions(data || []);
                    } catch (error) {
                      console.error('[ERROR] Failed to refresh sessions:', error);
                    }
                  };
                  fetchSessions();
                }}
              />
            </div>
          )}

          {/* Header */}
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="section-title">Séances Organisées</h1>
              <p className="text-gray-600">
                {filteredSessions.length} séance{filteredSessions.length !== 1 ? 's' : ''} au total
              </p>
            </div>
            <button
              onClick={() => setShowForm(!showForm)}
              disabled={isShowingOfflineData}
              title={isShowingOfflineData ? 'Nécessite une connexion Internet' : undefined}
              className="bg-gradient-to-r from-shm-red to-shm-purple text-white font-semibold py-2 px-4 rounded-lg hover:shadow-lg transition-all duration-200 flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:shadow-none"
            >
              <Plus size={20} />
              {showForm ? 'Masquer le formulaire' : 'Programmer une Séance'}
            </button>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-3 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Rechercher par titre, lieu ou responsable..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-shm-red"
              />
            </div>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-shm-red"></div>
              <p className="ml-2 text-gray-600">Chargement des séances...</p>
            </div>
          )}

          {/* Sessions List */}
          {!isLoading && (
            <div className="space-y-4">
              {filteredSessions.length > 0 ? (
                filteredSessions.map((session) => {
                  const status = getSessionStatus(session.created_at);
                  return (
                    <div
                      key={session.id}
                      className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-lg font-semibold text-gray-900">
                              {session.title || 'Séance sans titre'}
                            </h3>
                            <span className={`text-xs font-semibold px-3 py-1 rounded-full ${status.color}`}>
                              {status.text}
                            </span>
                          </div>
                          {(session.objective || session.methodology) && (
                            <p className="text-gray-600 text-sm mb-3">
                              {session.objective || session.methodology}
                            </p>
                          )}
                          <div className="flex flex-wrap gap-4 text-sm text-gray-600">
                            <div className="flex items-center gap-1">
                              <Calendar size={16} className="text-shm-red" />
                              <span>{formatDate(session.date_time || session.created_at)}</span>
                            </div>
                            {session.location && (
                              <div className="flex items-center gap-1">
                                <MapPin size={16} className="text-shm-red" />
                                <span>{session.location}</span>
                              </div>
                            )}
                            {session.target_audience && (
                              <div className="text-gray-600">
                                Public: <strong>{session.target_audience}</strong>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
                        <button
                          onClick={() => setEditingSession(session)}
                          disabled={isShowingOfflineData}
                          title={isShowingOfflineData ? 'Nécessite une connexion Internet' : undefined}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          onClick={() => handleDeleteSession(session)}
                          disabled={isShowingOfflineData || deletingId === session.id}
                          title={isShowingOfflineData ? 'Nécessite une connexion Internet' : undefined}
                          className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                        >
                          <Trash2 size={18} />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="bg-white rounded-lg shadow-md px-6 py-12 text-center">
                  <p className="text-gray-500 text-sm">
                    {searchTerm ? 'Aucune séance ne correspond à votre recherche' : 'Aucune séance enregistrée'}
                  </p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <Footer />

      {editingSession && (
        <EditSessionModal
          session={editingSession}
          onClose={() => setEditingSession(null)}
          onSaved={(updated) => {
            setSessions((prev) => prev.map((s) => (s.id === updated.id ? { ...s, ...updated } : s)));
            setEditingSession(null);
          }}
        />
      )}
    </div>
  );
}

function EditSessionModal({
  session,
  onClose,
  onSaved,
}: {
  session: Session;
  onClose: () => void;
  onSaved: (updated: Session) => void;
}) {
  const [title, setTitle] = useState(session.title || '');
  const [location, setLocation] = useState(session.location || '');
  const [objective, setObjective] = useState(session.objective || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!title.trim() || !location.trim()) {
      setError('Le titre et le lieu sont obligatoires');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await mutateData<Session>(`/sessions/${session.id}`, 'PATCH', {
        title: title.trim(),
        location: location.trim(),
        objective: objective.trim() || null,
      });
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible d'enregistrer");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-gray-900">Modifier la séance</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Quoi ?</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Où ?</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Objectif</label>
            <textarea
              value={objective}
              onChange={(e) => setObjective(e.target.value)}
              rows={3}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
        </div>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 bg-shm-red text-white font-semibold py-3 rounded-lg disabled:opacity-50"
        >
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
          {saving ? 'Enregistrement...' : 'Enregistrer'}
        </button>
      </div>
    </div>
  );
}
