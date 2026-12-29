# دمج لوحة الدفع في مشروع Next.js

    app/[locale]/payment/page.jsx          صفحة الزبون  (استبدل صفحة /ar/payment الحالية، واحتفظ بنسخة منها)
    app/[locale]/payment/admin/page.jsx    صفحة اللوحة  → /ar/payment/admin
    app/api/payment/[action]/route.js      الـ API
    components/payment/                    المكوّنات والتنسيق
    lib/payment/                           التخزين والجلسة والتنقية
    data/payment/wallets.json              بيانات الفروع والمحافظ (انسخها كما هي)
    public/payment/qrcode.js               مكتبة الباركود (بجانب صور /payment الحالية)


