import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  nightsBetween,
  parseDateOnly,
  todayDateOnly,
  todayUtcDate,
} from "../../common/utils/date-utils";
import { normalizePagination, paginate } from "../../common/utils/pagination";
import { presentBooking } from "../../common/utils/presenters";
import { NotificationsService } from "../notifications/notifications.service";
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
import {
  BookingWithRelations,
  BookingsRepository,
} from "./bookings.repository";
import {
  BookingDecisionDto,
  CancelBookingDto,
  CreateBookingDto,
  ModifyBookingDto,
} from "./dto/booking.dto";

/**
 * Booking business rules: period validation, who may act on a booking,
 * payment status, and notifications. All database work — including the
 * atomic overlap protection — lives in BookingsRepository.
 */
@Injectable()
export class BookingsService {
  constructor(
    private readonly bookingsRepository: BookingsRepository,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(tenantId: string, dto: CreateBookingDto) {
    const nights = this.validatePeriod(dto.checkIn, dto.checkOut);
    const booking = await this.runAtomically(() =>
      this.bookingsRepository.createBookingAtomically({
        tenantId,
        apartmentId: dto.apartmentId,
        checkIn: parseDateOnly(dto.checkIn, "checkIn"),
        checkOut: parseDateOnly(dto.checkOut, "checkOut"),
        nights,
        guests: dto.guests,
        guestAddress: dto.guestAddress,
        guestLatitude: dto.guestLatitude ?? null,
        guestLongitude: dto.guestLongitude ?? null,
        paymentMethod: dto.paymentMethod,
        paymentReference: dto.paymentReference ?? null,
        paymentStatus: this.paymentStatusFor(dto.paymentMethod),
        notes: dto.notes ?? null,
      }),
    );

    await Promise.all([
      this.notificationsService.create(
        booking.apartment.ownerId,
        "booking_created",
        "طلب حجز جديد",
        `وصل طلب حجز جديد لشقتك: ${booking.apartment.title}`,
        booking.id,
      ),
      this.notificationsService.create(
        tenantId,
        "booking_pending_owner",
        "تم إرسال طلب الحجز",
        "طلب الحجز بانتظار موافقة صاحب الشقة.",
        booking.id,
      ),
    ]);
    return presentBooking(booking);
  }

  async listMine(
    tenantId: string,
    status?: string,
    period?: string,
    page?: number,
    limit?: number,
  ) {
    await this.completeExpiredBookings();
    const pagination = normalizePagination(page, limit);
    const { bookings, total } =
      await this.bookingsRepository.listBookingsForTenant(
        tenantId,
        { status, period },
        pagination,
        todayUtcDate(),
      );
    return paginate(
      bookings.map(presentBooking),
      total,
      pagination.page,
      pagination.limit,
    );
  }

  async listForOwner(
    ownerId: string,
    status?: string,
    page?: number,
    limit?: number,
  ) {
    await this.completeExpiredBookings();
    const pagination = normalizePagination(page, limit);
    const { bookings, total } =
      await this.bookingsRepository.listBookingsForOwner(
        ownerId,
        status,
        pagination,
      );
    return paginate(
      bookings.map(presentBooking),
      total,
      pagination.page,
      pagination.limit,
    );
  }

  async findOneForUser(userId: string, role: string, id: string) {
    await this.completeExpiredBookings();
    const booking = await this.getBookingOrFail(id);
    this.assertParticipant(booking, userId, role);
    return presentBooking(booking);
  }

  async decide(
    ownerId: string,
    id: string,
    approve: boolean,
    dto: BookingDecisionDto,
  ) {
    const current = await this.getBookingOrFail(id);
    if (current.apartment.ownerId !== ownerId) {
      throw new ForbiddenException(
        "Only the apartment owner can decide this booking",
      );
    }
    if (current.status !== "pending_owner") {
      throw new ConflictException("Booking is not waiting for owner decision");
    }
    const booking = await this.bookingsRepository.applyOwnerDecision(id, {
      approve,
      reason: dto.reason ?? null,
      paymentStatus: approve
        ? this.paymentStatusFor(current.paymentMethod)
        : "not_required",
    });
    await this.notificationsService.create(
      booking.tenantId,
      approve ? "booking_approved" : "booking_rejected",
      approve ? "تم قبول الحجز" : "تم رفض الحجز",
      approve
        ? `تم قبول حجزك في ${booking.apartment.title}.`
        : `تم رفض حجزك في ${booking.apartment.title}.`,
      booking.id,
    );
    return presentBooking(booking);
  }

  async modify(tenantId: string, id: string, dto: ModifyBookingDto) {
    this.validatePeriod(dto.checkIn, dto.checkOut);
    const booking = await this.runAtomically(() =>
      this.bookingsRepository.requestModificationAtomically({
        bookingId: id,
        tenantId,
        checkIn: parseDateOnly(dto.checkIn, "checkIn"),
        checkOut: parseDateOnly(dto.checkOut, "checkOut"),
        guests: dto.guests,
      }),
    );

    await this.notificationsService.create(
      booking.apartment.ownerId,
      "booking_modification_requested",
      "طلب تعديل حجز",
      `طلب المستأجر تعديل حجز ${booking.apartment.title}.`,
      booking.id,
    );
    return presentBooking(booking);
  }

  async decideModification(
    ownerId: string,
    id: string,
    approve: boolean,
    dto: BookingDecisionDto,
  ) {
    const booking = await this.runAtomically(() =>
      this.bookingsRepository.decideModificationAtomically({
        bookingId: id,
        ownerId,
        approve,
        reason: dto.reason ?? null,
      }),
    );

    await this.notificationsService.create(
      booking.tenantId,
      approve
        ? "booking_modification_approved"
        : "booking_modification_rejected",
      approve ? "تم قبول تعديل الحجز" : "تم رفض تعديل الحجز",
      approve
        ? "تم تطبيق تواريخ الحجز الجديدة."
        : "بقي الحجز على تواريخه الأصلية.",
      booking.id,
    );
    return presentBooking(booking);
  }

  async cancel(
    userId: string,
    role: string,
    id: string,
    dto: CancelBookingDto,
  ) {
    const current = await this.getBookingOrFail(id);
    this.assertParticipant(current, userId, role);
    if (
      current.status === "cancelled" ||
      current.status === "rejected" ||
      current.status === "completed"
    ) {
      throw new ConflictException("This booking cannot be cancelled");
    }
    const booking = await this.bookingsRepository.cancelBooking(
      id,
      dto.reason ?? null,
    );
    const recipientId =
      userId === booking.tenantId
        ? booking.apartment.ownerId
        : booking.tenantId;
    await this.notificationsService.create(
      recipientId,
      "booking_cancelled",
      "تم إلغاء الحجز",
      `تم إلغاء حجز ${booking.apartment.title}.`,
      booking.id,
    );
    return presentBooking(booking);
  }

  async completeExpiredBookings() {
    await this.bookingsRepository.completeExpiredBookings(todayUtcDate());
  }

  private async getBookingOrFail(id: string): Promise<BookingWithRelations> {
    const booking = await this.bookingsRepository.findBookingById(id);
    if (!booking) throw new NotFoundException("Booking not found");
    return booking;
  }

  private assertParticipant(
    booking: BookingWithRelations,
    userId: string,
    role: string,
  ) {
    if (role === "admin") return;
    if (booking.tenantId !== userId && booking.apartment.ownerId !== userId) {
      throw new ForbiddenException("You are not part of this booking");
    }
  }

  private validatePeriod(checkIn: string, checkOut: string): number {
    const nights = nightsBetween(checkIn, checkOut);
    if (nights <= 0)
      throw new BadRequestException("checkOut must be after checkIn");
    if (checkIn < todayDateOnly()) {
      throw new BadRequestException("checkIn cannot be in the past");
    }
    return nights;
  }

  private paymentStatusFor(paymentMethod: string): string {
    return paymentMethod === "cash" ? "pay_on_arrival" : "pending_verification";
  }

  /** Translate repository domain errors into the API's HTTP errors. */
  private async runAtomically<T>(operation: () => Promise<T>): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      if (
        error instanceof ApartmentNotFoundError ||
        error instanceof BookingNotFoundError
      ) {
        throw new NotFoundException(error.message);
      }
      if (error instanceof GuestsExceedCapacityError) {
        throw new BadRequestException(error.message);
      }
      if (
        error instanceof NotBookingTenantError ||
        error instanceof NotBookingOwnerError
      ) {
        throw new ForbiddenException(error.message);
      }
      if (
        error instanceof BookingOverlapError ||
        error instanceof BookingNotModifiableError ||
        error instanceof NoPendingModificationError
      ) {
        throw new ConflictException(error.message);
      }
      throw error;
    }
  }
}
