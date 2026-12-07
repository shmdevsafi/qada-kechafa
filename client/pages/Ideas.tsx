import { useState, useEffect } from 'react';
import { Search, Trash2, Edit, CheckCircle, Clock, XCircle, X, Save, Loader2 } from 'lucide-react';
import { fetchData, mutateData } from '../lib/api';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import Footer from '../components/Footer';
import { toast } from '@/hooks/use-toast';

interface Idea {
  id: string;
  title: string | null;
  description: string | null;
  budget_estimate: number | null;
  requirements: string | null;
  status: string | null;
  admin_notes: string | null;
  submitted_at: string | null;
  updated_at: string | null;
}

export default function Ideas() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [error, setError] = useState<string | null>(null);
  const [editingIdea, setEditingIdea] = useState<Idea | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDeleteIdea = async (idea: Idea) => {
    if (!confirm(`هل تريد حذف الفكرة "${idea.title || 'بدون عنوان'}" نهائياً؟`)) return;
    setDeletingId(idea.id);
    try {
      await mutateData(`/ideas/${idea.id}`, 'DELETE');
      setIdeas((prev) => prev.filter((i) => i.id !== idea.id));
      toast({ title: 'تم حذف الفكرة', description: 'تم حذف الفكرة نهائياً.' });
    } catch (err) {
      toast({
        title: 'خطأ',
        description: err instanceof Error ? err.message : 'تعذّر حذف الفكرة',
        variant: 'destructive',
      });
    } finally {
      setDeletingId(null);
    }
  };

  useEffect(() => {
    const fetchIdeas = async (silent = false) => {
      try {
        if (!silent) {
          setIsLoading(true);
          setError(null);
        }
        const data = await fetchData<Idea[]>('/ideas');
        setIdeas(data || []);
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'خطأ غير معروف';
        console.error('[ERROR] Failed to fetch ideas:', msg);
        if (!silent) setError(`حدث خطأ أثناء تحميل الأفكار: ${msg}`);
      } finally {
        if (!silent) setIsLoading(false);
      }
    };

    fetchIdeas();

    // Actualisation automatique (remplace l'ancien abonnement temps réel direct à la base).
    const interval = setInterval(() => fetchIdeas(true), 30000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const filteredIdeas = ideas.filter((idea) => {
    const matchesSearch = (idea.title || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
      (idea.description || '').toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = filterStatus === 'all' || idea.status === filterStatus;
    return matchesSearch && matchesStatus;
  });

  const formatDate = (dateString: string | null) => {
    if (!dateString) return 'التاريخ غير متوفر';
    const date = new Date(dateString);
    return date.toLocaleDateString('ar', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const getStatusInfo = (status: string | null) => {
    switch (status) {
      case 'new':
        return {
          label: 'جديدة',
          color: 'bg-blue-100 text-blue-700',
          icon: Clock,
        };
      case 'in_review':
        return {
          label: 'قيد الدراسة',
          color: 'bg-yellow-100 text-yellow-700',
          icon: Clock,
        };
      case 'approved':
        return {
          label: 'مقبولة',
          color: 'bg-green-100 text-green-700',
          icon: CheckCircle,
        };
      case 'rejected':
        return {
          label: 'مرفوضة',
          color: 'bg-red-100 text-red-700',
          icon: XCircle,
        };
      default:
        return {
          label: status || 'الحالة غير محددة',
          color: 'bg-gray-100 text-gray-700',
          icon: Clock,
        };
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} userName="القائد الرئيسي" />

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
          <div className="mb-8 flex items-center justify-between">
            <div>
              <h1 className="section-title">الأفكار المقترحة</h1>
              <p className="text-gray-600">
                {filteredIdeas.length} فكرة في المجموع
              </p>
            </div>
          </div>

          {/* Search Bar */}
          <div className="mb-6">
            <div className="relative">
              <Search className="absolute start-3 top-3 text-gray-400" size={20} />
              <input
                type="text"
                placeholder="ابحث عن فكرة..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full ps-10 pe-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-shm-red"
              />
            </div>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-shm-red"></div>
              <p className="ms-2 text-gray-600">جارٍ تحميل الأفكار...</p>
            </div>
          )}

          {/* Ideas List */}
          {!isLoading && (
            <div className="space-y-4">
              {filteredIdeas.length > 0 ? (
                filteredIdeas.map((idea) => {
                  const statusInfo = getStatusInfo(idea.status);
                  const StatusIcon = statusInfo.icon;
                  
                  return (
                    <div
                      key={idea.id}
                      className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-4">
                        <div className="flex-1">
                          <div className="flex items-center gap-3 mb-2">
                            <h3 className="text-lg font-semibold text-gray-900">
                              {idea.title || 'فكرة بدون عنوان'}
                            </h3>
                            <div className={`flex items-center gap-1 text-xs font-semibold px-3 py-1 rounded-full ${statusInfo.color}`}>
                              <StatusIcon size={14} />
                              <span>{statusInfo.label}</span>
                            </div>
                          </div>
                          <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                            {idea.description || 'لا يوجد وصف متاح'}
                          </p>
                          <time className="text-xs text-gray-500">
                            {formatDate(idea.submitted_at)}
                          </time>
                        </div>
                      </div>
                      <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
                        <button
                          onClick={() => setEditingIdea(idea)}
                          className="p-2 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          onClick={() => handleDeleteIdea(idea)}
                          disabled={deletingId === idea.id}
                          className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors disabled:opacity-40"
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
                    {searchTerm || filterStatus !== 'all'
                      ? 'لا توجد أفكار تطابق بحثك'
                      : 'لا توجد أفكار مقترحة'}
                  </p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      <Footer />

      {editingIdea && (
        <EditIdeaModal
          idea={editingIdea}
          onClose={() => setEditingIdea(null)}
          onSaved={(updated) => {
            setIdeas((prev) => prev.map((i) => (i.id === updated.id ? { ...i, ...updated } : i)));
            setEditingIdea(null);
          }}
        />
      )}
    </div>
  );
}

function EditIdeaModal({
  idea,
  onClose,
  onSaved,
}: {
  idea: Idea;
  onClose: () => void;
  onSaved: (updated: Idea) => void;
}) {
  const [title, setTitle] = useState(idea.title || '');
  const [description, setDescription] = useState(idea.description || '');
  const [status, setStatus] = useState(idea.status || 'new');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    if (!title.trim()) {
      setError('العنوان مطلوب');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const updated = await mutateData<Idea>(`/ideas/${idea.id}`, 'PATCH', {
        title: title.trim(),
        description: description.trim() || null,
        status,
      });
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-gray-900">تعديل الفكرة</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">العنوان</label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">الوصف</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={4}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">الحالة</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            >
              <option value="new">جديدة</option>
              <option value="in_review">قيد الدراسة</option>
              <option value="approved">مقبولة</option>
              <option value="rejected">مرفوضة</option>
            </select>
          </div>
        </div>

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        <button
          onClick={handleSave}
          disabled={saving}
          className="w-full flex items-center justify-center gap-2 bg-shm-red text-white font-semibold py-3 rounded-lg disabled:opacity-50"
        >
          {saving ? <Loader2 size={18} className="animate-spin" /> : <Save size={18} />}
          {saving ? 'جارٍ الحفظ...' : 'حفظ'}
        </button>
      </div>
    </div>
  );
}
