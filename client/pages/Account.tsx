import { useState, useEffect } from 'react';
import { User, Phone, Mail, IdCard, Calendar, Edit, X, Save, Loader2 } from 'lucide-react';
import { fetchData, mutateData } from '../lib/api';
import { getCurrentChef } from '../lib/authService';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import Footer from '../components/Footer';
import { toast } from '@/hooks/use-toast';

interface ChefProfile {
  id: string;
  cin: string;
  first_name: string;
  last_name: string;
  date_of_birth: string | null;
  phone: string | null;
  email: string | null;
  created_at: string;
}

export default function Account() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [profile, setProfile] = useState<ChefProfile | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setIsLoading(true);
        const currentChef = await getCurrentChef();
        
        if (!currentChef || !currentChef.cin) {
          setError('لا يوجد مستخدم مسجّل الدخول');
          return;
        }

        const data = await fetchData<any>('/account');
        if (data) {
          setProfile(data);
        }
      } catch (err) {
        console.error('Error fetching profile:', err);
        setError('تعذّر تحميل الملف الشخصي');
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const profileFields = [
    {
      label: 'اسم العائلة',
      value: profile?.last_name || '-',
      icon: User,
    },
    {
      label: 'الاسم الأول',
      value: profile?.first_name || '-',
      icon: User,
    },
    {
      label: 'رقم البطاقة الوطنية',
      value: profile?.cin || '-',
      icon: IdCard,
    },
    {
      label: 'تاريخ الميلاد',
      value: profile?.date_of_birth
        ? new Date(profile.date_of_birth).toLocaleDateString('ar', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })
        : '-',
      icon: Calendar,
    },
    {
      label: 'الهاتف',
      value: profile?.phone || '-',
      icon: Phone,
    },
    {
      label: 'البريد الإلكتروني',
      value: profile?.email || '-',
      icon: Mail,
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} userName="القائد الرئيسي" />

      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <main className="flex-1 container mx-auto px-4 py-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="section-title">حسابي</h1>
            <p className="text-gray-600">اطّلع على ملفك الشخصي وأدِره</p>
          </div>

          {/* Error Message */}
          {error && (
            <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-red-700 text-sm">{error}</p>
            </div>
          )}

          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-shm-red"></div>
              <p className="ms-2 text-gray-600">جارٍ تحميل الملف الشخصي...</p>
            </div>
          )}

          {/* Profile Card */}
          {!isLoading && profile && (
            <div className="bg-white rounded-lg shadow-md p-8 max-w-2xl">
              {/* Profile Header */}
              <div className="flex items-center gap-6 mb-8 pb-8 border-b border-gray-200">
                <div className="bg-gradient-to-br from-shm-red to-shm-purple p-4 rounded-full flex items-center justify-center">
                  <User className="text-white" size={40} />
                </div>
                <div className="flex-1">
                  <h2 className="text-3xl font-bold text-gray-900">
                    {profile.first_name} {profile.last_name}
                  </h2>
                  <p className="text-gray-600 mt-1">قائد SHM</p>
                </div>
                <button
                  onClick={() => setEditing(true)}
                  className="flex items-center gap-2 px-4 py-2 border border-shm-red text-shm-red rounded-lg text-sm font-medium hover:bg-red-50 transition-colors"
                >
                  <Edit size={16} />
                  تعديل
                </button>
              </div>

              {/* Profile Fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {profileFields.map((field) => {
                  const Icon = field.icon;
                  return (
                    <div
                      key={field.label}
                      className="bg-gray-50 rounded-lg p-4 flex items-start gap-4"
                    >
                      <div className="bg-shm-red/10 p-3 rounded-lg flex-shrink-0">
                        <Icon className="text-shm-red" size={20} />
                      </div>
                      <div className="flex-1">
                        <p className="text-sm text-gray-600 font-medium">
                          {field.label}
                        </p>
                        <p className="text-lg font-semibold text-gray-900 mt-1">
                          {field.value}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

            </div>
          )}
        </main>
      </div>

      <Footer />

      {editing && profile && (
        <EditAccountModal
          profile={profile}
          onClose={() => setEditing(false)}
          onSaved={(updated) => {
            setProfile((prev) => (prev ? { ...prev, ...updated } : prev));
            setEditing(false);
          }}
        />
      )}
    </div>
  );
}

function EditAccountModal({
  profile,
  onClose,
  onSaved,
}: {
  profile: ChefProfile;
  onClose: () => void;
  onSaved: (updated: ChefProfile) => void;
}) {
  const [form, setForm] = useState({
    last_name: profile.last_name || '',
    first_name: profile.first_name || '',
    cin: profile.cin || '',
    date_of_birth: profile.date_of_birth ? profile.date_of_birth.slice(0, 10) : '',
    phone: profile.phone || '',
    email: profile.email || '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const updateField = (key: keyof typeof form, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await mutateData<ChefProfile>('/account', 'PATCH', {
        last_name: form.last_name.trim(),
        first_name: form.first_name.trim(),
        cin: form.cin.trim(),
        date_of_birth: form.date_of_birth || null,
        phone: form.phone.trim(),
        email: form.email.trim(),
      });
      onSaved(updated);
      toast({ title: 'تم تحديث الملف الشخصي', description: 'تم حفظ معلوماتك.' });
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذّر الحفظ");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-gray-900">تعديل معلوماتي</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">اسم العائلة</label>
            <input
              value={form.last_name}
              onChange={(e) => updateField('last_name', e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">الاسم الأول</label>
            <input
              value={form.first_name}
              onChange={(e) => updateField('first_name', e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">رقم البطاقة الوطنية</label>
            <input
              value={form.cin}
              onChange={(e) => updateField('cin', e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">تاريخ الميلاد</label>
            <input
              type="date"
              value={form.date_of_birth}
              onChange={(e) => updateField('date_of_birth', e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">الهاتف</label>
            <input
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">البريد الإلكتروني</label>
            <input
              type="email"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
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
          {saving ? 'جارٍ الحفظ...' : 'حفظ'}
        </button>
      </div>
    </div>
  );
}
