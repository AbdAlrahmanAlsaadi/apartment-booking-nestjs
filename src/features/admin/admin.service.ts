import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { UserRole } from "@prisma/client";
import { normalizePagination, paginate } from "../../common/utils/pagination";
import { presentBooking, sanitizeUser } from "../../common/utils/presenters";
import { NotificationsService } from "../notifications/notifications.service";
import { UsersService } from "../users/users.service";
import { AdminRepository } from "./admin.repository";
import { ListBookingsQuery, ListUsersQuery } from "./dto/admin.dto";

@Injectable()
export class AdminService {
  constructor(
    private readonly adminRepository: AdminRepository,
    private readonly notificationsService: NotificationsService,
    private readonly usersService: UsersService,
  ) {}

  async listUsers(query: ListUsersQuery) {
    const pagination = normalizePagination(
      Number(query.page),
      Number(query.limit),
    );
    const { users, total } = await this.adminRepository.listUsers(
      query,
      pagination,
    );
    return paginate(
      users.map(sanitizeUser),
      total,
      pagination.page,
      pagination.limit,
    );
  }

  async listBookings(query: ListBookingsQuery) {
    const pagination = normalizePagination(
      Number(query.page),
      Number(query.limit),
    );
    const { bookings, total } = await this.adminRepository.listBookings(
      query,
      pagination,
    );
    return paginate(
      bookings.map(presentBooking),
      total,
      pagination.page,
      pagination.limit,
    );
  }

  async getUser(id: string) {
    return sanitizeUser(await this.getUserOrFail(id));
  }

  identityImagePath(id: string) {
    return this.usersService.identityImagePath(id);
  }

  async approveUser(id: string) {
    const user = await this.getUserOrFail(id);
    this.assertNotAdmin(user.role);
    const saved = await this.adminRepository.approveUser(id);
    await this.notificationsService.create(
      saved.id,
      "registration_approved",
      "تم قبول تسجيلك",
      "يمكنك الآن تسجيل الدخول واستخدام التطبيق.",
      saved.id,
    );
    return sanitizeUser(saved);
  }

  async rejectUser(id: string, reason?: string) {
    const user = await this.getUserOrFail(id);
    this.assertNotAdmin(user.role);
    const saved = await this.adminRepository.rejectUser(
      id,
      reason || "Registration rejected by admin",
    );
    await this.notificationsService.create(
      saved.id,
      "registration_rejected",
      "تم رفض طلب التسجيل",
      saved.rejectionReason || "Registration rejected by admin",
      saved.id,
    );
    return sanitizeUser(saved);
  }

  async deleteUser(id: string) {
    const user = await this.getUserOrFail(id);
    this.assertNotAdmin(user.role);
    await this.adminRepository.softDeleteUser(id);
    return { message: "User deleted from the application" };
  }

  stats() {
    return this.adminRepository.getDashboardStats();
  }

  private async getUserOrFail(id: string) {
    const user = await this.adminRepository.findActiveUserById(id);
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  private assertNotAdmin(role: UserRole) {
    if (role === "admin") {
      throw new ForbiddenException("Admin account cannot be changed here");
    }
  }
}
