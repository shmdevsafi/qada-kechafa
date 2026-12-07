import {
  X, LogOut, Home, User, Users, FileText, Calendar,
  Lightbulb, QrCode, ClipboardList, UserCog, DatabaseZap,
  UserCheck, Bot, ChevronLeft, FilePlus2, PanelRightClose, PanelRightOpen,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { logoutChef } from '../lib/authService';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

const COLLAPSED_STORAGE_KEY = 'sidebar:collapsed';

const menuItems = [
  { icon: Home,          label: 'لوحة التحكم',          href: '/dashboard' },
  { icon: User,          label: 'حسابي',                href: '/account' },
  { icon: Users,         label: 'حسابات الأعضاء',       href: '/members' },
  { icon: UserCheck,     label: 'الطلبات المعلقة',      href: '/pending-registrations' },
  { icon: FileText,      label: 'التقارير',             href: '/reports' },
  { icon: FilePlus2,     label: 'مستند جديد',           href: '/nouveau-document' },
  { icon: Bot,           label: 'Adnane.ai',            href: '/adnane' },
  { icon: Calendar,      label: 'الجلسات',              href: '/sessions' },
  { icon: QrCode,        label: 'مسح الحضور',           href: '/attendance-scan' },
  { icon: DatabaseZap,   label: 'مساحة التخزين',        href: '/sync-cache' },
  { icon: ClipboardList, label: 'العضوية',              href: '/membership' },
  { icon: UserCog,       label: 'إدارة العضوية',        href: '/membership/manage' },
  { icon: Lightbulb,     label: 'صندوق الأفكار',        href: '/ideas' },
];

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const location = useLocation();
  const [collapsed, setCollapsed] = useState(
    () => localStorage.getItem(COLLAPSED_STORAGE_KEY) === 'true',
  );

  useEffect(() => {
    localStorage.setItem(COLLAPSED_STORAGE_KEY, String(collapsed));
  }, [collapsed]);

  useEffect(() => {
    if (!isOpen || window.matchMedia('(min-width: 768px)').matches) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen]);

  const handleLogout = async () => {
    await logoutChef();
    window.location.href = '/login';
  };

  return (
    <>
      {/* Overlay mobile — clique dessus pour fermer */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 md:hidden"
          onClick={onClose}
          aria-hidden
        />
      )}

      {/* Sortie du flux : seul le spacer ci-dessous occupe la largeur en desktop. */}
      <aside
        className={[
          // Haut (menu) et bas (déconnexion) restent fixés ; seule la liste <nav> défile.
          'flex flex-col bg-white border-e border-gray-200 w-64 shrink-0 overflow-hidden',
          collapsed ? 'md:w-16' : 'md:w-64',
          // Mobile : positionnement fixed pour glisser par-dessus le contenu.
          'fixed inset-y-0 start-0 z-50 shadow-xl transition-transform duration-300',
          isOpen ? 'translate-x-0' : 'translate-x-full',
          // Desktop : fixed sous le header (h-20), hors du flux de la page.
          'md:top-20 md:translate-x-0 md:shadow-none md:z-30',
        ].join(' ')}
      >
        {/* Bouton réduire / étendre — desktop uniquement */}
        <div className="hidden md:flex items-center justify-end px-2 py-2 border-b border-gray-100 shrink-0">
          <button
            onClick={() => setCollapsed((value) => !value)}
            className="text-gray-500 hover:text-shm-red hover:bg-gray-50 p-2 rounded-lg transition-colors"
            aria-label={collapsed ? 'توسيع القائمة' : 'طي القائمة'}
            title={collapsed ? 'توسيع القائمة' : 'طي القائمة'}
            aria-expanded={!collapsed}
          >
            {collapsed ? <PanelRightOpen size={20} /> : <PanelRightClose size={20} />}
          </button>
        </div>

        {/* Bouton fermeture — mobile uniquement */}
        <div className="md:hidden flex items-center justify-between px-4 py-4 border-b border-gray-100 shrink-0">
          <span className="font-bold text-gray-800 text-sm">القائمة</span>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 p-1 rounded"
            aria-label="إغلاق القائمة"
          >
            <X size={22} />
          </button>
        </div>

        {/* Liens de navigation — scroll ici, pas la page */}
        <nav className="flex-1 min-h-0 overflow-y-auto overscroll-contain py-2">
          {menuItems.map(({ icon: Icon, label, href }) => {
            const active = location.pathname === href ||
              (href !== '/' && location.pathname.startsWith(href));
            return (
              <Link
                key={href}
                to={href}
                onClick={onClose}
                title={collapsed ? label : undefined}
                className={[
                  'flex items-center gap-3 px-4 py-3 text-sm font-medium transition-colors',
                  'border-s-4 group',
                  collapsed ? 'md:justify-center md:px-0 md:gap-0' : '',
                  active
                    ? 'border-shm-red bg-shm-red/5 text-shm-red'
                    : 'border-transparent text-gray-700 hover:bg-gray-50 hover:text-shm-red hover:border-shm-red/40',
                ].join(' ')}
              >
                <Icon
                  size={18}
                  className={active ? 'text-shm-red' : 'text-gray-400 group-hover:text-shm-red'}
                />
                <span className={collapsed ? 'flex-1 md:hidden' : 'flex-1'}>{label}</span>
                {active && (
                  <ChevronLeft
                    size={14}
                    className={collapsed ? 'text-shm-red/60 md:hidden' : 'text-shm-red/60'}
                  />
                )}
              </Link>
            );
          })}
        </nav>

        {/* Déconnexion en bas — mobile uniquement (desktop : header) */}
        <div className="md:hidden border-t border-gray-100 shrink-0">
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-4 text-red-600 hover:bg-red-50 transition-colors text-sm font-medium"
          >
            <LogOut size={18} />
            تسجيل الخروج
          </button>
        </div>
      </aside>

      <div aria-hidden className={`hidden md:block shrink-0 ${collapsed ? 'md:w-16' : 'md:w-64'}`} />
    </>
  );
}
