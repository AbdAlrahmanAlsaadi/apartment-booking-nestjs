# توثيق APIs — Apartment Booking Backend

## معلومات عامة

- **Base URL:** `http://localhost:3000/api/v1`
- **قاعدة البيانات:** PostgreSQL عبر Prisma ORM.
- **Swagger UI:** `http://localhost:3000/api/docs`
- **OpenAPI JSON:** `docs/openapi.json` أو `http://localhost:3000/api/docs-json`
- **Content-Type:** `application/json`، باستثناء رفع الصور الذي يستخدم `multipart/form-data`.
- **المصادقة:** Bearer JWT في الترويسة:

```http
Authorization: Bearer <accessToken>
```

- الأدوار: `admin` و`owner` و`tenant`.
- حالات المستخدم: `pending` و`approved` و`rejected`.
- حالات الحجز: `pending_owner` و`approved` و`rejected` و`modification_pending` و`cancelled` و`completed`.
- التواريخ بصيغة `YYYY-MM-DD`. يوم المغادرة `checkOut` لا يُحسب ليلة إقامة، ويمكن لمستأجر جديد الحجز بدءاً من نفس اليوم.

## رموز الاستجابة الشائعة

| الرمز | المعنى |
|---:|---|
| 200 | نجاح طلب قراءة أو تعديل |
| 201 | تم إنشاء مورد جديد |
| 400 | بيانات غير صالحة أو عملية غير مسموحة في الحالة الحالية |
| 401 | لا يوجد Token صالح أو انتهت الجلسة |
| 403 | الدور لا يملك الصلاحية، أو الحساب بانتظار قبول Admin |
| 404 | المورد غير موجود |
| 409 | تعارض، مثل رقم هاتف مسجل أو تداخل تواريخ حجز |

---

## 1. الصحة العامة

| Method | Endpoint | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/health` | عام | فحص عمل الخادم |

## 2. المصادقة Auth

| Method | Endpoint | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/auth/register` | عام | تسجيل مستأجر أو صاحب شقة مع صورة شخصية وصورة هوية |
| POST | `/auth/login` | عام | تسجيل الدخول برقم الهاتف وكلمة المرور |
| POST | `/auth/refresh` | Refresh Token | تجديد Access Token وRefresh Token |
| POST | `/auth/logout` | مستخدم مقبول | تسجيل الخروج وإبطال الجلسة الحالية |
| GET | `/auth/me` | مستخدم مقبول | بيانات المستخدم الحالي |

### تسجيل مستخدم جديد

يُرسل الطلب بصيغة `multipart/form-data` ويحتوي الحقول التالية:

| الحقل | النوع | إلزامي | ملاحظات |
|---|---|---:|---|
| `phone` | string | نعم | 9 إلى 15 رقماً، ويمكن أن يبدأ بـ`+` |
| `password` | string | نعم | 8 أحرف على الأقل |
| `firstName` | string | نعم | الاسم الأول |
| `lastName` | string | نعم | الاسم الأخير |
| `dateOfBirth` | string | نعم | `YYYY-MM-DD`، والعمر 18 سنة على الأقل |
| `role` | string | نعم | `tenant` أو `owner` |
| `language` | string | لا | `ar` أو `en` |
| `theme` | string | لا | `light` أو `dark` |
| `avatar` | file | نعم | JPEG أو PNG أو WebP، حتى 5MB |
| `identityImage` | file | نعم | صورة الهوية، تُحفظ بشكل خاص |

بعد التسجيل تكون الحالة `pending`، ولا يستطيع المستخدم تسجيل الدخول قبل قبول Admin.

### تسجيل الدخول

```json
{
  "phone": "+963900000003",
  "password": "Password123!"
}
```

الاستجابة تتضمن `accessToken` و`refreshToken` وبيانات المستخدم. مدة Access Token الافتراضية 15 دقيقة، وRefresh Token سبعة أيام مع تدويره عند كل تجديد.

---

## 3. المستخدم والتفضيلات Users

