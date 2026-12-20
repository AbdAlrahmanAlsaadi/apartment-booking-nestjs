# لوحة تحكم الأدمن — حجز الشقق

داشبورد React + TypeScript + Vite بمعمارية Feature-Based، عربي RTL، مربوط بـ API مشروع حجز الشقق.

## التشغيل المحلي

```bash
npm install
npm run dev
```

يفتح على `http://127.0.0.1:5173` ويستخدم Vite proxy للوصول إلى الـ API المنشور (لتفادي قيود CORS بالإنتاج أثناء التطوير).

## البناء

```bash
npm run build
```

## النشر

عند النشر على دومين مستقل: اضبط `VITE_API_BASE_URL` على عنوان الـ API مع `/api/v1`، وأضف دومين الداشبورد إلى `CORS_ORIGINS` في خدمة الباك إند. البديل: تقديم الداشبورد من نفس خدمة Nest فيختفي CORS.

## التنظيم

`src/features/<feature>/` لكل قسم (auth, dashboard, users, apartments, bookings, reviews, notifications, settings) وفيه `api.ts` و`hooks.ts` والصفحة، و`src/shared/` للمكوّنات وعميل الـ API المشترك.
