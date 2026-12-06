import { useEffect, useState, useCallback } from 'react';
import { RefreshCw, UploadCloud, CheckCircle2, Clock, WifiOff, FileText } from 'lucide-react';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import Footer from '../components/Footer';
import { getQueueLength, flushQueue, type FlushSummary } from '../lib/offline/syncQueue';
import { getScanQueueLength, flushScanQueue } from '../lib/offline/scanQueue';
import { getCachedMembers, getMembersLastSyncedAt, downloadMembersForOffline } from '../lib/offline/membersCache';
import { getCachedSessions, getSessionsLastSyncedAt, downloadRelevantSessionsForOffline } from '../lib/offline/sessionsCache';
import { getCachedReports, getReportsLastSyncedAt, downloadReportsForOffline } from '../lib/offline/reportsCache';

export default function SyncCache() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [queueLength, setQueueLength] = useState(0);
  const [memberCount, setMemberCount] = useState(0);
  const [sessionCount, setSessionCount] = useState(0);
  const [reportCount, setReportCount] = useState(0);
  const [membersSyncedAt, setMembersSyncedAt] = useState<Date | null>(null);
  const [sessionsSyncedAt, setSessionsSyncedAt] = useState<Date | null>(null);
  const [reportsSyncedAt, setReportsSyncedAt] = useState<Date | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const [lastResult, setLastResult] = useState<FlushSummary | null>(null);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [queue, scanQueue, members, sessions, reports, membersSync, sessionsSync, reportsSync] =
        await Promise.all([
          getQueueLength(),
          getScanQueueLength(),
          getCachedMembers(),
          getCachedSessions(),
          getCachedReports(),
          getMembersLastSyncedAt(),
          getSessionsLastSyncedAt(),
          getReportsLastSyncedAt(),
        ]);
      setQueueLength(queue + scanQueue);
      setMemberCount(members.length);
      setSessionCount(sessions.length);
      setReportCount(reports.length);
      setMembersSyncedAt(membersSync);
      setSessionsSyncedAt(sessionsSync);
      setReportsSyncedAt(reportsSync);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [load]);

  const handleSyncNow = async () => {
    setSyncing(true);
    try {
      await flushScanQueue();
      const result = await flushQueue();
      setLastResult(result);
    } finally {
      setSyncing(false);
      await load();
    }
  };

  const handleDownloadNow = async () => {
    setDownloading(true);
    setDownloadError(null);
    try {
      const [members, sessions, reports] = await Promise.all([
        downloadMembersForOffline(),
        downloadRelevantSessionsForOffline(),
        downloadReportsForOffline(),
      ]);
      const firstError = members.error || sessions.error || reports.error;
      if (firstError) setDownloadError(firstError);
    } finally {
      setDownloading(false);
      await load();
    }
  };

  const formatSyncDate = (date: Date | null) =>
    date ? date.toLocaleString('fr-FR') : 'Jamais synchronisé';

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} />
      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
        <main className="flex-1 container mx-auto px-4 py-8 max-w-2xl">
          <div className="mb-6 flex items-center justify-between flex-wrap gap-3">
            <div>
              <h1 className="section-title">Espace de stockage</h1>
              <span
                className={`inline-flex items-center gap-1.5 mt-1 rounded-full px-3 py-1 text-xs font-bold ${
                  isOnline ? 'bg-emerald-50 text-emerald-600' : 'bg-amber-50 text-amber-600'
                }`}
              >
                <span className={`h-2 w-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-amber-500'}`} />
                {isOnline ? 'Connecté' : 'Hors ligne'}
              </span>
            </div>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={load}
                disabled={loading}
                className="flex items-center gap-2 border border-gray-300 text-gray-700 font-semibold px-4 py-2 rounded-lg hover:bg-gray-50"
              >
                <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                Actualiser
              </button>
              <button
                onClick={handleDownloadNow}
                disabled={downloading || !isOnline}
                title={!isOnline ? 'Connexion requise pour télécharger' : undefined}
                className="flex items-center gap-2 bg-shm-red text-white font-semibold px-4 py-2 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-shm-red/90"
              >
                <UploadCloud size={16} className={downloading ? 'animate-pulse' : ''} />
                {downloading ? 'Téléchargement...' : 'Télécharger tout'}
              </button>
            </div>
          </div>

          {downloadError && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 text-sm font-medium">{downloadError}</p>
            </div>
          )}

          {/* Cache membres, séances, rapports */}
          <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6 mb-4">
            <h2 className="font-bold text-gray-900 mb-4">Données disponibles hors ligne</h2>
            <div className="space-y-3">
              {[
                {
                  label: 'Membres',
                  count: memberCount,
                  syncedAt: membersSyncedAt,
                  unit: 'membre',
                },
                {
                  label: 'Séances',
                  count: sessionCount,
                  syncedAt: sessionsSyncedAt,
                  unit: 'séance',
                },
                {
                  label: 'Rapports',
                  count: reportCount,
                  syncedAt: reportsSyncedAt,
                  unit: 'rapport',
                },
              ].map(({ label, count, syncedAt, unit }) => (
                <div key={label} className="flex items-center justify-between py-3 border-b border-gray-100 last:border-0">
                  <div className="flex items-center gap-3">
                    <FileText size={18} className="text-shm-red flex-shrink-0" />
                    <div>
                      <p className="font-medium text-gray-900 text-sm">{label}</p>
                      <p className="text-xs text-gray-500">
                        Dernière sync : {formatSyncDate(syncedAt)}
                      </p>
                    </div>
                  </div>
                  <span className={`text-sm font-bold ${count > 0 ? 'text-emerald-600' : 'text-gray-400'}`}>
                    {count} {unit}{count > 1 ? 's' : ''}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* File de présences */}
          <div className="bg-white rounded-xl shadow-md border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="font-bold text-gray-900">Présences en attente d'envoi</h2>
                <p className="text-sm text-gray-500">
                  {queueLength === 0
                    ? 'Tout est synchronisé.'
                    : `${queueLength} présence${queueLength > 1 ? 's' : ''} enregistrée${queueLength > 1 ? 's' : ''} localement.`}
                </p>
              </div>
              {queueLength === 0 ? (
                <CheckCircle2 className="text-emerald-500" size={28} />
              ) : (
                <Clock className="text-amber-500" size={28} />
              )}
            </div>

            {!isOnline && queueLength > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-amber-600 mb-4">
                <WifiOff size={14} />
                Pas de connexion — l'envoi se fera automatiquement dès le retour du réseau.
              </p>
            )}

            <button
              onClick={handleSyncNow}
              disabled={syncing || queueLength === 0}
              className="w-full flex items-center justify-center gap-2 bg-shm-red text-white font-semibold py-3 rounded-lg disabled:opacity-40 disabled:cursor-not-allowed hover:bg-shm-red/90"
            >
              <UploadCloud size={18} className={syncing ? 'animate-pulse' : ''} />
              {syncing ? 'Envoi en cours...' : 'Synchroniser maintenant'}
            </button>

            {lastResult && (
              <div className="mt-4 text-xs text-gray-500 flex flex-wrap gap-x-4 gap-y-1">
                <span>Envoyées : {lastResult.accepted}</span>
                <span>Déjà connues : {lastResult.duplicates}</span>
                <span>Remplacées : {lastResult.superseded}</span>
                <span>En erreur : {lastResult.errors}</span>
                {lastResult.networkFailure && (
                  <span className="text-amber-600">Aucune connexion au moment de l'envoi</span>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
      <Footer />
    </div>
  );
}
