import { JwtService } from "@nestjs/jwt";
import { NotificationsService } from "../notifications/notifications.service";
import { AuthRepository } from "./auth.repository";
import { AuthService } from "./auth.service";
import { RegisterDto } from "./dto/register.dto";

describe("AuthService.register admin notifications", () => {
  const dto = {
    phone: "+963998830477",
    password: "Password123!",
    firstName: "علي",
    lastName: "جديد",
    dateOfBirth: "2000-01-15",
    role: "tenant",
  } as RegisterDto;
  const files = {
    avatar: [{ filename: "avatar.jpg" } as Express.Multer.File],
    identityImage: [{ path: "/tmp/identity.jpg" } as Express.Multer.File],
  };
  const createdUser = {
    id: "user-1",
    phone: dto.phone,
    firstName: dto.firstName,
    lastName: dto.lastName,
    avatarUrl: "/uploads/avatars/avatar.jpg",
    identityImagePath: "/tmp/identity.jpg",
    dateOfBirth: new Date("2000-01-15T00:00:00.000Z"),
    role: "tenant",
    status: "pending",
    rejectionReason: null,
    language: "ar",
    theme: "light",
    createdAt: new Date("2026-12-20T20:33:35.739Z"),
    updatedAt: new Date("2026-12-20T20:33:35.739Z"),
  };

  function build(admins: { id: string }[]) {
    const repository = {
      findAccountByPhone: jest.fn().mockResolvedValue(null),
      createPendingAccount: jest.fn().mockResolvedValue(createdUser),
      findApprovedAdmins: jest.fn().mockResolvedValue(admins),
    };
    const notifications = { create: jest.fn().mockResolvedValue({}) };
    const service = new AuthService(
      repository as unknown as AuthRepository,
      {} as JwtService,
      notifications as unknown as NotificationsService,
    );
    return { service, repository, notifications };
  }

  it("notifies the new user and every approved admin", async () => {
    const { service, notifications } = build([
      { id: "admin-1" },
      { id: "admin-2" },
    ]);

    await service.register(dto, files);

    expect(notifications.create).toHaveBeenCalledTimes(3);
    expect(notifications.create).toHaveBeenNthCalledWith(
      1,
      "user-1",
      "registration_pending",
      "تم استلام طلب التسجيل",
      "طلبك بانتظار مراجعة مدير النظام.",
      "user-1",
    );
    for (const [call, adminId] of [
      [2, "admin-1"],
      [3, "admin-2"],
    ] as const) {
      expect(notifications.create).toHaveBeenNthCalledWith(
        call,
        adminId,
        "registration_request",
        "طلب تسجيل جديد",
        "سجّل علي جديد (+963998830477) حساب مستأجر جديداً بانتظار الموافقة.",
        "user-1",
      );
    }
  });

  it("still registers when there are no admins to notify", async () => {
    const { service, notifications } = build([]);

    const result = await service.register(dto, files);

    expect(result.user.id).toBe("user-1");
    expect(notifications.create).toHaveBeenCalledTimes(1);
  });
});
