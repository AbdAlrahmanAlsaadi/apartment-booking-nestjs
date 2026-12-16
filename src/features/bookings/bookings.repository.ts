import { Injectable } from "@nestjs/common";
import { BookingStatus, Prisma } from "@prisma/client";
import { formatDateOnly, nightsBetween } from "../../common/utils/date-utils";
import { PrismaService } from "../../database/prisma.service";
import {
  ApartmentNotFoundError,
  BookingNotFoundError,
  BookingNotModifiableError,
  BookingOverlapError,
  GuestsExceedCapacityError,
  NoPendingModificationError,
  NotBookingOwnerError,
  NotBookingTenantError,
} from "./booking.errors";

const ACTIVE_STATUSES = [
  BookingStatus.pending_owner,
  BookingStatus.approved,
  BookingStatus.modification_pending,
];

const bookingInclude = {
  apartment: { include: { owner: true } },
  tenant: true,
} satisfies Prisma.BookingInclude;

export type BookingWithRelations = Prisma.BookingGetPayload<{
  include: typeof bookingInclude;
}>;

export interface CreateBookingData {
  tenantId: string;
  apartmentId: string;
  checkIn: Date;
  checkOut: Date;
  nights: number;
  guests: number;
  guestAddress: string;
  guestLatitude: number | null;
  guestLongitude: number | null;
  paymentMethod: string;
  paymentReference: string | null;
  paymentStatus: string;
  notes: string | null;
}

/**
 * Database access for bookings.
 *
 * The create / modify / decide-modification operations run entirely
 * inside a transaction guarded by a PostgreSQL advisory lock per
 * apartment, so the overlap check and the write are atomic even when
 * several backend instances race for the same dates. Rule violations
 * are reported as domain errors (see booking.errors.ts); the service
 * turns them into HTTP responses.
 */
