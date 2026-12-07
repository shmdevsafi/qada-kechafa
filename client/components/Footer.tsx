export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="bg-black text-white py-12 mt-auto">
      <div className="container mx-auto px-4">
        {/* Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
          {/* About */}
          <div>
            <h3 className="text-lg font-bold mb-4">📋 SHM</h3>
            <p className="text-gray-400 text-sm">
              منصة إدارة وإشراف لقادة الكشافة الحسنية المغربية.
            </p>
          </div>

          {/* Info */}
          <div>
            <h3 className="text-lg font-bold mb-4">ℹ️ معلومات</h3>
            <p className="text-sm text-gray-400">
              <span className="block">بوابة الإصدار 1.0</span>
              <span className="block">{currentYear} © SHM</span>
              <span className="block text-xs mt-2">جميع الحقوق محفوظة</span>
              <span className="block text-xs mt-2">من إنشاء ADNANE BELKHADIR لصالح الكشافة الحسنية المغربية.</span>
              <span className="block text-xs mt-2" dir="rtl">تم تطوير هذه المنصة من قبل عدنان بلخدير، رئيس خلية المشاريع بفوج عمر الفاروق، مجموعة الأمل، فرع آسفي، الجمعية الكشفية الحسنية المغربية، لصالح فوج عمر الفاروق.</span>
            </p>
          </div>
        </div>

        {/* Copyright */}
        <div className="border-t border-gray-800 pt-8 text-center">
          <p className="text-gray-400 text-sm">
            &copy; {currentYear} بوابة القادة SHM. جميع الحقوق محفوظة.
          </p>
          <p className="text-gray-500 text-xs mt-2">
            منصة إدارة الفرق والإشراف على الأعضاء
          </p>
        </div>
      </div>
    </footer>
  );
}
