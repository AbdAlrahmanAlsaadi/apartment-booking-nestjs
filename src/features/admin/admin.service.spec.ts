import { NotificationsService } from "../notifications/notifications.service";
import { UsersService } from "../users/users.service";
import { AdminRepository } from "./admin.repository";
import { AdminService } from "./admin.service";

describe("AdminService.listBookings", () => {
  const booking = {
    id: "11111111-1111-4111-8111-111111111111",
    tenantId: "tenant-1",
    apartmentId: "apartment-1",
    checkIn: new Date("2026-12-25T00:00:00.000Z"),
    checkOut: new Date("2026-12-27T00:00:00.000Z"),
    guests: 2,
    status: "approved",
    previousStatus: null,
    requestedCheckIn: null,
    requestedCheckOut: null,
    requestedGuests: null,
    nights: 2,
    pricePerNight: "150000.00",
    totalPrice: "300000.00",
    guestAddress: "Damascus",
    guestLatitude: null,
    guestLongitude: null,
    paymentMethod: "cash",
    paymentReference: null,
    paymentStatus: "pending",
    notes: null,
    cancellationReason: null,
    ownerDecisionReason: null,
    createdAt: new Date("2026-12-20T00:00:00.000Z"),
    updatedAt: new Date("2026-12-20T00:00:00.000Z"),
    apartment: {
      id: "apartment-1",
      ownerId: "owner-1",
      title: "شقة في دمشق",
      city: "دمشق",
      pricePerNight: "150000.00",
      owner: {
        id: "owner-1",
        firstName: "Owner",
        lastName: "One",
        avatarUrl: null,
        phone: "0900000001",
        role: "owner",
        passwordHash: "secret",
      },
    },
    tenant: {
      id: "tenant-1",
      firstName: "Tenant",
      lastName: "One",
      avatarUrl: null,
      phone: "0900000002",
      role: "tenant",
      passwordHash: "secret",
    },
  };

  function build(listBookings: jest.Mock) {
    const repository = { listBookings } as unknown as AdminRepository;
    const notifications = {} as unknown as NotificationsService;
    const users = {} as unknown as UsersService;
    return new AdminService(repository, notifications, users);
  }

  it("passes filters and normalized pagination to the repository and presents bookings", async () => {
    const listBookings = jest
      .fn()
      .mockResolvedValue({ bookings: [booking], total: 12 });
    const service = build(listBookings);
    const query = {
      status: "approved",
      search: "دمشق",
      page: "2",
      limit: "5",
    };

    const result = await service.listBookings(query);

    expect(listBookings).toHaveBeenCalledWith(query, { page: 2, limit: 5 });
    expect(result.pagination).toEqual({
      page: 2,
      limit: 5,
      total: 12,
      totalPages: 3,
    });
    expect(result.data).toHaveLength(1);
    expect(result.data[0]).toMatchObject({
      id: booking.id,
      status: "approved",
      checkIn: "2026-12-25",
      checkOut: "2026-12-27",
      pricePerNight: 150000,
      totalPrice: 300000,
      apartment: {
        title: "شقة في دمشق",
        city: "دمشق",
        pricePerNight: 150000,
        owner: { fullName: "Owner One", phone: "0900000001" },
      },
      tenant: { fullName: "Tenant One", phone: "0900000002" },
    });
    expect(result.data[0].tenant).not.toHaveProperty("passwordHash");
    expect(result.data[0].apartment?.owner).not.toHaveProperty("passwordHash");
  });

  it("defaults pagination when page and limit are missing", async () => {
    const listBookings = jest
      .fn()
      .mockResolvedValue({ bookings: [], total: 0 });
    const service = build(listBookings);

    const result = await service.listBookings({});

    expect(listBookings).toHaveBeenCalledWith({}, { page: 1, limit: 20 });
    expect(result).toEqual({
      data: [],
      pagination: { page: 1, limit: 20, total: 0, totalPages: 1 },
    });
  });

  it("clamps out-of-range pagination values", async () => {
    const listBookings = jest
      .fn()
      .mockResolvedValue({ bookings: [], total: 0 });
    const service = build(listBookings);

    await service.listBookings({ page: "0", limit: "500" });

    expect(listBookings).toHaveBeenCalledWith(
      { page: "0", limit: "500" },
      { page: 1, limit: 100 },
    );
  });
});
