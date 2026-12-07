import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Users, FileText, Calendar, Lightbulb, TrendingUp } from 'lucide-react';
import { fetchData } from '../lib/api';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import Footer from '../components/Footer';
import BadgeQrPanel from '../components/BadgeQrPanel';

interface Stats {
  members: number;
  reports: number;
  sessions: number;
  ideas: number;
}

interface Activity {
  id: string;
  type: 'report' | 'session' | 'idea' | 'member';
  title: string;
  date: string;
  icon: React.FC<any>;
}

export default function Dashboard() {
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState<Stats>({
    members: 0,
    reports: 0,
    sessions: 0,
    ideas: 0,
  });
  const [recentActivity, setRecentActivity] = useState<Activity[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchDashboard = async (silent = false) => {
      try {
        if (!silent) {
          setIsLoading(true);
          setError(null);
        }

        const dashboard = await fetchData<{
          counts: Stats;
          latestReports: { id: string; title: string; created_at: string }[];
          latestSessions: { id: string; title: string; created_at: string }[];
          latestIdeas: { id: string; title: string; submitted_at: string }[];
          latestMembers: { id: string; first_name: string | null; last_name: string | null; created_at: string }[];
        }>('/dashboard');

        setStats({
          members: dashboard.counts.members || 0,
          reports: dashboard.counts.reports || 0,
          sessions: dashboard.counts.sessions || 0,
          ideas: dashboard.counts.ideas || 0,
        });

        // Activité récente (4 entrées maximum, toutes tables confondues)
        const activities: Activity[] = [];

        dashboard.latestReports.forEach((report) => {
          activities.push({
            id: `report-${report.id}`,
            type: 'report',
            title: `تقرير: ${report.title}`,
            date: formatDate(report.created_at),
            icon: FileText,
          });
        });

        dashboard.latestSessions.forEach((session) => {
          activities.push({
            id: `session-${session.id}`,
            type: 'session',
            title: `جلسة: ${session.title}`,
            date: formatDate(session.created_at),
            icon: Calendar,
          });
        });

        dashboard.latestIdeas.forEach((idea) => {
          activities.push({
            id: `idea-${idea.id}`,
            type: 'idea',
            title: `فكرة: ${idea.title}`,
            date: formatDate(idea.submitted_at),
            icon: Lightbulb,
          });
        });

        dashboard.latestMembers.forEach((member) => {
          activities.push({
            id: `member-${member.id}`,
            type: 'member',
            title: `عضو جديد: ${member.first_name || ''} ${member.last_name || ''}`,
            date: formatDate(member.created_at),
            icon: Users,
          });
        });

        // Sort by date and limit to 4
        setRecentActivity(activities.sort((a, b) => {
          const dateA = new Date(a.date).getTime();
          const dateB = new Date(b.date).getTime();
          return dateB - dateA;
        }).slice(0, 4));
      } catch (error) {
        const msg = error instanceof Error ? error.message : 'خطأ غير معروف';
        console.error('Error fetching dashboard data:', msg);
        if (!silent) setError(`حدث خطأ أثناء تحميل لوحة التحكم: ${msg}`);
      } finally {
        if (!silent) setIsLoading(false);
      }
    };

    fetchDashboard();

    // Actualisation automatique (remplace l'ancien abonnement temps réel direct à la base).
    const interval = setInterval(() => fetchDashboard(true), 30000);

    return () => {
      clearInterval(interval);
    };
  }, []);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return `اليوم في ${date.toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays === 1) {
      return `أمس في ${date.toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays < 7) {
      return `منذ ${diffDays} أيام`;
    } else {
      return date.toLocaleDateString('ar');
    }
  };

  const statCards = [
    {
      icon: Users,
      label: 'إجمالي عدد الأعضاء',
      value: stats.members,
      color: 'from-blue-500 to-blue-600',
      route: '/members',
    },
    {
      icon: FileText,
      label: 'التقارير المسجلة',
      value: stats.reports,
      color: 'from-orange-500 to-orange-600',
      route: '/reports',
    },
    {
      icon: Calendar,
      label: 'الجلسات المنظمة',
      value: stats.sessions,
      color: 'from-green-500 to-green-600',
      route: '/sessions',
    },
    {
      icon: Lightbulb,
      label: 'الأفكار المقترحة',
      value: stats.ideas,
      color: 'from-yellow-500 to-yellow-600',
      route: '/ideas',
    },
  ];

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

          {/* Page Title */}
          <div className="mb-8">
            <h1 className="section-title">لوحة التحكم</h1>
            <p className="text-gray-600">مرحبًا بك في بوابة إشراف قادة SHM</p>
          </div>

          {/* Loading State */}
          {isLoading && (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-shm-red"></div>
              <p className="ms-2 text-gray-600">جارٍ تحميل البيانات...</p>
            </div>
          )}

          {!isLoading && (
            <>
              {/* Statistics Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                {statCards.map(({ icon: Icon, label, value, color, route }) => (
                  <button
                    key={label}
                    onClick={() => navigate(route)}
                    className="stat-card group hover:scale-105 cursor-pointer text-start transition-transform"
                  >
                    <div className={`bg-gradient-to-br ${color} p-4 rounded-lg mb-4 inline-block`}>
                      <Icon className="text-white" size={24} />
                    </div>
                    <p className="text-gray-600 text-sm font-medium mb-2">{label}</p>
                    <p className="text-3xl font-bold text-gray-900">{value}</p>
                    <div className="flex items-center gap-1 mt-2 text-green-600 text-xs">
                      <TrendingUp size={14} />
                      <span>تحديث مباشر</span>
                    </div>
                  </button>
                ))}
              </div>

              <BadgeQrPanel />

              {/* Recent Activity */}
              <div className="bg-white rounded-lg shadow-md p-6 shm-glow">
                <h2 className="text-xl font-bold text-gray-900 mb-6 flex items-center gap-3">
                  <div className="bg-shm-red/10 p-2 rounded-lg">
                    <TrendingUp className="text-shm-red" size={24} />
                  </div>
                  النشاط الأخير
                </h2>

                {recentActivity.length > 0 ? (
                  <div className="space-y-4">
                    {recentActivity.map(({ id, type, title, date, icon: Icon }) => (
                      <div
                        key={id}
                        className="flex items-start gap-4 pb-4 border-b border-gray-200 last:border-0 hover:bg-gray-50 p-2 rounded transition-colors"
                      >
                        <div className="bg-gray-100 p-3 rounded-lg flex-shrink-0 mt-1">
                          <Icon className="text-shm-red" size={20} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-900 text-sm line-clamp-2">
                            {title}
                          </p>
                          <p className="text-xs text-gray-500 mt-1">{date}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-gray-500 text-sm text-center py-8">لا يوجد نشاط حديث</p>
                )}

                <button className="w-full mt-4 text-shm-red hover:text-shm-purple font-semibold text-sm py-2 transition-colors">
                  عرض كل النشاط ←
                </button>
              </div>
            </>
          )}
        </main>
      </div>

      <Footer />
    </div>
  );
}
