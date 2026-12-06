import { useEffect, useState } from 'react';
import { LogOut, Menu, Bell } from 'lucide-react';
import { Link } from 'react-router-dom';
import { logoutChef, getCurrentChef } from '../lib/authService';
import { getStoredChefToken } from '../lib/sessionStore';
import { API_BASE_URL } from '../lib/apiConfig';

interface HeaderProps { onMenuClick: () => void; userName?: string; }

export default function Header({ onMenuClick }: HeaderProps) {
  const [displayName, setDisplayName] = useState('Chef');
  const [chefRole, setChefRole] = useState<string | undefined>(undefined);
  const [pendingCount, setPendingCount] = useState(0);
  useEffect(() => {
    let cancelled = false;
    getCurrentChef().then((chef) => {
      if (!cancelled) { setDisplayName(chef?.firstName || 'Chef'); setChefRole(chef?.role); }
    });
    const fetchPending = async () => {
      try {
        const token = await getStoredChefToken();
        if (!token) return;
        const res = await fetch(`${API_BASE_URL}/api/pending-registrations`, { headers: { Authorization: `Bearer ${token}` } });
        const json = await res.json();
        if (!cancelled && json.data) setPendingCount(json.data.length);
      } catch { /* Ignorer en cas de hors-ligne */ }
    };
    fetchPending();
    const interval = setInterval(fetchPending, 60000);
    return () => { cancelled = true; clearInterval(interval); };
  }, []);
  const handleLogout = async () => { await logoutChef(); window.location.href = '/login'; };
  return (
    <header className="shm-gradient sticky top-0 z-50">
      <div className="container mx-auto px-4 py-3 flex items-center justify-between">
        <Link to="/dashboard" className="flex items-center gap-3 hover:opacity-90 transition">
          <img src="https://cdn.builder.io/api/v1/image/assets%2Fa9ce189e82c94247a809e38e319392c1%2Ff8865e41e45c4ddf97ad76d8d6891080?format=webp&width=100&height=100" alt="SHM Logo" className="w-12 h-12 md:w-14 md:h-14" />
          <div className="hidden sm:block"><p className="text-white font-semibold text-sm">Portail des Chefs</p><p className="text-white/70 text-xs">Gestion & Supervision</p></div>
        </Link>
        <div className="hidden md:flex items-center gap-8"><nav className="flex items-center gap-6">
          <Link to="/dashboard" className="text-white hover:text-gray-200 transition-colors font-medium text-sm">Dashboard</Link>
          <Link to="/account" className="text-white hover:text-gray-200 transition-colors font-medium text-sm">Mon Compte</Link>
        </nav></div>
        <div className="flex items-center gap-3">
          <Link to="/pending-registrations" className="relative text-white hover:bg-white/10 p-2 rounded-lg transition-all duration-200" title="Membres demandant l'accès">
            <Bell size={20} />
            {pendingCount > 0 && <span className="absolute -top-1 -right-1 bg-red-600 text-white text-xs font-bold rounded-full h-5 w-5 flex items-center justify-center animate-bounce">{pendingCount}</span>}
          </Link>
          <div className="hidden md:flex items-center gap-3"><div className="text-right">
            <p className="text-white font-semibold text-sm">{displayName}</p><p className="text-white/70 text-xs">{chefRole === 'main' ? 'Chef Principal' : 'Chef'}</p>
          </div><button onClick={handleLogout} className="text-white hover:bg-white/10 p-2 rounded-lg transition-all duration-200" title="Déconnexion"><LogOut size={20} /></button></div>
          <button onClick={onMenuClick} className="md:hidden text-white hover:bg-white/10 p-2 rounded-lg transition-all duration-200"><Menu size={24} /></button>
        </div>
      </div>
    </header>
  );
}
