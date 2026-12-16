import { INestApplication, ValidationPipe } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import * as bcrypt from "bcryptjs";
import request from "supertest";

// In CI the workflow provides DATABASE_URL for its disposable PostgreSQL
// service (different user/password than local dev), so respect it there.
// Locally, keep using the dedicated test database unless TEST_DATABASE_URL
// is set explicitly — these tests delete all rows before running.
process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ||
  (process.env.CI ? process.env.DATABASE_URL : undefined) ||
  "postgresql://apartment_user:apartment_password@localhost:5432/apartment_booking_test?schema=public";
process.env.JWT_SECRET = "e2e-test-secret";
process.env.JWT_ACCESS_EXPIRES_IN = "15m";

// Import after test environment variables are set.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { AppModule } = require("../src/app.module");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PrismaService } = require("../src/database/prisma.service");

const png = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8Xw8AAwMCAO+ip1sAAAAASUVORK5CYII=",
  "base64",
);

function dateOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

describe("Apartment booking API (e2e)", () => {
  let app: INestApplication;
  let adminToken: string;
  let ownerToken: string;
  let tenantToken: string;
  let secondTenantToken: string;
  let ownerId: string;
  let apartmentId: string;
  let bookingId: string;

  const auth = (token: string) => ({ Authorization: `Bearer ${token}` });

  async function register(phone: string, role: "owner" | "tenant") {
    return request(app.getHttpServer())
      .post("/api/v1/auth/register")
      .field("phone", phone)
      .field("password", "Password123!")
      .field("firstName", role === "owner" ? "Owner" : "Tenant")
      .field("lastName", "Tester")
      .field("dateOfBirth", "2000-01-15")
      .field("role", role)
      .attach("avatar", png, {
        filename: "avatar.png",
        contentType: "image/png",
      })
      .attach("identityImage", png, {
        filename: "identity.png",
        contentType: "image/png",
      })
      .expect(201);
  }

  async function login(phone: string) {
    const response = await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ phone, password: "Password123!" })
      .expect(200);
    return response.body;
  }

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    app.useGlobalPipes(
      new ValidationPipe({ whitelist: true, transform: true }),
    );
    await app.init();

    const prisma = app.get(PrismaService);
    await prisma.deviceToken.deleteMany();
    await prisma.message.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.favorite.deleteMany();
    await prisma.review.deleteMany();
    await prisma.booking.deleteMany();
    await prisma.apartment.deleteMany();
    await prisma.user.deleteMany();
    await prisma.user.create({
      data: {
        phone: "+963900000001",
        passwordHash: await bcrypt.hash("Password123!", 12),
        firstName: "Admin",
        lastName: "Tester",
        avatarUrl: null,
        identityImagePath: null,
        dateOfBirth: new Date("1990-01-01T00:00:00.000Z"),
        role: "admin",
        status: "approved",
        language: "ar",
        theme: "light",
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it("registers owner and tenants as pending and blocks login before admin approval", async () => {
    const owner = await register("+963911111111", "owner");
    ownerId = owner.body.user.id;
    expect(owner.body.user.status).toBe("pending");

    await register("+963922222222", "tenant");
    await register("+963933333333", "tenant");

    await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ phone: "+963922222222", password: "Password123!" })
      .expect(403);

    const admin = await login("+963900000001");
    adminToken = admin.accessToken;

    const pending = await request(app.getHttpServer())
      .get("/api/v1/admin/users?status=pending")
      .set(auth(adminToken))
      .expect(200);
    expect(pending.body.pagination.total).toBe(3);

    for (const user of pending.body.data) {
      await request(app.getHttpServer())
        .patch(`/api/v1/admin/users/${user.id}/approve`)
        .set(auth(adminToken))
        .send({})
        .expect(200);
    }

    ownerToken = (await login("+963911111111")).accessToken;
    const tenant = await login("+963922222222");
    tenantToken = tenant.accessToken;
    secondTenantToken = (await login("+963933333333")).accessToken;

    const refreshed = await request(app.getHttpServer())
      .post("/api/v1/auth/refresh")
      .send({ refreshToken: tenant.refreshToken })
      .expect(200);
    tenantToken = refreshed.body.accessToken;
  });

  it("lets an owner create an apartment and a tenant filter and favorite it", async () => {
    const created = await request(app.getHttpServer())
      .post("/api/v1/apartments")
      .set(auth(ownerToken))
      .send({
        title: "Test apartment in Damascus",
        description:
          "A comfortable test apartment with all required specifications.",
        governorate: "دمشق",
        city: "دمشق",
        address: "المزة",
        pricePerNight: 300000,
        currency: "SYP",
        rooms: 3,
        bathrooms: 2,
        beds: 4,
        maxGuests: 6,
        areaSqm: 140,
        amenities: ["wifi", "parking", "kitchen"],
        images: ["https://example.com/apartment.jpg"],
      })
      .expect(201);
    apartmentId = created.body.id;

    const filtered = await request(app.getHttpServer())
      .get(
        "/api/v1/apartments?governorate=دمشق&city=دمشق&maxPrice=400000&rooms=3&amenities=wifi,parking",
      )
      .set(auth(tenantToken))
      .expect(200);
    expect(filtered.body.data).toHaveLength(1);
    expect(filtered.body.data[0].id).toBe(apartmentId);

    await request(app.getHttpServer())
      .post(`/api/v1/favorites/${apartmentId}`)
      .set(auth(tenantToken))
      .expect(201);

    const favorites = await request(app.getHttpServer())
      .get("/api/v1/favorites")
      .set(auth(tenantToken))
      .expect(200);
    expect(favorites.body[0].apartment.id).toBe(apartmentId);
  });

  it("creates a booking, prevents date conflicts, and requires owner approval", async () => {
    const booking = await request(app.getHttpServer())
      .post("/api/v1/bookings")
      .set(auth(tenantToken))
      .send({
        apartmentId,
        checkIn: dateOffset(30),
        checkOut: dateOffset(33),
        guests: 3,
        guestAddress: "دمشق، سوريا",
        guestLatitude: 33.5138,
        guestLongitude: 36.2765,
        paymentMethod: "bank_transfer",
        paymentReference: "TEST-123",
      })
      .expect(201);
    bookingId = booking.body.id;
    expect(booking.body.status).toBe("pending_owner");
    expect(booking.body.nights).toBe(3);
    expect(booking.body.totalPrice).toBe(900000);

    await request(app.getHttpServer())
      .post("/api/v1/bookings")
      .set(auth(secondTenantToken))
      .send({
        apartmentId,
        checkIn: dateOffset(32),
        checkOut: dateOffset(35),
        guests: 2,
        guestAddress: "حلب، سوريا",
        paymentMethod: "cash",
      })
      .expect(409);

    const approved = await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bookingId}/approve`)
      .set(auth(ownerToken))
      .send({})
      .expect(200);
    expect(approved.body.status).toBe("approved");

    const notifications = await request(app.getHttpServer())
      .get("/api/v1/notifications")
      .set(auth(tenantToken))
      .expect(200);
    expect(
      notifications.body.data.some(
        (item: any) => item.type === "booking_approved",
      ),
    ).toBe(true);
  });

  it("supports messages and owner-approved booking modification", async () => {
    await request(app.getHttpServer())
      .post("/api/v1/messages")
      .set(auth(tenantToken))
      .send({
        receiverId: ownerId,
        apartmentId,
        body: "مرحباً، هل الشقة متاحة؟",
      })
      .expect(201);

    const conversations = await request(app.getHttpServer())
      .get("/api/v1/messages/conversations")
      .set(auth(ownerToken))
      .expect(200);
    expect(conversations.body).toHaveLength(1);
    expect(conversations.body[0].unreadCount).toBe(1);

    const modification = await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bookingId}/modify`)
      .set(auth(tenantToken))
      .send({ checkIn: dateOffset(40), checkOut: dateOffset(42), guests: 4 })
      .expect(200);
    expect(modification.body.status).toBe("modification_pending");

    const approvedModification = await request(app.getHttpServer())
      .patch(`/api/v1/bookings/${bookingId}/approve-modification`)
      .set(auth(ownerToken))
      .send({})
      .expect(200);
    expect(approvedModification.body.status).toBe("approved");
    expect(approvedModification.body.checkIn).toBe(dateOffset(40));
    expect(approvedModification.body.nights).toBe(2);
  });

  it("allows rating only after completion and updates apartment rating", async () => {
    await request(app.getHttpServer())
      .post("/api/v1/reviews")
      .set(auth(tenantToken))
      .send({ bookingId, rating: 5, comment: "Great stay" })
      .expect(400);

    const prisma = app.get(PrismaService);
    await prisma.booking.update({
      where: { id: bookingId },
      data: {
        checkIn: new Date(`${dateOffset(-5)}T00:00:00.000Z`),
        checkOut: new Date(`${dateOffset(-2)}T00:00:00.000Z`),
        status: "approved",
      },
    });

    const mine = await request(app.getHttpServer())
      .get("/api/v1/bookings/mine")
      .set(auth(tenantToken))
      .expect(200);
    expect(mine.body.data[0].status).toBe("completed");

    await request(app.getHttpServer())
      .post("/api/v1/reviews")
      .set(auth(tenantToken))
      .send({ bookingId, rating: 5, comment: "Great stay" })
      .expect(201);

    const apartment = await request(app.getHttpServer())
      .get(`/api/v1/apartments/${apartmentId}`)
      .set(auth(tenantToken))
      .expect(200);
    expect(apartment.body.averageRating).toBe(5);
    expect(apartment.body.reviewCount).toBe(1);
  });

  it("registers, reassigns and removes FCM device tokens", async () => {
    const token = "e2e-fcm-device-token-1234567890";
    const registered = await request(app.getHttpServer())
      .post("/api/v1/notifications/device-tokens")
      .set(auth(tenantToken))
      .send({ token, platform: "android" })
      .expect(201);
    expect(registered.body.platform).toBe("android");
    // Push stays disabled in tests: no FIREBASE_* env vars are set.
    expect(registered.body.pushEnabled).toBe(false);

    // Same device signing in as another user reassigns the token.
    await request(app.getHttpServer())
      .post("/api/v1/notifications/device-tokens")
      .set(auth(ownerToken))
      .send({ token, platform: "ios" })
      .expect(201);

    const removedByTenant = await request(app.getHttpServer())
      .delete("/api/v1/notifications/device-tokens")
      .set(auth(tenantToken))
      .send({ token })
      .expect(200);
    expect(removedByTenant.body.removed).toBe(0);

    const removedByOwner = await request(app.getHttpServer())
      .delete("/api/v1/notifications/device-tokens")
      .set(auth(ownerToken))
      .send({ token })
      .expect(200);
    expect(removedByOwner.body.removed).toBe(1);
  });

  it("logs out and invalidates the previous access token", async () => {
    await request(app.getHttpServer())
      .post("/api/v1/auth/logout")
      .set(auth(secondTenantToken))
      .send({})
      .expect(200);

    await request(app.getHttpServer())
      .get("/api/v1/auth/me")
      .set(auth(secondTenantToken))
      .expect(401);
  });
});