| Method | Endpoint | الصلاحية | الوصف |
|---|---|---|---|
| PATCH | `/users/me` | مستخدم مقبول | تعديل الاسم أو تاريخ الميلاد |
| PATCH | `/users/me/preferences` | مستخدم مقبول | حفظ اللغة والوضع الفاتح/الداكن |
| POST | `/users/me/avatar` | مستخدم مقبول | تغيير الصورة الشخصية |
| GET | `/users/me/identity-image` | صاحب الحساب | عرض صورة الهوية الخاصة بالمستخدم |

مثال تفضيلات الواجهة:

```json
{
  "language": "ar",
  "theme": "dark"
}
```

تعيد الاستجابة أيضاً `direction` بقيمة `rtl` للعربية أو `ltr` للإنكليزية لتستخدمها واجهة الموبايل أو الويب.

## 4. مدير النظام Admin

جميع هذه الـEndpoints تتطلب دور `admin`.

| Method | Endpoint | الوصف |
|---|---|---|
| GET | `/admin/stats` | إحصاءات المستخدمين والشقق والحجوزات |
| GET | `/admin/users` | قائمة المستخدمين مع بحث وفلترة وترقيم صفحات |
| GET | `/admin/users/{id}` | تفاصيل مستخدم |
| GET | `/admin/users/{id}/identity-image` | عرض صورة هوية المستخدم للمراجعة |
| PATCH | `/admin/users/{id}/approve` | قبول طلب التسجيل |
| PATCH | `/admin/users/{id}/reject` | رفض طلب التسجيل مع سبب اختياري |
| DELETE | `/admin/users/{id}` | حذف المستخدم من التطبيق وإبطال جلسته |

معاملات قائمة المستخدمين:

```text
?status=pending&role=tenant&search=ليان&page=1&limit=20
```

---

## 5. الشقق Apartments

| Method | Endpoint | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/apartments` | مستخدم مقبول | تصفح الشقق والبحث والفلترة |
| GET | `/apartments/{id}` | مستخدم مقبول | تفاصيل شقة ومواصفاتها وصاحبها |
| GET | `/apartments/mine` | Owner | شقق صاحب الشقة الحالي |
| POST | `/apartments` | Owner | إضافة شقة |
| PATCH | `/apartments/{id}` | Owner صاحب الشقة | تعديل شقة |
| DELETE | `/apartments/{id}` | Owner صاحب الشقة | إزالة الشقة من العرض العام |
| POST | `/apartments/{id}/images` | Owner صاحب الشقة | رفع حتى 8 صور إضافية |

### معاملات الفلترة

| Parameter | الوصف |
|---|---|
| `governorate` | المحافظة |
| `city` | المدينة |
| `search` | بحث في العنوان والوصف والعنوان والمدينة |
| `minPrice` / `maxPrice` | نطاق سعر الليلة |
| `rooms` | الحد الأدنى لعدد الغرف |
| `bathrooms` | الحد الأدنى لعدد الحمامات |
| `guests` | عدد الضيوف المطلوب استيعابه |
| `minArea` | الحد الأدنى للمساحة بالمتر المربع |
| `minRating` | الحد الأدنى لمتوسط التقييم |
| `amenities` | مرافق مفصولة بفواصل، مثل `wifi,parking,kitchen` |
| `checkIn` / `checkOut` | عرض الشقق المتاحة في الفترة فقط |
| `sort` | `newest` أو `price_asc` أو `price_desc` أو `rating_desc` |
| `page` / `limit` | ترقيم الصفحات |

مثال:

```http
GET /api/v1/apartments?governorate=دمشق&city=دمشق&maxPrice=500000&rooms=3&amenities=wifi,parking&checkIn=2027-01-10&checkOut=2027-01-13
```

### إنشاء شقة

```json
{
  "title": "شقة حديثة في المزة",
  "description": "شقة مشمسة قريبة من الخدمات ومناسبة للعائلات.",
  "governorate": "دمشق",
  "city": "دمشق",
  "address": "المزة، شارع الجلاء",
  "latitude": 33.5035,
  "longitude": 36.254,
  "pricePerNight": 450000,
  "currency": "SYP",
  "rooms": 3,
  "bathrooms": 2,
  "beds": 4,
  "maxGuests": 6,
  "areaSqm": 145,
  "amenities": ["wifi", "parking", "air_conditioning", "kitchen"],
  "images": ["https://example.com/apartment.jpg"],
  "houseRules": "ممنوع التدخين داخل الشقة"
}
```

---

## 6. الحجوزات Bookings

| Method | Endpoint | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/bookings` | Tenant | إنشاء طلب حجز |
| GET | `/bookings/mine` | Tenant | حجوزات المستأجر الحالية والسابقة والملغية |
| GET | `/bookings/owner` | Owner | طلبات وحجوزات شقق صاحب الشقة |
| GET | `/bookings/{id}` | Tenant/Owner/Admin مرتبط بالحجز | تفاصيل حجز |
| PATCH | `/bookings/{id}/cancel` | Tenant أو Owner مرتبط بالحجز | إلغاء الحجز |
| PATCH | `/bookings/{id}/modify` | Tenant صاحب الحجز | طلب تعديل التواريخ أو عدد الضيوف |
| PATCH | `/bookings/{id}/approve` | Owner | قبول طلب الحجز |
| PATCH | `/bookings/{id}/reject` | Owner | رفض طلب الحجز |
| PATCH | `/bookings/{id}/modification/approve` | Owner | قبول تعديل الحجز |
| PATCH | `/bookings/{id}/approve-modification` | Owner | قبول تعديل الحجز (مسار بديل متوافق) |
| PATCH | `/bookings/{id}/modification/reject` | Owner | رفض تعديل الحجز |
| PATCH | `/bookings/{id}/reject-modification` | Owner | رفض تعديل الحجز (مسار بديل متوافق) |

