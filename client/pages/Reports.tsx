import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, Eye, Download, Edit, Trash2, X, Save, Loader2 } from 'lucide-react';
import { fetchData, mutateData } from '../lib/api';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import Footer from '../components/Footer';
import { toast } from '@/hooks/use-toast';

interface Report {
  id: string;
  title: string | null;
  location: string | null;
  time: string | null;
  objective: string | null;
  responsible: string | null;
  category: string | null;
  beneficiary: string | null;
  description_original: string | null;
  description_reformulated: string | null;
  pdf_url: string | null;
  created_at: string;
}

export default function Reports() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [reports, setReports] = useState<Report[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [editingReport, setEditingReport] = useState<Report | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteReport = async (report: Report) => {
    if (!confirm(`Supprimer définitivement le rapport "${report.title || 'sans titre'}" ?`)) return;
    setDeletingId(report.id);
    try {
      await mutateData(`/reports/${report.id}`, 'DELETE');
      setReports((prev) => prev.filter((r) => r.id !== report.id));
      toast({ title: 'Rapport supprimé', description: 'Le rapport a été supprimé définitivement.' });
    } catch (err) {
      toast({
        title: 'Erreur',
        description: err instanceof Error ? err.message : 'Impossible de supprimer le rapport',
        variant: 'destructive',
      });
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    const fetchReports = async (silent = false) => {
      try {
        if (!silent) {
          setIsLoading(true);
          setError(null);
        }
        const data = await fetchData<Report[]>('/reports');
        setReports(data || []);
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'Erreur inconnue';
        console.error('[ERROR] Failed to fetch reports:', msg);
        if (!silent) setError(`Erreur lors du chargement des rapports: ${msg}`);
      } finally {
        if (!silent) setIsLoading(false);
      }
    };

    fetchReports();

    // Actualisation automatique (remplace l'ancien abonnement temps réel direct à la base).
    const interval = setInterval(() => fetchReports(true), 30000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const filteredReports = reports.filter(
    (report) =>
      (report.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (report.location || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (report.category || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (report.responsible || '').toLowerCase().includes(searchTerm.toLowerCase())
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

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} userName="Chef Principal" />

      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <main className="flex-1 container mx-auto px-4 py-8">
          {/* Error Banner */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 text-sm font-medium">{error}</p>
            </div>
          )}

          {/* Header */}
          <div className="mb-8">
            <h1 className="section-title">Rapports Enregistrés</h1>
            <p className="text-gray-600">
              {filteredReports.length} rapport{filteredReports.length !== 1 ? 's' : ''} au total
            </p>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute left-3 top-3 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="Rechercher par titre, patrouille ou activité..."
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
              <p className="ml-2 text-gray-600">Chargement des rapports...</p>
            </div>
          )}

          {/* Reports List */}
          {!isLoading && (
            <div className="space-y-4">
              {filteredReports.length > 0 ? (
                filteredReports.map((report) => (
                  <div
                    key={report.id}
                    className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900">
                          {report.title || 'Rapport sans titre'}
                        </h3>
                        <div className="flex gap-4 mt-2 text-sm text-gray-600">
                          {report.location && (
                            <span className="inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-full">
                              {report.location}
                            </span>
                          )}
                          {report.category && (
                            <span className="inline-block px-3 py-1 bg-green-100 text-green-700 rounded-full">
                              {report.category}
                            </span>
                          )}
                        </div>
                      </div>
                      <time className="text-xs text-gray-500">
                        {formatDate(report.created_at)}
                      </time>
                    </div>
                    <p className="text-gray-600 text-sm line-clamp-2 mb-4">
                      {report.description_reformulated || report.description_original || report.objective || 'Aucune description disponible'}
                    </p>
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => navigate(`/reports/${report.id}`)}
                        className="flex items-center gap-2 px-3 py-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Afficher plus"
                      >
                        <Eye size={18} />
                        <span>Afficher plus</span>
                      </button>
                      <button
                        onClick={() => {
                          if (report.pdf_url) {
                            const link = document.createElement('a');
                            link.href = report.pdf_url;
                            link.download = `rapport-${report.id}.pdf`;
                            document.body.appendChild(link);
                            link.click();
                            document.body.removeChild(link);
                          }
                        }}
                        className="p-2 text-green-600 hover:bg-green-50 rounded transition-colors"
                        title="Télécharger le PDF"
                      >
                        <Download size={18} />
                      </button>
                      <button
                        onClick={() => setEditingReport(report)}
                        className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        title="Modifier"
                      >
                        <Edit size={18} />
                      </button>
                      <button
                        onClick={() => handleDeleteReport(report)}
                        disabled={deletingId === report.id}
                        className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-40"
                        title="Supprimer"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                ))
              ) : (
                <div className="bg-white rounded-lg shadow-md px-6 py-12 text-center">
                  <p className="text-gray-500 text-sm">
                    {searchTerm ? 'Aucun rapport ne correspond à votre recherche' : 'Aucun rapport enregistré'}
                  </p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <Footer />

      {editingReport && (
        <EditReportModal
          report={editingReport}
          onClose={() => setEditingReport(null)}
          onSaved={(updated) => {
            setReports((prev) => prev.map((r) => (r.id === updated.id ? { ...r, ...updated } : r)));
            setEditingReport(null);
          }}
        />
      )}
    </div>
  );
}

function EditReportModal({
  report,
  onClose,
  onSaved,
}: {
  report: Report;
  onClose: () => void;
  onSaved: (updated: Report) => void;
}) {
  const [title, setTitle] = useState(report.title || '');
  const [location, setLocation] = useState(report.location || '');
  const [category, setCategory] = useState(report.category || '');
  const [description, setDescription] = useState(
    report.description_reformulated || report.description_original || '',
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!title.trim()) {
      setError('Le titre est obligatoire');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await mutateData<Report>(`/reports/${report.id}`, 'PATCH', {
        title: title.trim(),
        location: location.trim() || null,
        category: category.trim() || null,
        description_reformulated: description.trim() || null,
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
          <h2 className="text-lg font-bold text-gray-900">Modifier le rapport</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Titre</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Lieu</label>
            <input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Catégorie</label>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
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
