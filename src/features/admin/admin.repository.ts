import { Injectable } from "@nestjs/common";
import { BookingStatus, Prisma, UserRole, UserStatus } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { ListBookingsQuery, ListUsersQuery } from "./dto/admin.dto";

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Database access for admin user management and dashboard counts. */
@Injectable()
export class AdminRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listUsers(
    query: ListUsersQuery,
    pagination: { page: number; limit: number },
  ) {
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(query.status ? { status: query.status as UserStatus } : {}),
      ...(query.role ? { role: query.role as UserRole } : {}),
      ...(query.search
        ? {
            OR: [
              { firstName: { contains: query.search, mode: "insensitive" } },
              { lastName: { contains: query.search, mode: "insensitive" } },
              { phone: { contains: query.search } },
            ],
          }
        : {}),
    };
    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    return { users, total };
  }

  async listBookings(
    query: ListBookingsQuery,
    pagination: { page: number; limit: number },
  ) {
    const search = query.search?.trim();
    const where: Prisma.BookingWhereInput = {
      ...(query.status ? { status: query.status as BookingStatus } : {}),
      ...(search
        ? {
            OR: [
              {
                tenant: {
                  firstName: { contains: search, mode: "insensitive" },
                },
              },
              {
                tenant: {
                  lastName: { contains: search, mode: "insensitive" },
                },
              },
              { tenant: { phone: { contains: search } } },
              {
                apartment: {
                  title: { contains: search, mode: "insensitive" },
                },
              },
              {
                apartment: {
                  city: { contains: search, mode: "insensitive" },
                },
              },
              ...(UUID_PATTERN.test(search) ? [{ id: search }] : []),
            ],
          }
        : {}),
    };
    const [bookings, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        include: {
          apartment: { include: { owner: true } },
          tenant: true,
        },
        orderBy: { createdAt: "desc" },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.booking.count({ where }),
    ]);
    return { bookings, total };
  }

  findActiveUserById(id: string) {
    return this.prisma.user.findFirst({ where: { id, deletedAt: null } });
  }

  approveUser(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: { status: UserStatus.approved, rejectionReason: null },
    });
  }

  rejectUser(id: string, reason: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        status: UserStatus.rejected,
        rejectionReason: reason,
        tokenVersion: { increment: 1 },
        refreshTokenHash: null,
      },
    });
  }

  softDeleteUser(id: string) {
    return this.prisma.user.update({
      where: { id },
      data: {
        deletedAt: new Date(),
        tokenVersion: { increment: 1 },
        refreshTokenHash: null,
      },
    });
  }

  async getDashboardStats() {
    const [users, pendingUsers, owners, tenants, apartments, bookings] =
      await this.prisma.$transaction([
        this.prisma.user.count({ where: { deletedAt: null } }),
        this.prisma.user.count({
          where: { deletedAt: null, status: UserStatus.pending },
        }),
        this.prisma.user.count({
          where: { deletedAt: null, role: UserRole.owner },
        }),
        this.prisma.user.count({
          where: { deletedAt: null, role: UserRole.tenant },
        }),
        this.prisma.apartment.count({ where: { isActive: true } }),
        this.prisma.booking.count(),
      ]);
    return { users, pendingUsers, owners, tenants, apartments, bookings };
  }
}
