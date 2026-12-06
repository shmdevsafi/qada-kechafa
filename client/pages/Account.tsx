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
          setError('Aucun utilisateur connecté');
          return;
        }

        const data = await fetchData<any>('/account');
        if (data) {
          setProfile(data);
        }
      } catch (err) {
        console.error('Error fetching profile:', err);
        setError('Impossible de charger le profil');
      } finally {
        setIsLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const profileFields = [
    {
      label: 'Nom',
      value: profile?.last_name || '-',
      icon: User,
    },
    {
      label: 'Prénom',
      value: profile?.first_name || '-',
      icon: User,
    },
    {
      label: 'Numéro CIN',
      value: profile?.cin || '-',
      icon: IdCard,
    },
    {
      label: 'Date de naissance',
      value: profile?.date_of_birth
        ? new Date(profile.date_of_birth).toLocaleDateString('fr-FR', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })
        : '-',
      icon: Calendar,
    },
    {
      label: 'Téléphone',
      value: profile?.phone || '-',
      icon: Phone,
    },
    {
      label: 'Email',
      value: profile?.email || '-',
      icon: Mail,
    },
  ];

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} userName="Chef Principal" />

      <div className="flex flex-1">
        <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />

        <main className="flex-1 container mx-auto px-4 py-8">
          {/* Header */}
          <div className="mb-8">
            <h1 className="section-title">Mon Compte</h1>
            <p className="text-gray-600">Visualisez et gérez votre profil</p>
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
              <p className="ml-2 text-gray-600">Chargement du profil...</p>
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
                  <p className="text-gray-600 mt-1">Chef SHM</p>
                </div>
                <button
                  onClick={() => setEditing(true)}
                  className="flex items-center gap-2 px-4 py-2 border border-shm-red text-shm-red rounded-lg text-sm font-medium hover:bg-red-50 transition-colors"
                >
                  <Edit size={16} />
                  Modifier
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
  const [phone, setPhone] = useState(profile.phone || '');
  const [email, setEmail] = useState(profile.email || '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      const updated = await mutateData<ChefProfile>('/account', 'PATCH', {
        phone: phone.trim(),
        email: email.trim(),
      });
      onSaved(updated);
      toast({ title: 'Profil mis à jour', description: 'Vos informations ont été enregistrées.' });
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
          <h2 className="text-lg font-bold text-gray-900">Modifier mes informations</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X size={20} />
          </button>
        </div>

        <p className="text-xs text-gray-500 mb-4">
          Seuls le téléphone et l'email peuvent être modifiés ici. Pour le reste de votre fiche (nom, CIN), contactez l'administrateur.
        </p>

        <div className="space-y-4 mb-6">
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Téléphone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-shm-red/20"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-500 mb-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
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