### إنشاء حجز

```json
{
  "apartmentId": "APARTMENT_UUID",
  "checkIn": "2027-01-10",
  "checkOut": "2027-01-13",
  "guests": 3,
  "guestAddress": "دمشق، سوريا",
  "guestLatitude": 33.5138,
  "guestLongitude": 36.2765,
  "paymentMethod": "bank_transfer",
  "paymentReference": "TRANSFER-REFERENCE-001",
  "notes": "الوصول مساءً"
}
```

قيم `paymentMethod` المسموحة: `cash` و`card` و`bank_transfer`.

> لا ترسل رقم بطاقة كاملاً في `paymentReference`. هذا الحقل مخصص لمرجع عملية دفع أو تحويل فقط.

يتحقق الخادم من:

- أن الشقة موجودة وفعّالة.
- أن تاريخ الوصول ليس في الماضي.
- أن تاريخ المغادرة بعد تاريخ الوصول.
- أن عدد الضيوف لا يتجاوز سعة الشقة.
- عدم تداخل الفترة مع حجز معلّق أو مقبول أو قيد تعديل لنفس الشقة.

تكون الحالة الأولية `pending_owner`. لا يصبح الحجز مؤكداً إلا بعد قبول صاحب الشقة.

### فلترة حجوزات المستأجر

```text
GET /bookings/mine?period=upcoming
GET /bookings/mine?period=past
GET /bookings/mine?period=cancelled
GET /bookings/mine?status=approved&page=1&limit=20
```

بدون فلترة، تعيد القائمة جميع حجوزات المستأجر بما فيها الملغية.

### تعديل الحجز

```json
{
  "checkIn": "2027-01-15",
  "checkOut": "2027-01-18",
  "guests": 4
}
```

ينتقل الحجز إلى `modification_pending`، ولا تتغير التواريخ الفعلية إلا بعد قبول صاحب الشقة.

---

## 7. التقييمات Reviews

| Method | Endpoint | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/reviews` | Tenant | تقييم حجز مكتمل مرة واحدة |
| GET | `/reviews/apartment/{apartmentId}` | مستخدم مقبول | تقييمات شقة |

```json
{
  "bookingId": "BOOKING_UUID",
  "rating": 5,
  "comment": "الشقة نظيفة والموقع ممتاز"
}
```

لا يمكن التقييم قبل انتهاء الإقامة، ولا يمكن تقييم الحجز نفسه مرتين. يحدّث الخادم `averageRating` و`reviewCount` في الشقة تلقائياً.

## 8. المفضلة Favorites

| Method | Endpoint | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/favorites` | Tenant | قائمة الشقق المفضلة مع تفاصيلها |
| POST | `/favorites/{apartmentId}` | Tenant | إضافة شقة إلى المفضلة |
| DELETE | `/favorites/{apartmentId}` | Tenant | إزالة شقة من المفضلة |

