import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";

const reviewInclude = { tenant: true } satisfies Prisma.ReviewInclude;

export type ReviewWithTenant = Prisma.ReviewGetPayload<{
  include: typeof reviewInclude;
}>;

/** Database access for apartment reviews. */
@Injectable()
export class ReviewsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findBookingForReview(bookingId: string) {
    return this.prisma.booking.findUnique({
      where: { id: bookingId },
      include: { apartment: true },
    });
  }

  findReviewByBookingId(bookingId: string) {
    return this.prisma.review.findUnique({ where: { bookingId } });
  }

  /**
   * Insert the review and refresh the apartment's cached rating in one
   * transaction so the two can never drift apart.
   */
  createReviewAndRefreshApartmentRating(data: {
    bookingId: string;
    tenantId: string;
    apartmentId: string;
    rating: number;
    comment: string | null;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.review.create({
        data,
        include: reviewInclude,
      });
      const aggregate = await tx.review.aggregate({
        where: { apartmentId: data.apartmentId },
        _avg: { rating: true },
        _count: { rating: true },
      });
      await tx.apartment.update({
        where: { id: data.apartmentId },
        data: {
          averageRating: Number((aggregate._avg.rating || 0).toFixed(2)),
          reviewCount: aggregate._count.rating,
        },
      });
      return created;
    });
  }

  async listReviewsForApartment(
    apartmentId: string,
    pagination: { page: number; limit: number },
  ) {
    const [reviews, total] = await this.prisma.$transaction([
      this.prisma.review.findMany({
        where: { apartmentId },
        include: reviewInclude,
        orderBy: { createdAt: "desc" },
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.review.count({ where: { apartmentId } }),
    ]);
    return { reviews, total };
  }
}
