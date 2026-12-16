# النشر على استضافة مجانية — Render + Neon + GitHub Actions (CI/CD)

هذا الدليل يشرح كيف يُنشر المشروع مجاناً بشكل تلقائي وآمن، وكيف تعمل خطوط
الـ CI/CD، وما هي حدود الخطة المجانية بصراحة.

## المعمارية

```text
المطوّر يدفع كوداً إلى GitHub (فرع main)
        │
        ▼
GitHub Actions — CI
  ├─ Build + Unit Tests
  ├─ E2E Tests على PostgreSQL حقيقية (Service Container)
  ├─ Docker Image Build (تحقق من الـ Dockerfile)
  └─ CodeQL (تحليل أمني ثابت) + Dependabot (تحديثات أسبوعية)
        │  عند نجاح كل شيء فقط
        ▼
GitHub Actions — CD
  └─ استدعاء Render Deploy Hook ثم Smoke Test على /api/v1/health
        │
        ▼
Render (Web Service مجاني، Docker)          Neon (PostgreSQL مجانية)
  ├─ الحاوية تطبّق Prisma Migrations          └─ قاعدة البيانات الفعلية
  │  تلقائياً عند الإقلاع (migrate deploy)       (اتصال مجمّع Pooled + SSL)
  └─ NestJS API + لوحة Admin + Swagger
        │
        ▼
Firebase Cloud Messaging (اختياري) — إشعارات Push عند ضبط مفاتيحه
```

لماذا Neon وليس PostgreSQL من Render؟ لأن قاعدة Render المجانية **تنتهي
بعد 30 يوماً**، بينما خطة Neon المجانية دائمة (مع حدود موضحة أسفل الدليل).

## الخطوة 1: إنشاء قاعدة البيانات على Neon

