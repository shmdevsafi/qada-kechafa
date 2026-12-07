import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';

export default function About() {
  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => {}} userName="Chef Principal" />

      <main className="flex-1 container mx-auto px-4 py-12 max-w-4xl">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">حول</h1>
          <p className="text-xl text-gray-600">
            اكتشف مهمة ورؤية البوابة الرقمية SHM
          </p>
        </div>

        {/* Main Content */}
        <div className="space-y-12">
          {/* Mission Section */}
          <section className="bg-white rounded-lg shadow-md p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-3">
              <div className="bg-gradient-to-br from-shm-red to-shm-purple p-3 rounded-lg">
                <span className="text-white text-xl">🎯</span>
              </div>
              مهمتنا
            </h2>
            <p className="text-gray-700 leading-relaxed">
              البوابة الرقمية للكشافة الحسنية المغربية (SHM) منصة حديثة
              مصممة لرقمنة وتحسين إدارة الأنشطة الكشفية. مهمتنا
              تبسيط إدارة الفرق وتسهيل التنسيق بين القادة وتحسين جودة الأنشطة التربوية من خلال حل رقمي متكامل
              وسهل الوصول.
            </p>
          </section>

          {/* Vision Section */}
          <section className="bg-white rounded-lg shadow-md p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-3">
              <div className="bg-gradient-to-br from-shm-red to-shm-purple p-3 rounded-lg">
                <span className="text-white text-xl">🌟</span>
              </div>
              رؤيتنا
            </h2>
            <p className="text-gray-700 leading-relaxed">
              نسعى إلى تحويل الإدارة الكشفية عبر إنشاء منظومة رقمية حديثة
              تمكّن كل قائد من التركيز على الأساسيات: التربية وإشراك الشباب. نطمح لأن نكون ركيزة رقمنة
              الكشافة الحسنية المغربية وأن نكون نموذجاً يُحتذى به في الحركة الكشفية الإقليمية.
            </p>
          </section>

          {/* Features Section */}
          <section className="bg-white rounded-lg shadow-md p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-3">
              <div className="bg-gradient-to-br from-shm-red to-shm-purple p-3 rounded-lg">
                <span className="text-white text-xl">✨</span>
              </div>
              الميزات الرئيسية
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { title: 'إدارة الأعضاء', desc: 'متابعة شاملة لمعلومات الكشافة والقادة' },
                { title: 'برمجة الجلسات', desc: 'تخطيط وتنظيم الأنشطة الكشفية' },
                { title: 'تقارير الجلسات', desc: 'توثيق وأرشفة الأنشطة المنجزة' },
                { title: 'صندوق الأفكار', desc: 'جمع وإدارة مقترحات التحسين' },
                { title: 'لوحة تحكم فورية', desc: 'نظرة شاملة على الأنشطة والإحصائيات' },
                { title: 'نظام الإشراف', desc: 'أدوات توجيه للمسؤولين' },
              ].map((feature, idx) => (
                <div
                  key={idx}
                  className="bg-gray-50 rounded-lg p-4 border border-gray-200"
                >
                  <h3 className="font-semibold text-gray-900 mb-1">
                    {feature.title}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {feature.desc}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Technology Section */}
          <section className="bg-white rounded-lg shadow-md p-8">
            <h2 className="text-2xl font-bold text-gray-900 mb-4 flex items-center gap-3">
              <div className="bg-gradient-to-br from-shm-red to-shm-purple p-3 rounded-lg">
                <span className="text-white text-xl">⚙️</span>
              </div>
              التقنيات
            </h2>
            <p className="text-gray-700 leading-relaxed mb-4">
              بُنيت البوابة بتقنيات حديثة وموثوقة:
            </p>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
              {['React', 'TypeScript', 'Supabase', 'TailwindCSS', 'Vite', 'Node.js'].map((tech) => (
                <div
                  key={tech}
                  className="bg-gradient-to-br from-shm-red/10 to-shm-purple/10 border border-shm-red/20 rounded-lg p-3 text-center"
                >
                  <p className="text-sm font-semibold text-gray-900">{tech}</p>
                </div>
              ))}
            </div>
          </section>

          {/* Contact Section */}
          <section className="bg-gradient-to-r from-shm-red to-shm-purple text-white rounded-lg shadow-md p-8">
            <h2 className="text-2xl font-bold mb-4">أسئلة أو اقتراحات؟</h2>
            <p className="mb-6">
              لا تترددوا في الاتصال بنا. فريقنا جاهز لمساعدتكم.
            </p>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 bg-white text-shm-red font-semibold py-2 px-6 rounded-lg hover:shadow-lg transition-all"
            >
              اتصل بنا
              <ArrowLeft size={18} />
            </Link>
          </section>
        </div>
      </main>

      <Footer />
    </div>
  );
}
