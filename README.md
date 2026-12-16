# Apartment Booking API — NestJS + PostgreSQL + Prisma

[![CI/CD](https://github.com/AbdAlrahmanAlsaadi/apartment-booking-nestjs/actions/workflows/ci-cd.yml/badge.svg)](https://github.com/AbdAlrahmanAlsaadi/apartment-booking-nestjs/actions/workflows/ci-cd.yml)

Backend احترافي لتطبيق حجز الشقق السكنية، مبني بـ **NestJS + TypeScript + PostgreSQL + Prisma ORM**.

المشروع منظم حسب الـFeatures، وكل Feature لها مجلدها الخاص الذي يحتوي الـController والـService والـRepository والـModule وملفات DTO الخاصة بها. طبقة الـRepository هي الوحيدة التي تتعامل مع قاعدة البيانات عبر Prisma؛ الـServices تحتوي قواعد العمل والصلاحيات والإشعارات ولا تستورد Prisma مباشرة.

## الميزات

- تسجيل المستأجر وصاحب الشقة برقم الهاتف مع الصورة الشخصية وصورة الهوية وتاريخ الميلاد.
- موافقة مدير النظام Admin قبل السماح بتسجيل الدخول.
- تسجيل دخول وخروج آمن باستخدام Access Token وRefresh Token.
- إدارة الشقق وتصفحها وفلترتها حسب المحافظة والمدينة والسعر والمواصفات والتوفر.
- الحجز بدون تعارض في التواريخ، مع موافقة صاحب الشقة على الحجز والتعديل.
- إلغاء الحجز وتعديله وعرض الحجوزات الحالية والسابقة والملغية.
- تقييم الشقق بعد انتهاء الإقامة.
- إشعارات داخل التطبيق عند تغير حالة الحجز، مع إشعارات Push عبر Firebase Cloud Messaging عند ضبط مفاتيح Firebase وتسجيل Device Token من تطبيق الموبايل.
- رسائل بين المستأجر وصاحب الشقة.
- المفضلة والحجز انطلاقاً من شقة مفضلة.
- حفظ تفضيلات اللغة العربية/الإنكليزية والوضع الفاتح/الداكن.
- لوحة Admin ويب لقبول أو رفض أو حذف المستخدمين.
- PostgreSQL مع Prisma Schema وMigrations وSeeder شامل.
- توثيق Swagger وOpenAPI وPostman.
- اختبارات Unit وE2E على PostgreSQL.

> هذا المشروع هو **Backend فقط**، ولا يتضمن تطبيق موبايل. لوحة Admin هي صفحة ويب خفيفة يقدّمها نفس خادم NestJS.

---

## بنية المشروع

```text
apartment-booking-nestjs/
├── prisma/
│   ├── schema.prisma              # نماذج وعلاقات قاعدة البيانات
│   ├── seed.ts                    # Seeder شامل لكل البيانات
│   └── migrations/                # Prisma Migrations
├── prisma.config.ts               # إعداد Prisma ومسار الـSeeder
├── docker-compose.yml             # تشغيل PostgreSQL محلياً
├── public/
│   └── admin.html                 # لوحة Admin
├── docs/
│   ├── API.md
│   └── openapi.json
├── src/
│   ├── common/
│   │   ├── decorators/            # CurrentUser وRoles
│   │   ├── guards/                # JWT وRoles Guards
│   │   └── utils/                 # التواريخ والترقيم والرفع والعرض
│   ├── config/
│   │   └── env.ts                 # تحقق مركزي من متغيرات البيئة
│   ├── database/
│   │   ├── prisma.module.ts
│   │   └── prisma.service.ts
│   ├── features/
│   │   ├── admin/                 # controller + service + repository + module + dto
│   │   ├── apartments/
│   │   ├── auth/
│   │   ├── bookings/
│   │   ├── favorites/
│   │   ├── health/
│   │   ├── messages/
│   │   ├── notifications/
│   │   ├── reviews/
│   │   └── users/
│   ├── app.module.ts
│   └── main.ts
├── test/
│   └── app.e2e-spec.ts
├── .env.example
├── package.json
├── README.md
└── REPORT.md
```

كل مجلد داخل `src/features` يمثل Feature مستقلة. مثال:

```text
src/features/bookings/
├── bookings.controller.ts
├── bookings.service.ts
├── bookings.repository.ts
├── booking.errors.ts
├── bookings.module.ts
└── dto/
    └── booking.dto.ts
```

### طبقة Repository

كل Feature تلمس قاعدة البيانات لها Repository خاص بها داخل مجلدها (مثل `bookings.repository.ts` و`apartments.repository.ts`)، وهو المكان الوحيد الذي يحتوي استعلامات Prisma الخاصة بها. أسماء دوال الـRepository تعبّر عن قصد المجال (مثل `createBookingAtomically` و`searchApartments`) وليست تمريراً عاماً للاستعلامات.

- الـServices لا تحقن `PrismaService` ولا تستخدم Prisma Client مباشرة؛ تبقى مسؤولة عن التحقق وقرارات الصلاحيات والإشعارات وتحويل أخطاء المجال إلى أخطاء HTTP.
- إنشاء الحجز وطلب تعديله وقرار التعديل تتم داخل Repository ضمن Transaction واحدة مع PostgreSQL Advisory Lock لكل شقة، فيبقى فحص تعارض التواريخ والكتابة عملية ذرية.
- الاستثناء الوحيد المصدَّر بين الـFeatures هو `UsersRepository`، لأن `JwtAuthGuard` العام يحتاج تحميل حساب صاحب التوكن في أي Feature؛ لذلك `UsersModule` عام (Global).
- إعدادات البيئة تُقرأ وتُتحقق مركزياً في `src/config/env.ts`: عند `NODE_ENV=production` يرفض الخادم الإقلاع بدون `JWT_SECRET` حقيقي، و`CORS_ORIGINS` تحدد أصول المتصفحات المسموحة.

---

## المتطلبات

- Node.js 20 أو أحدث.
- npm.
- Docker Desktop لتشغيل PostgreSQL بسهولة، أو PostgreSQL مثبت محلياً.

## التشغيل في VS Code

افتح مجلد المشروع في VS Code، ثم من الطرفية:

```bash
npm install
cp .env.example .env
npm run db:up
npm run prisma:deploy
npm run seed
npm run start:dev
```

على Windows PowerShell، بدل أمر النسخ:

```powershell
Copy-Item .env.example .env
```

أو لتشغيل قاعدة البيانات والـMigrations والـSeeder بأمر واحد بعد نسخ `.env`:

```bash
npm run db:setup
npm run start:dev
```

بعد التشغيل:

| الخدمة | الرابط |
|---|---|
| API Base URL | `http://localhost:3000/api/v1` |
| Swagger API Docs | `http://localhost:3000/api/docs` |
| Admin Panel | `http://localhost:3000/admin` |
| Health Check | `http://localhost:3000/api/v1/health` |

## قاعدة البيانات

ملف `docker-compose.yml` يشغّل PostgreSQL بالإعدادات التالية:

```text
Database: apartment_booking
User: apartment_user
Password: apartment_password
Port: 5432
```

رابط الاتصال في `.env.example`:

```env
DATABASE_URL="postgresql://apartment_user:apartment_password@localhost:5432/apartment_booking?schema=public"
```

إذا كان PostgreSQL مثبتاً عندك بدون Docker، أنشئ قاعدة بيانات باسم `apartment_booking` وعدّل `DATABASE_URL` في `.env` حسب اسم المستخدم وكلمة المرور عندك.

## الـSeeder والحسابات التجريبية

أمر الـSeeder:

```bash
npm run seed
```

وهو نفسه:

```bash
npx prisma db seed
```

الـSeeder قابل لإعادة التشغيل دون تكرار البيانات الأساسية، وينشئ:

- مدير نظام Admin.
- صاحبي شقق.
- ثلاثة مستأجرين مقبولين.
- مستأجراً وصاحب شقة بانتظار موافقة Admin.
- مستأجراً مرفوضاً مع سبب الرفض.
- 8 شقق في محافظات مختلفة.
- 7 حجوزات بحالات مختلفة: مكتمل، مقبول، بانتظار صاحب الشقة، بانتظار تعديل، ملغي، ومرفوض.
- تقييمين.
- 5 عناصر مفضلة.
- 4 رسائل.
- 9 إشعارات.

كلمة المرور لجميع الحسابات:

```text
Password123!
```

| الدور | رقم الهاتف |
|---|---|
| Admin / مدير النظام | `+963900000001` |
| Owner 1 / صاحب شقة | `+963900000002` |
| Tenant 1 / مستأجر | `+963900000003` |
| Tenant بانتظار موافقة Admin | `+963900000004` |
| Owner 2 / صاحبة شقة | `+963900000005` |
| Tenant 2 / مستأجر | `+963900000006` |
| Tenant 3 / مستأجرة | `+963900000007` |
| Owner بانتظار موافقة Admin | `+963900000008` |
| Tenant مرفوض | `+963900000009` |

## الأوامر المهمة

```bash
npm run db:up            # تشغيل PostgreSQL عبر Docker
npm run db:down          # إيقاف PostgreSQL
npm run db:setup         # تشغيل DB + Migrations + Seed
npm run prisma:generate  # توليد Prisma Client
npm run prisma:validate  # التحقق من Prisma Schema
npm run prisma:migrate   # إنشاء Migration جديدة أثناء التطوير
npm run prisma:deploy    # تطبيق Migrations الموجودة
npm run prisma:studio    # فتح Prisma Studio
npm run seed             # تشغيل الـSeeder
npm run start:dev        # تشغيل التطوير
npm run build            # بناء المشروع
npm run start:prod       # تشغيل النسخة المبنية
npm test                 # اختبارات الوحدة
npm run test:e2e         # اختبارات API الشاملة
```

لتشغيل اختبارات E2E، أنشئ قاعدة بيانات اختبار منفصلة باسم `apartment_booking_test` وطبّق عليها الـMigrations، ثم:

```bash
TEST_DATABASE_URL="postgresql://apartment_user:apartment_password@localhost:5432/apartment_booking_test?schema=public" npm run test:e2e
```

## التوثيق

- Swagger: `http://localhost:3000/api/docs`
- شرح الـAPIs: [`docs/API.md`](docs/API.md)
- OpenAPI: [`docs/openapi.json`](docs/openapi.json)
- تقرير العمل: [`REPORT.md`](REPORT.md)

## متغيرات البيئة

```env
PORT=3000
NODE_ENV=development
DATABASE_URL="postgresql://apartment_user:apartment_password@localhost:5432/apartment_booking?schema=public"
JWT_SECRET=change-this-to-a-long-random-secret
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
PRISMA_LOG=false
CORS_ORIGINS=
FIREBASE_PROJECT_ID=
FIREBASE_CLIENT_EMAIL=
FIREBASE_PRIVATE_KEY=
```

`CORS_ORIGINS` قائمة أصول مفصولة بفواصل (مثل `https://app.example.com,http://localhost:5173`). تركها فارغة في التطوير يسمح بأي أصل، وفي الإنتاج يمنع طلبات المتصفحات من أصول أخرى حتى تُضبط القائمة.

## إشعارات Push عبر Firebase (FCM)

الإشعارات داخل التطبيق محفوظة دائماً في قاعدة البيانات وهي مصدر الحقيقة. إشعارات Push إضافة اختيارية: إذا تُركت متغيرات `FIREBASE_*` فارغة يعمل النظام بالإشعارات الداخلية فقط، وإذا ضُبطت كلها يُرسل Push إلى أجهزة المستخدم المسجلة عند كل إشعار جديد. ضبط بعضها فقط يوقف إقلاع الخادم برسالة واضحة.

لتفعيل Push:

1. أنشئ مشروعاً في [Firebase Console](https://console.firebase.google.com/) وفعّل Cloud Messaging.
2. من **Project settings > Service accounts** اضغط **Generate new private key** ونزّل ملف JSON.
3. انسخ من الملف قيم `project_id` و`client_email` و`private_key` إلى `FIREBASE_PROJECT_ID` و`FIREBASE_CLIENT_EMAIL` و`FIREBASE_PRIVATE_KEY` في ملف `.env`، مع إبقاء المفتاح الخاص على سطر واحد بصيغة `\n`.
4. لا ترفع ملف JSON ولا ملف `.env` المعبأ إلى Git أبداً (أنماط ملفات حساب الخدمة مستثناة في `.gitignore`).
5. من تطبيق الموبايل، بعد تسجيل الدخول أرسل FCM Registration Token إلى `POST /api/v1/notifications/device-tokens` مع `platform` (`android` أو `ios` أو `web`)، واحذفه عند تسجيل الخروج بـ`DELETE` على نفس المسار.

التوكنات التي يبلّغ Firebase أنها غير صالحة تُحذف تلقائياً من قاعدة البيانات، وفشل إرسال Push لا يُفشل طلب الحجز أو أي طلب آخر أنشأ الإشعار.

## ملاحظات أمنية

- غيّر `JWT_SECRET` وكلمة مرور PostgreSQL قبل أي نشر حقيقي. مفاتيح Firebase الخاصة تبقى في `.env` على الخادم فقط ولا تُرفع إلى Git. عند `NODE_ENV=production` يرفض الخادم الإقلاع إذا كان `JWT_SECRET` مفقوداً أو بقيمته التجريبية.
- اضبط `CORS_ORIGINS` على أصول واجهتك فقط قبل النشر.
- صور الهوية تُحفظ في مجلد خاص ولا تُعرض عبر رابط عام؛ لا يصل إليها إلا صاحبها أو Admin.
- لا يخزّن المشروع أرقام بطاقات دفع كاملة. `paymentReference` مخصص لمرجع تحويل أو عملية دفع خارجية فقط.
- منع تعارض الحجوزات يتم داخل Prisma Transaction مع PostgreSQL Advisory Lock لكل شقة، لذلك يعمل حتى مع أكثر من نسخة Backend.

## النشر والـ CI/CD

المشروع جاهز للنشر المجاني على **Render** (Docker) مع قاعدة **Neon**
PostgreSQL، وخط CI/CD كامل عبر GitHub Actions: بناء واختبارات وحدة،
اختبارات E2E على PostgreSQL حقيقية، تحقق من صورة Docker، تحليل CodeQL،
تحديثات Dependabot أسبوعية، ونشر تلقائي إلى Render بعد نجاح كل شيء.
الـ Migrations تُطبق تلقائياً عند إقلاع الحاوية.

الدليل الكامل خطوة بخطوة في [DEPLOYMENT.md](DEPLOYMENT.md).