1. أنشئ حساباً على [neon.tech](https://neon.tech) وأنشئ مشروعاً جديداً
   (اختر منطقة قريبة، مثلاً Frankfurt / EU Central).
2. من صفحة المشروع انسخ **Connection String** بصيغة **Pooled**
   (التي تحتوي `-pooler` في اسم المضيف)، وتأكد أنها تنتهي بـ
   `?sslmode=require`. شكلها تقريباً:

   ```text
   postgresql://USER:PASSWORD@ep-xxxx-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require
   ```

3. احتفظ بها سراً؛ ستضعها في Render في الخطوة التالية، ولا تضعها أبداً
   في الكود أو في GitHub.

## الخطوة 2: إنشاء الخدمة على Render من الـ Blueprint

1. أنشئ حساباً على [render.com](https://render.com) واربطه بحساب GitHub.
2. اختر **New ← Blueprint** واختر مستودع
   `AbdAlrahmanAlsaadi/apartment-booking-nestjs`.
   سيقرأ Render ملف `render.yaml` وينشئ Web Service مجانية تعمل بـ Docker
   في منطقة Frankfurt مع Health Check على `/api/v1/health`.
3. عند الطلب، عبّئ متغيرات البيئة السرية:

   | المتغير | القيمة |
   | --- | --- |
   | `DATABASE_URL` | رابط Neon المجمّع من الخطوة 1 |
   | `JWT_SECRET` | قيمة عشوائية طويلة (مثلاً ناتج `openssl rand -hex 32`) |
   | `CORS_ORIGINS` | نطاقات المتصفح المسموحة مفصولة بفواصل، أو اتركها فارغة مؤقتاً |
   | `FIREBASE_PROJECT_ID` | اختياري — لتفعيل إشعارات Push |
   | `FIREBASE_CLIENT_EMAIL` | اختياري |
   | `FIREBASE_PRIVATE_KEY` | اختياري — مع إبقاء `\n` كما هي في سطر واحد |

   ملاحظة: التطبيق **يرفض الإقلاع في الإنتاج** إذا كان `JWT_SECRET`
   مفقوداً أو قيمة تجريبية، وهذا مقصود لحمايتك.
4. أكمل الإنشاء وانتظر أول نشر. عند إقلاع الحاوية يُنفَّذ تلقائياً
   `prisma migrate deploy` ثم يبدأ الخادم، فتُنشأ الجداول على Neon
   دون أي خطوة يدوية.
5. من صفحة الخدمة في Render انسخ:
   - **رابط الخدمة** مثل `https://apartment-booking-api.onrender.com`
   - **Deploy Hook URL** من Settings ← Deploy Hook.

## الخطوة 3: ربط الـ CD في GitHub Actions

النشر التلقائي من Render نفسه معطّل عمداً (`autoDeploy: false`) حتى لا
يُنشر أي كود قبل نجاح الاختبارات. بدلاً من ذلك يستدعي GitHub Actions
الـ Deploy Hook بعد نجاح CI.

في مستودع GitHub اذهب إلى **Settings ← Secrets and variables ← Actions**:

1. في تبويب **Secrets** أضف سراً جديداً:
   - الاسم: `RENDER_DEPLOY_HOOK_URL`
   - القيمة: رابط الـ Deploy Hook الذي نسخته من Render.
2. في تبويب **Variables** أضف متغيراً:
   - الاسم: `RENDER_SERVICE_URL`
   - القيمة: رابط الخدمة، مثل `https://apartment-booking-api.onrender.com`

قبل إضافة السر، وظيفة النشر في الـ Workflow **تحذّر وتتخطى** بدل أن
تفشل، حتى يبقى المستودع أخضر أثناء الإعداد.

بعد ذلك يصبح التدفق كاملاً تلقائياً: كل دفع إلى `main` ← اختبارات ←
نشر على Render ← Smoke Test يتحقق من `/api/v1/health`.

## زرع البيانات التجريبية في الإنتاج (مرة واحدة، بحذر)

الـ Seeder ينشئ حسابات تجريبية معروفة كلمة السر (مدير/مالك/مستأجر)
وبيانات عرض. شغّله مرة واحدة فقط من جهازك المحلي باتجاه قاعدة Neon:

```bash
DATABASE_URL="رابط-Neon-المجمّع" npm run seed
```

> ⚠️ تحذير: الحسابات التجريبية صالحة للعرض والتجربة فقط. قبل أي استخدام
> حقيقي غيّر كلمات سرها أو احذفها، ولا تستخدم كلمات السر التجريبية في
> أي حساب شخصي.

## حدود الخطة المجانية (بصراحة)

- **Render Free**: الخدمة تنام بعد ~15 دقيقة دون طلبات، وأول طلب بعد
  النوم قد يستغرق قرابة دقيقة للاستيقاظ. الذاكرة 512MB. نظام الملفات
  **مؤقت (Ephemeral)**: الصور المرفوعة (صور الهوية/الشقق) تُفقد عند
  إعادة النشر أو إعادة التشغيل — للإنتاج الحقيقي انقل الرفع إلى تخزين
  خارجي مثل S3 أو Cloudinary.
- **Neon Free**: مساحة تخزين ~1GB، والقاعدة تنام عند الخمول وتستيقظ
  عند أول اتصال (تأخير بسيط). مناسبة للعرض والمشاريع الصغيرة.
- لا يوجد نطاق مخصص أو شهادة خاصة على الخطة المجانية؛ تحصل على نطاق
  فرعي `*.onrender.com` مع HTTPS جاهز.

## التراجع (Rollback) والمراقبة

- **التراجع**: من لوحة Render ← الخدمة ← Deploys، اختر نشراً سابقاً
  ناجحاً واضغط **Rollback**. انتبه أن التراجع بالكود لا يتراجع
  بالـ Migrations؛ صمّم تغييرات قاعدة البيانات لتكون متوافقة رجعياً.
- **السجلات**: Render ← الخدمة ← Logs تعرض سجلات الإقلاع والـ
  Migrations وأخطاء التشغيل. سجلات GitHub Actions تعرض نتائج CI/CD
  وخطوة الـ Smoke Test.
- **الصحة**: `GET /api/v1/health` يتحقق من الخادم وقاعدة البيانات،
  ويستخدمه Render والـ Smoke Test وDocker Healthcheck.

## قواعد الأسرار

- لا تُرفع أي أسرار إلى GitHub أبداً: لا `.env`، لا ملف مفاتيح
  Firebase، لا روابط Deploy Hook. الـ `.gitignore` و`.dockerignore`
  مهيآن لحجبها، لكن المسؤولية الأخيرة عليك.
- الأسرار تعيش في مكانين فقط: متغيرات بيئة Render، وأسرار GitHub
  Actions.
- إذا تسرّب سرّ ما، غيّره فوراً من مصدره (Neon/Render/Firebase) ثم
  حدّث قيمته في المكانين أعلاه.
