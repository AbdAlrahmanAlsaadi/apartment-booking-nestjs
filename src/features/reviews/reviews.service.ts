import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { normalizePagination, paginate } from "../../common/utils/pagination";
import { publicUserSummary } from "../../common/utils/presenters";
import { BookingsService } from "../bookings/bookings.service";
import { NotificationsService } from "../notifications/notifications.service";
import { CreateReviewDto } from "./dto/review.dto";
import { ReviewWithTenant, ReviewsRepository } from "./reviews.repository";

@Injectable()
export class ReviewsService {
  constructor(
    private readonly reviewsRepository: ReviewsRepository,
    private readonly bookingsService: BookingsService,
    private readonly notificationsService: NotificationsService,
  ) {}

  async create(tenantId: string, dto: CreateReviewDto) {
    await this.bookingsService.completeExpiredBookings();
    const booking = await this.reviewsRepository.findBookingForReview(
      dto.bookingId,
    );
    if (!booking) throw new NotFoundException("Booking not found");
    if (booking.tenantId !== tenantId) {
      throw new ForbiddenException("You can only review your own booking");
    }
    if (booking.status !== "completed") {
      throw new BadRequestException(
        "You can review only after the stay is completed",
      );
    }
    const existing = await this.reviewsRepository.findReviewByBookingId(
      dto.bookingId,
    );
    if (existing)
      throw new ConflictException("This booking was already reviewed");

    const review =
      await this.reviewsRepository.createReviewAndRefreshApartmentRating({
        bookingId: booking.id,
        tenantId,
        apartmentId: booking.apartmentId,
        rating: dto.rating,
        comment: dto.comment ?? null,
      });

    await this.notificationsService.create(
      booking.apartment.ownerId,
      "review_created",
      "تقييم جديد لشقتك",
      `حصلت شقتك ${booking.apartment.title} على تقييم ${dto.rating} من 5.`,
      review.id,
    );
    return this.presentReview(review);
  }

  async listForApartment(apartmentId: string, page?: number, limit?: number) {
    const pagination = normalizePagination(page, limit);
    const { reviews, total } =
      await this.reviewsRepository.listReviewsForApartment(
        apartmentId,
        pagination,
      );
    return paginate(
      reviews.map((review) => this.presentReview(review)),
      total,
      pagination.page,
      pagination.limit,
    );
  }

  private presentReview(review: ReviewWithTenant) {
    return { ...review, tenant: publicUserSummary(review.tenant) };
  }
}