للحجز من المفضلة، تأخذ الواجهة `apartment.id` من قائمة المفضلة وترسله إلى `POST /bookings` بنفس طريقة الحجز العادية.

## 9. الإشعارات Notifications

| Method | Endpoint | الصلاحية | الوصف |
|---|---|---|---|
| GET | `/notifications` | مستخدم مقبول | قائمة الإشعارات مع ترقيم الصفحات |
| GET | `/notifications/unread-count` | مستخدم مقبول | عدد الإشعارات غير المقروءة |
| PATCH | `/notifications/{id}/read` | صاحب الإشعار | تعليم إشعار كمقروء |
| PATCH | `/notifications/read-all` | مستخدم مقبول | تعليم كل الإشعارات كمقروءة |
| POST | `/notifications/device-tokens` | مستخدم مقبول | تسجيل/تحديث FCM Device Token للجهاز الحالي |
| DELETE | `/notifications/device-tokens` | مستخدم مقبول | حذف FCM Device Token (عند تسجيل الخروج مثلاً) |

تُنشأ إشعارات عند قبول أو رفض التسجيل، وإنشاء الحجز، وقبوله أو رفضه أو إلغائه، وطلب تعديله أو قبول التعديل أو رفضه، ووصول رسالة، وإضافة تقييم.

هذه إشعارات داخل التطبيق محفوظة في قاعدة البيانات وهي مصدر الحقيقة. إضافة إلى ذلك، عند ضبط متغيرات `FIREBASE_*` في الخادم يُرسل Push عبر Firebase Cloud Messaging إلى كل أجهزة المستخدم المسجلة، مع بيانات `type` و`notificationId` و`relatedId` لفتح الشاشة المناسبة في التطبيق. فشل الـPush لا يُفشل الطلب الذي أنشأ الإشعار، والتوكنات غير الصالحة تُحذف تلقائياً.

تسجيل جهاز للإشعارات:

```json
POST /api/v1/notifications/device-tokens
{ "token": "FCM_REGISTRATION_TOKEN", "platform": "android" }
```

`platform` واحدة من `android` أو `ios` أو `web`. إذا سُجّل نفس التوكن لحساب آخر لاحقاً (تبديل حساب على نفس الجهاز) تُعاد نسبته للحساب الجديد. الحذف يكون بـ`DELETE` على نفس المسار مع `{ "token": "..." }` في جسم الطلب.

## 10. الرسائل Messages

| Method | Endpoint | الصلاحية | الوصف |
|---|---|---|---|
| POST | `/messages` | مستخدم مقبول | إرسال رسالة إلى مستخدم آخر |
| GET | `/messages/conversations` | مستخدم مقبول | قائمة المحادثات وآخر رسالة وعدد غير المقروء |
| GET | `/messages/with/{userId}` | مستخدم مقبول | سجل المحادثة مع مستخدم، ويعلّم رسائله كمقروءة |

```json
{
  "receiverId": "OWNER_UUID",
  "apartmentId": "APARTMENT_UUID",
  "body": "مرحباً، هل الشقة متاحة في نهاية الأسبوع؟"
}
```

حقل `apartmentId` اختياري ويربط المحادثة بشقة محددة.

---

## ترقيم الصفحات

الاستجابات المرقّمة تأتي بالشكل التالي:

```json
{
  "data": [],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 0,
    "totalPages": 1
  }
}
```

## ترتيب تجربة سريع في Swagger

1. سجّل دخول Admin من `POST /auth/login`.
2. انسخ `accessToken` واضغط **Authorize** في Swagger.
3. راجع المستخدمين المعلّقين من `GET /admin/users?status=pending`.
4. اقبل مستخدماً من `PATCH /admin/users/{id}/approve`.
5. سجّل دخول Owner وأنشئ شقة.
6. سجّل دخول Tenant، صفِّ الشقق، ثم أنشئ حجزاً.
7. سجّل دخول Owner واقبل الحجز.
8. تحقق من إشعارات Tenant ومن قائمة حجوزاته.
