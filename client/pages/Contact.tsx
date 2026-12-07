import { useState } from 'react';
import { Phone, Mail, MessageCircle } from 'lucide-react';
import Header from '../components/Header';
import Footer from '../components/Footer';

interface ContactPerson {
  name: string;
  role: string;
  phone: string;
  whatsappLink: string;
  description: string;
}

const contactTeam: ContactPerson[] = [
  {
    name: 'Walid',
    role: 'مسؤول المشروع',
    phone: '+212 646 610 766',
    whatsappLink: 'https://wa.me/212646610766',
    description: 'الإدارة العامة وتنسيق مشروع SHM',
  },
  {
    name: 'Adnane',
    role: 'التطوير والمشاكل والشكاوى',
    phone: '+212 675 202 336',
    whatsappLink: 'https://wa.me/212675202336',
    description: 'المساعدة التقنية وحل المشاكل ودعم المستخدمين',
  },
];

export default function Contact() {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="flex flex-col min-h-screen bg-gray-50">
      <Header onMenuClick={() => setSidebarOpen(!sidebarOpen)} userName="Chef Principal" />

      <main className="flex-1 container mx-auto px-4 py-12 max-w-4xl">
        {/* Header */}
        <div className="mb-12">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">اتصل بنا</h1>
          <p className="text-xl text-gray-600">
            تواصل مع فريقنا لأي سؤال أو مساعدة
          </p>
        </div>

        {/* Contact Methods */}
        <div className="bg-white rounded-lg shadow-md p-8 mb-12">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">كيف تتواصلون معنا؟</h2>
          <div className="space-y-4 text-gray-700">
            <p>
              يمكنكم التواصل معنا عبر واتساب للحصول على دعم سريع ومباشر. اختاروا جهة الاتصال
              المناسبة حسب سؤالكم:
            </p>
            <ul className="list-disc list-inside space-y-2 text-gray-600">
              <li>
                <strong>مسؤول المشروع:</strong> التنسيق العام والأسئلة الاستراتيجية
              </li>
              <li>
                <strong>التطوير:</strong> المشاكل التقنية والأخطاء واقتراحات التحسين
              </li>
            </ul>
          </div>
        </div>

        {/* Team Section */}
        <div className="mb-12">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">فريقنا</h2>
          <div className="space-y-4">
            {contactTeam.map((contact, idx) => (
              <div
                key={idx}
                className="bg-white rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow"
              >
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
                  {/* Info */}
                  <div className="md:col-span-2">
                    <h3 className="text-xl font-bold text-gray-900 mb-1">
                      {contact.name}
                    </h3>
                    <p className="text-shm-red font-semibold text-sm mb-2">
                      {contact.role}
                    </p>
                    <p className="text-gray-600 mb-4">
                      {contact.description}
                    </p>
                    <div className="flex items-center gap-2 text-gray-700">
                      <Phone size={18} className="text-shm-red" />
                      <span className="font-semibold">{contact.phone}</span>
                    </div>
                  </div>

                  {/* Contact Buttons */}
                  <div className="flex flex-col gap-3">
                    <a
                      href={contact.whatsappLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
                    >
                      <MessageCircle size={20} />
                      WhatsApp
                    </a>
                    <a
                      href={`tel:${contact.phone.replace(/\s/g, '')}`}
                      className="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-3 px-4 rounded-lg transition-colors"
                    >
                      <Phone size={20} />
                      اتصال
                    </a>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* FAQ Section */}
        <div className="bg-white rounded-lg shadow-md p-8">
          <h2 className="text-2xl font-bold text-gray-900 mb-6">الأسئلة الشائعة</h2>
          <div className="space-y-6">
            {[
              {
                q: "ما أفضل طريقة للتواصل معنا؟",
                a: "واتساب هو الوسيلة الأسرع. ستتلقون ردًا سريعًا من فريقنا.",
              },
              {
                q: "ما هي أوقات التوفر؟",
                a: "فريقنا متاح خلال ساعات العمل الرسمية. يمكنكم ترك رسالة وسنرد في أقرب وقت ممكن.",
              },
              {
                q: "أين يمكنني الإبلاغ عن خلل أو مشكلة؟",
                a: "تواصلوا مع Adnane مباشرة عبر واتساب مع وصف مفصل للمشكلة.",
              },
              {
                q: "كيف يمكنني اقتراح ميزة جديدة؟",
                a: "يمكنكم استخدام صندوق الأفكار في البوابة أو التواصل مباشرة مع Walid باقتراحكم.",
              },
            ].map((item, idx) => (
              <div key={idx}>
                <h3 className="font-semibold text-gray-900 mb-2">
                  {item.q}
                </h3>
                <p className="text-gray-600">
                  {item.a}
                </p>
              </div>
            ))}
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