@Injectable()
export class BookingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  createBookingAtomically(data: CreateBookingData) {
    return this.prisma.$transaction(async (tx) => {
      await this.lockApartment(tx, data.apartmentId);
      const apartment = await tx.apartment.findFirst({
        where: { id: data.apartmentId, isActive: true },
      });
      if (!apartment) throw new ApartmentNotFoundError();
      if (data.guests > apartment.maxGuests) {
        throw new GuestsExceedCapacityError(apartment.maxGuests);
      }
      await this.assertNoOverlap(
        tx,
        data.apartmentId,
        data.checkIn,
        data.checkOut,
      );

      return tx.booking.create({
        data: {
          tenantId: data.tenantId,
          apartmentId: data.apartmentId,
          checkIn: data.checkIn,
          checkOut: data.checkOut,
          guests: data.guests,
          status: BookingStatus.pending_owner,
          nights: data.nights,
          pricePerNight: apartment.pricePerNight,
          totalPrice: Number(apartment.pricePerNight) * data.nights,
          guestAddress: data.guestAddress,
          guestLatitude: data.guestLatitude,
          guestLongitude: data.guestLongitude,
          paymentMethod: data.paymentMethod,
          paymentReference: data.paymentReference,
          paymentStatus: data.paymentStatus,
          notes: data.notes,
        },
        include: bookingInclude,
      });
    });
  }

  requestModificationAtomically(data: {
    bookingId: string;
    tenantId: string;
    checkIn: Date;
    checkOut: Date;
    guests?: number;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.booking.findUnique({
        where: { id: data.bookingId },
        include: bookingInclude,
      });
      if (!current) throw new BookingNotFoundError();
      if (current.tenantId !== data.tenantId) {
        throw new NotBookingTenantError();
      }
      if (
        !(
          [
            BookingStatus.pending_owner,
            BookingStatus.approved,
          ] as BookingStatus[]
        ).includes(current.status)
      ) {
        throw new BookingNotModifiableError();
      }
      await this.lockApartment(tx, current.apartmentId);
      const guests = data.guests || current.guests;
      if (guests > current.apartment.maxGuests) {
        throw new GuestsExceedCapacityError(current.apartment.maxGuests);
      }
      await this.assertNoOverlap(
        tx,
        current.apartmentId,
        data.checkIn,
        data.checkOut,
        current.id,
      );

      return tx.booking.update({
        where: { id: data.bookingId },
        data: {
          previousStatus: current.status,
          status: BookingStatus.modification_pending,
          requestedCheckIn: data.checkIn,
          requestedCheckOut: data.checkOut,
          requestedGuests: guests,
        },
        include: bookingInclude,
      });
    });
  }

  decideModificationAtomically(data: {
    bookingId: string;
    ownerId: string;
    approve: boolean;
    reason: string | null;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const current = await tx.booking.findUnique({
        where: { id: data.bookingId },
        include: bookingInclude,
      });
      if (!current) throw new BookingNotFoundError();
      if (current.apartment.ownerId !== data.ownerId) {
        throw new NotBookingOwnerError();
      }
      if (
        current.status !== BookingStatus.modification_pending ||
        !current.requestedCheckIn ||
        !current.requestedCheckOut
      ) {
        throw new NoPendingModificationError();
      }

      await this.lockApartment(tx, current.apartmentId);
      const restoredStatus = current.previousStatus || BookingStatus.approved;
      const clearedRequest = {
        previousStatus: null,
        requestedCheckIn: null,
        requestedCheckOut: null,
        requestedGuests: null,
        ownerDecisionReason: data.reason,
      };

      if (!data.approve) {
        return tx.booking.update({
          where: { id: data.bookingId },
          data: { status: restoredStatus, ...clearedRequest },
          include: bookingInclude,
        });
      }

      await this.assertNoOverlap(
        tx,
        current.apartmentId,
        current.requestedCheckIn,
        current.requestedCheckOut,
        current.id,
      );
      const nights = nightsBetween(
        formatDateOnly(current.requestedCheckIn),
        formatDateOnly(current.requestedCheckOut),
      );
      return tx.booking.update({
        where: { id: data.bookingId },
        data: {
          status: restoredStatus,
          ...clearedRequest,
          checkIn: current.requestedCheckIn,
          checkOut: current.requestedCheckOut,
          guests: current.requestedGuests || current.guests,
          nights,
          totalPrice: Number(current.pricePerNight) * nights,
        },
        include: bookingInclude,
      });
    });
  }

  async listBookingsForTenant(
    tenantId: string,
    filters: { status?: string; period?: string },
    pagination: { page: number; limit: number },
    today: Date,
  ) {
    const where: Prisma.BookingWhereInput = { tenantId };
    if (filters.status) where.status = filters.status as BookingStatus;
    if (filters.period === "cancelled") where.status = BookingStatus.cancelled;
    if (filters.period === "past") where.checkOut = { lte: today };
    if (filters.period === "upcoming") {
      where.checkOut = { gt: today };
      if (!filters.status) where.status = { not: BookingStatus.cancelled };
    }
    return this.listBookings(where, pagination);
  }

  listBookingsForOwner(
    ownerId: string,
    status: string | undefined,
    pagination: { page: number; limit: number },
  ) {
    const where: Prisma.BookingWhereInput = {
      apartment: { ownerId },
      ...(status ? { status: status as BookingStatus } : {}),
    };
    return this.listBookings(where, pagination);
  }

  findBookingById(id: string) {
    return this.prisma.booking.findUnique({
      where: { id },
      include: bookingInclude,
    });
  }

  applyOwnerDecision(
    id: string,
    data: {
      approve: boolean;
      reason: string | null;
      paymentStatus: string;
    },
  ) {
    return this.prisma.booking.update({
      where: { id },
      data: {
        status: data.approve ? BookingStatus.approved : BookingStatus.rejected,
        ownerDecisionReason: data.reason,
        paymentStatus: data.paymentStatus,
      },
      include: bookingInclude,
    });
  }

  cancelBooking(id: string, reason: string | null) {
    return this.prisma.booking.update({
      where: { id },
      data: {
        status: BookingStatus.cancelled,
        previousStatus: null,
        requestedCheckIn: null,
        requestedCheckOut: null,
        requestedGuests: null,
        cancellationReason: reason,
        paymentStatus: "not_required",
      },
      include: bookingInclude,
    });
  }

  /** Approved bookings whose checkout day has passed become completed. */
  completeExpiredBookings(today: Date) {
    return this.prisma.booking.updateMany({
      where: { status: BookingStatus.approved, checkOut: { lte: today } },
      data: { status: BookingStatus.completed },
    });
  }

  private async listBookings(
    where: Prisma.BookingWhereInput,
    pagination: { page: number; limit: number },
  ) {
    const [bookings, total] = await this.prisma.$transaction([
      this.prisma.booking.findMany({
        where,
        include: bookingInclude,
        orderBy: { createdAt: "desc" },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.booking.count({ where }),
    ]);
    return { bookings, total };
  }

  private async lockApartment(
    tx: Prisma.TransactionClient,
    apartmentId: string,
  ) {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${apartmentId}))`;
  }

  private async assertNoOverlap(
    tx: Prisma.TransactionClient,
    apartmentId: string,
    checkIn: Date,
    checkOut: Date,
    excludeBookingId?: string,
  ) {
    const conflict = await tx.booking.findFirst({
      where: {
        apartmentId,
        status: { in: ACTIVE_STATUSES },
        checkIn: { lt: checkOut },
        checkOut: { gt: checkIn },
        ...(excludeBookingId ? { id: { not: excludeBookingId } } : {}),
      },
      select: { id: true },
    });
    if (conflict) throw new BookingOverlapError();
  }
}
