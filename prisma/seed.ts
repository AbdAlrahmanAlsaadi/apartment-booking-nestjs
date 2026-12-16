import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  BookingStatus,
  DevicePlatform,
  PrismaClient,
  UserRole,
  UserStatus,
} from "@prisma/client";
import * as bcrypt from "bcryptjs";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run the seeder");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const PASSWORD = "Password123!";

function dateOffset(days: number): Date {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

function nights(checkIn: Date, checkOut: Date): number {
  return Math.round((checkOut.getTime() - checkIn.getTime()) / 86_400_000);
}

async function upsertUser(input: {
  phone: string;
  firstName: string;
  lastName: string;
  role: UserRole;
  status: UserStatus;
  dateOfBirth: string;
  language?: string;
  theme?: string;
  rejectionReason?: string;
}) {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  return prisma.user.upsert({
    where: { phone: input.phone },
    update: {
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      role: input.role,
      status: input.status,
      dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00.000Z`),
      language: input.language || "ar",
      theme: input.theme || "light",
      rejectionReason: input.rejectionReason ?? null,
      deletedAt: null,
    },
    create: {
      phone: input.phone,
      passwordHash,
      firstName: input.firstName,
      lastName: input.lastName,
      avatarUrl: null,
      identityImagePath: null,
      dateOfBirth: new Date(`${input.dateOfBirth}T00:00:00.000Z`),
      role: input.role,
      status: input.status,
      language: input.language || "ar",
      theme: input.theme || "light",
      rejectionReason: input.rejectionReason ?? null,
    },
  });
}

async function upsertApartment(ownerId: string, input: any) {
  const existing = await prisma.apartment.findFirst({
    where: { ownerId, title: input.title },
  });
  if (existing) {
    return prisma.apartment.update({
      where: { id: existing.id },
      data: { ...input, ownerId, isActive: true },
    });
  }
  return prisma.apartment.create({ data: { ...input, ownerId } });
}

async function upsertBooking(input: {
  tenantId: string;
  apartmentId: string;
  checkIn: Date;
  checkOut: Date;
  guests: number;
  status: BookingStatus;
  pricePerNight: number;
  paymentMethod: string;
  guestAddress: string;
  previousStatus?: BookingStatus;
  requestedCheckIn?: Date;
  requestedCheckOut?: Date;
  requestedGuests?: number;
  cancellationReason?: string;
  ownerDecisionReason?: string;
}) {
  const totalNights = nights(input.checkIn, input.checkOut);
  const data = {
    tenantId: input.tenantId,
    apartmentId: input.apartmentId,
    checkIn: input.checkIn,
    checkOut: input.checkOut,
    guests: input.guests,
    status: input.status,
    previousStatus: input.previousStatus ?? null,
    requestedCheckIn: input.requestedCheckIn ?? null,
    requestedCheckOut: input.requestedCheckOut ?? null,
    requestedGuests: input.requestedGuests ?? null,
    nights: totalNights,
    pricePerNight: input.pricePerNight,
    totalPrice: input.pricePerNight * totalNights,
    guestAddress: input.guestAddress,
    guestLatitude: 33.5138,
    guestLongitude: 36.2765,
    paymentMethod: input.paymentMethod,
    paymentReference:
      input.paymentMethod === "cash" ? null : "SEED-PAYMENT-REF",
    paymentStatus:
      input.status === BookingStatus.cancelled ||
      input.status === BookingStatus.rejected
        ? "not_required"
        : input.paymentMethod === "cash"
          ? "pay_on_arrival"
          : "pending_verification",
    notes: "Seed booking",
    cancellationReason: input.cancellationReason ?? null,
    ownerDecisionReason: input.ownerDecisionReason ?? null,
  };

  const existing = await prisma.booking.findFirst({
    where: {
      tenantId: input.tenantId,
      apartmentId: input.apartmentId,
      checkIn: input.checkIn,
    },
  });
  if (existing) {
    return prisma.booking.update({ where: { id: existing.id }, data });
  }
  return prisma.booking.create({ data });
}

async function createNotificationOnce(
  userId: string,
  type: string,
  title: string,
  body: string,
  relatedId?: string,
) {
  const existing = await prisma.notification.findFirst({
    where: { userId, type, title },
  });
  if (!existing) {
    await prisma.notification.create({
      data: { userId, type, title, body, relatedId: relatedId ?? null },
    });
  }
}

async function createMessageOnce(
  senderId: string,
  receiverId: string,
  body: string,
  apartmentId?: string,
) {
  const existing = await prisma.message.findFirst({
    where: { senderId, receiverId, body },
  });
  if (!existing) {
    await prisma.message.create({
      data: { senderId, receiverId, body, apartmentId: apartmentId ?? null },
    });
  }
}

async function main() {
  console.log("Seeding PostgreSQL database...");

  const admin = await upsertUser({
    phone: "+963900000001",
    firstName: "مدير",
    lastName: "النظام",
    role: UserRole.admin,
    status: UserStatus.approved,
    dateOfBirth: "1990-01-01",
  });

  const owner1 = await upsertUser({
    phone: "+963900000002",
    firstName: "أحمد",
    lastName: "الخليل",
    role: UserRole.owner,
    status: UserStatus.approved,
    dateOfBirth: "1988-05-12",
  });

  const owner2 = await upsertUser({
    phone: "+963900000005",
    firstName: "سارة",
    lastName: "حمدان",
    role: UserRole.owner,
    status: UserStatus.approved,
    dateOfBirth: "1992-09-20",
    theme: "dark",
  });

  const tenant1 = await upsertUser({
    phone: "+963900000003",
    firstName: "ليان",
    lastName: "منصور",
    role: UserRole.tenant,
    status: UserStatus.approved,
    dateOfBirth: "1998-03-15",
  });

  const tenant2 = await upsertUser({
    phone: "+963900000006",
    firstName: "عمر",
    lastName: "الشامي",
    role: UserRole.tenant,
    status: UserStatus.approved,
    dateOfBirth: "1996-11-02",
    language: "en",
  });

  const tenant3 = await upsertUser({
    phone: "+963900000007",
    firstName: "نور",
    lastName: "الحلبي",
    role: UserRole.tenant,
    status: UserStatus.approved,
    dateOfBirth: "2000-07-25",
  });

  const pendingTenant = await upsertUser({
    phone: "+963900000004",
    firstName: "كريم",
    lastName: "ناصر",
    role: UserRole.tenant,
    status: UserStatus.pending,
    dateOfBirth: "1999-01-10",
  });

  const pendingOwner = await upsertUser({
    phone: "+963900000008",
    firstName: "هبة",
    lastName: "العلي",
    role: UserRole.owner,
    status: UserStatus.pending,
    dateOfBirth: "1994-04-18",
  });

  const rejectedTenant = await upsertUser({
    phone: "+963900000009",
    firstName: "رامي",
    lastName: "سعيد",
    role: UserRole.tenant,
    status: UserStatus.rejected,
    dateOfBirth: "1997-06-30",
    rejectionReason: "صورة الهوية غير واضحة، يرجى إعادة التسجيل بصورة أوضح.",
  });

  const apartmentInputs = [
    {
      ownerId: owner1.id,
      title: "شقة حديثة في المزة",
      description:
        "شقة مفروشة بالكامل قريبة من الخدمات والجامعة، مناسبة للعائلات الصغيرة.",
      governorate: "دمشق",
      city: "دمشق",
      address: "المزة، شارع الجلاء",
      latitude: 33.5035,
      longitude: 36.2525,
      pricePerNight: 250000,
      rooms: 3,
      bathrooms: 2,
      beds: 4,
      maxGuests: 5,
      areaSqm: 120,
      amenities: ["wifi", "ac", "kitchen", "parking", "tv"],
    },
    {
      ownerId: owner1.id,
      title: "شقة عائلية في حلب الجديدة",
      description: "شقة واسعة ومشمسة مع صالة كبيرة ومطبخ مجهز.",
      governorate: "حلب",
      city: "حلب",
      address: "حلب الجديدة، جمعية الزهراء",
      latitude: 36.2167,
      longitude: 37.1167,
      pricePerNight: 180000,
      rooms: 4,
      bathrooms: 2,
      beds: 5,
      maxGuests: 7,
      areaSqm: 155,
      amenities: ["wifi", "ac", "kitchen", "washing_machine"],
    },
    {
      ownerId: owner2.id,
      title: "شقة بإطلالة بحرية في اللاذقية",
      description: "شقة هادئة بإطلالة على البحر وقريبة من الكورنيش الجنوبي.",
      governorate: "اللاذقية",
      city: "اللاذقية",
      address: "الكورنيش الجنوبي",
      latitude: 35.5167,
      longitude: 35.7833,
      pricePerNight: 320000,
      rooms: 2,
      bathrooms: 1,
      beds: 3,
      maxGuests: 4,
      areaSqm: 95,
      amenities: ["wifi", "ac", "sea_view", "balcony", "tv"],
    },
    {
      ownerId: owner2.id,
      title: "شقة اقتصادية في حمص",
      description: "شقة نظيفة ومريحة قريبة من السوق والمواصلات.",
      governorate: "حمص",
      city: "حمص",
      address: "الإنشاءات، قرب حديقة الشعب",
      latitude: 34.7333,
      longitude: 36.7167,
      pricePerNight: 120000,
      rooms: 2,
      bathrooms: 1,
      beds: 3,
      maxGuests: 4,
      areaSqm: 80,
      amenities: ["wifi", "kitchen", "tv"],
    },
    {
      ownerId: owner1.id,
      title: "شقة واسعة في جرمانا",
      description: "شقة مناسبة للعائلات الكبيرة مع موقف سيارة ومصعد.",
      governorate: "ريف دمشق",
      city: "جرمانا",
      address: "ساحة الرئيس",
      latitude: 33.4833,
      longitude: 36.35,
      pricePerNight: 200000,
      rooms: 4,
      bathrooms: 2,
      beds: 6,
      maxGuests: 8,
      areaSqm: 170,
      amenities: ["wifi", "ac", "kitchen", "parking", "elevator"],
    },
    {
      ownerId: owner2.id,
      title: "استوديو قريب من جامعة دمشق",
      description: "استوديو عملي للطلاب أو الموظفين، مفروش وجاهز للسكن.",
      governorate: "دمشق",
      city: "دمشق",
      address: "البرامكة، قرب الجامعة",
      latitude: 33.5,
      longitude: 36.2833,
      pricePerNight: 90000,
      rooms: 1,
      bathrooms: 1,
      beds: 2,
      maxGuests: 2,
      areaSqm: 45,
      amenities: ["wifi", "ac", "kitchen"],
    },
    {
      ownerId: owner1.id,
      title: "شقة جبلية في طرطوس",
      description: "شقة هادئة بإطلالة جميلة، مناسبة لقضاء عطلة قصيرة.",
      governorate: "طرطوس",
      city: "طرطوس",
      address: "الكورنيش البحري",
      latitude: 34.8833,
      longitude: 35.8833,
      pricePerNight: 270000,
      rooms: 3,
      bathrooms: 2,
      beds: 4,
      maxGuests: 6,
      areaSqm: 130,
      amenities: ["wifi", "ac", "balcony", "sea_view", "parking"],
    },
    {
      ownerId: owner2.id,
      title: "شقة حديثة في حماة",
      description: "شقة جديدة قريبة من النواعير ووسط المدينة.",
      governorate: "حماة",
      city: "حماة",
      address: "حي الشريعة",
      latitude: 35.1333,
      longitude: 36.75,
      pricePerNight: 140000,
      rooms: 3,
      bathrooms: 1,
      beds: 4,
      maxGuests: 5,
      areaSqm: 110,
      amenities: ["wifi", "ac", "kitchen", "tv", "elevator"],
    },
  ];

  const apartments = [];
  for (const input of apartmentInputs) {
    const { ownerId, ...data } = input;
    apartments.push(
      await upsertApartment(ownerId, {
        ...data,
        currency: "SYP",
        images: [
          "https://images.unsplash.com/photo-1522708323590-d24dbb6b0267",
          "https://images.unsplash.com/photo-1560448204-e02f11c3d0e2",
        ],
        houseRules:
          "ممنوع التدخين داخل الشقة. تسجيل الوصول بعد الساعة 14:00 والمغادرة قبل 12:00.",
      }),
    );
  }

  const completedBooking = await upsertBooking({
    tenantId: tenant1.id,
    apartmentId: apartments[0].id,
    checkIn: dateOffset(-14),
    checkOut: dateOffset(-11),
    guests: 3,
    status: BookingStatus.completed,
    pricePerNight: Number(apartments[0].pricePerNight),
    paymentMethod: "bank_transfer",
    guestAddress: "دمشق، الشعلان",
  });

  const completedBooking2 = await upsertBooking({
    tenantId: tenant2.id,
    apartmentId: apartments[2].id,
    checkIn: dateOffset(-30),
    checkOut: dateOffset(-27),
    guests: 2,
    status: BookingStatus.completed,
    pricePerNight: Number(apartments[2].pricePerNight),
    paymentMethod: "card",
    guestAddress: "حلب، الفرقان",
  });

  const approvedBooking = await upsertBooking({
    tenantId: tenant1.id,
    apartmentId: apartments[1].id,
    checkIn: dateOffset(10),
    checkOut: dateOffset(13),
    guests: 4,
    status: BookingStatus.approved,
    pricePerNight: Number(apartments[1].pricePerNight),
    paymentMethod: "cash",
    guestAddress: "دمشق، الشعلان",
  });

  const pendingBooking = await upsertBooking({
    tenantId: tenant3.id,
    apartmentId: apartments[4].id,
    checkIn: dateOffset(20),
    checkOut: dateOffset(23),
    guests: 5,
    status: BookingStatus.pending_owner,
    pricePerNight: Number(apartments[4].pricePerNight),
    paymentMethod: "mobile_payment",
    guestAddress: "دمشق، باب توما",
  });

  const modificationBooking = await upsertBooking({
    tenantId: tenant2.id,
    apartmentId: apartments[6].id,
    checkIn: dateOffset(35),
    checkOut: dateOffset(38),
    guests: 3,
    status: BookingStatus.modification_pending,
    previousStatus: BookingStatus.approved,
    requestedCheckIn: dateOffset(40),
    requestedCheckOut: dateOffset(44),
    requestedGuests: 4,
    pricePerNight: Number(apartments[6].pricePerNight),
    paymentMethod: "bank_transfer",
    guestAddress: "حلب، الفرقان",
  });

  const cancelledBooking = await upsertBooking({
    tenantId: tenant3.id,
    apartmentId: apartments[3].id,
    checkIn: dateOffset(15),
    checkOut: dateOffset(17),
    guests: 2,
    status: BookingStatus.cancelled,
    pricePerNight: Number(apartments[3].pricePerNight),
    paymentMethod: "cash",
    guestAddress: "دمشق، باب توما",
    cancellationReason: "تغيّرت خطط السفر",
  });

  const rejectedBooking = await upsertBooking({
    tenantId: tenant1.id,
    apartmentId: apartments[7].id,
    checkIn: dateOffset(25),
    checkOut: dateOffset(27),
    guests: 3,
    status: BookingStatus.rejected,
    pricePerNight: Number(apartments[7].pricePerNight),
    paymentMethod: "cash",
    guestAddress: "دمشق، الشعلان",
    ownerDecisionReason: "الشقة غير متاحة في هذه الفترة",
  });

  await prisma.review.upsert({
    where: { bookingId: completedBooking.id },
    update: { rating: 5, comment: "شقة نظيفة ومريحة، وصاحب الشقة متعاون جداً." },
    create: {
      bookingId: completedBooking.id,
      tenantId: tenant1.id,
      apartmentId: apartments[0].id,
      rating: 5,
      comment: "شقة نظيفة ومريحة، وصاحب الشقة متعاون جداً.",
    },
  });

  await prisma.review.upsert({
    where: { bookingId: completedBooking2.id },
    update: {
      rating: 4,
      comment: "الإطلالة رائعة والموقع ممتاز، لكن الموقف صعب قليلاً.",
    },
    create: {
      bookingId: completedBooking2.id,
      tenantId: tenant2.id,
      apartmentId: apartments[2].id,
      rating: 4,
      comment: "الإطلالة رائعة والموقع ممتاز، لكن الموقف صعب قليلاً.",
    },
  });

  for (const apartment of apartments) {
    const aggregate = await prisma.review.aggregate({
      where: { apartmentId: apartment.id },
      _avg: { rating: true },
      _count: { rating: true },
    });
    await prisma.apartment.update({
      where: { id: apartment.id },
      data: {
        averageRating: Number((aggregate._avg.rating || 0).toFixed(2)),
        reviewCount: aggregate._count.rating,
      },
    });
  }

  const favoritePairs = [
    [tenant1.id, apartments[0].id],
    [tenant1.id, apartments[2].id],
    [tenant2.id, apartments[6].id],
    [tenant3.id, apartments[4].id],
    [tenant3.id, apartments[5].id],
  ] as const;
  for (const [userId, apartmentId] of favoritePairs) {
    await prisma.favorite.upsert({
      where: { userId_apartmentId: { userId, apartmentId } },
      create: { userId, apartmentId },
      update: {},
    });
  }

  await createMessageOnce(
    tenant1.id,
    owner1.id,
    "مرحباً، هل الشقة متاحة في نهاية هذا الشهر؟",
    apartments[0].id,
  );
  await createMessageOnce(
    owner1.id,
    tenant1.id,
    "أهلاً بك، نعم متاحة. يمكنك إرسال طلب الحجز وسأوافق عليه.",
    apartments[0].id,
  );
  await createMessageOnce(
    tenant3.id,
    owner1.id,
    "هل يوجد موقف سيارة خاص بالشقة؟",
    apartments[4].id,
  );
  await createMessageOnce(
    tenant2.id,
    owner2.id,
    "شكراً، كانت الإقامة ممتازة والإطلالة جميلة.",
    apartments[2].id,
  );

  await createNotificationOnce(
    admin.id,
    "registration_pending",
    "طلبات تسجيل بانتظار المراجعة",
    "يوجد مستخدمون جدد بانتظار قبول مدير النظام.",
  );
  await createNotificationOnce(
    pendingTenant.id,
    "registration_pending",
    "تم استلام طلب التسجيل",
    "طلبك بانتظار مراجعة مدير النظام.",
    pendingTenant.id,
  );
  await createNotificationOnce(
    pendingOwner.id,
    "registration_pending",
    "تم استلام طلب التسجيل",
    "طلبك بانتظار مراجعة مدير النظام.",
    pendingOwner.id,
  );
  await createNotificationOnce(
    rejectedTenant.id,
    "registration_rejected",
    "تم رفض طلب التسجيل",
    rejectedTenant.rejectionReason || "تم رفض طلب التسجيل.",
    rejectedTenant.id,
  );
  await createNotificationOnce(
    owner1.id,
    "booking_created",
    "طلب حجز جديد",
    `وصل طلب حجز جديد لشقتك: ${apartments[4].title}`,
    pendingBooking.id,
  );
  await createNotificationOnce(
    tenant1.id,
    "booking_approved",
    "تم قبول الحجز",
    `تم قبول حجزك في ${apartments[1].title}.`,
    approvedBooking.id,
  );
  await createNotificationOnce(
    owner1.id,
    "booking_modification_requested",
    "طلب تعديل حجز",
    `طلب المستأجر تعديل حجز ${apartments[6].title}.`,
    modificationBooking.id,
  );
  await createNotificationOnce(
    tenant3.id,
    "booking_cancelled",
    "تم إلغاء الحجز",
    `تم إلغاء حجز ${apartments[3].title}.`,
    cancelledBooking.id,
  );
  await createNotificationOnce(
    tenant1.id,
    "booking_rejected",
    "تم رفض الحجز",
    `تم رفض حجزك في ${apartments[7].title}.`,
    rejectedBooking.id,
  );

  // Clearly-fake demo FCM token so the push flow is demonstrable.
  // It is not a real device token; FCM would reject/prune it.
  await prisma.deviceToken.upsert({
    where: { token: "demo-device-token-tenant-1" },
    update: { userId: tenant1.id, platform: DevicePlatform.android },
    create: {
      userId: tenant1.id,
      token: "demo-device-token-tenant-1",
      platform: DevicePlatform.android,
    },
  });

  const counts = {
    users: await prisma.user.count(),
    apartments: await prisma.apartment.count(),
    bookings: await prisma.booking.count(),
    reviews: await prisma.review.count(),
    favorites: await prisma.favorite.count(),
    messages: await prisma.message.count(),
    notifications: await prisma.notification.count(),
    deviceTokens: await prisma.deviceToken.count(),
  };

  console.log("Seed completed:", counts);
  console.log("Demo accounts (password for all: Password123!)");
  console.log("Admin:           +963900000001");
  console.log("Owner 1:         +963900000002");
  console.log("Tenant 1:        +963900000003");
  console.log("Pending tenant:  +963900000004");
  console.log("Owner 2:         +963900000005");
  console.log("Tenant 2:        +963900000006");
  console.log("Tenant 3:        +963900000007");
  console.log("Pending owner:   +963900000008");
  console.log("Rejected tenant: +963900000009");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
