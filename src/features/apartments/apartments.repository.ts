import { Injectable } from "@nestjs/common";
import { BookingStatus, Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";
import { ApartmentFilterDto } from "./dto/apartment-filter.dto";

const ACTIVE_BOOKING_STATUSES = [
  BookingStatus.pending_owner,
  BookingStatus.approved,
  BookingStatus.modification_pending,
];

const apartmentInclude = { owner: true } satisfies Prisma.ApartmentInclude;

export type ApartmentWithOwner = Prisma.ApartmentGetPayload<{
  include: typeof apartmentInclude;
}>;

/** Database access for apartments, including the public search query. */
@Injectable()
export class ApartmentsRepository {
  constructor(private readonly prisma: PrismaService) {}

  createApartment(data: Prisma.ApartmentUncheckedCreateInput) {
    return this.prisma.apartment.create({
      data,
      include: apartmentInclude,
    });
  }

  async searchApartments(
    filters: ApartmentFilterDto,
    availability: { checkIn: Date; checkOut: Date } | null,
    pagination: { page: number; limit: number },
  ) {
    const where: Prisma.ApartmentWhereInput = { isActive: true };

    if (filters.governorate) where.governorate = filters.governorate;
    if (filters.city) where.city = filters.city;
    if (filters.minPrice !== undefined || filters.maxPrice !== undefined) {
      where.pricePerNight = {
        ...(filters.minPrice !== undefined ? { gte: filters.minPrice } : {}),
        ...(filters.maxPrice !== undefined ? { lte: filters.maxPrice } : {}),
      };
    }
    if (filters.rooms !== undefined) where.rooms = { gte: filters.rooms };
    if (filters.bathrooms !== undefined)
      where.bathrooms = { gte: filters.bathrooms };
    if (filters.guests !== undefined) where.maxGuests = { gte: filters.guests };
    if (filters.minArea !== undefined) where.areaSqm = { gte: filters.minArea };
    if (filters.minRating !== undefined)
      where.averageRating = { gte: filters.minRating };
    if (filters.amenities?.length)
      where.amenities = { hasEvery: filters.amenities };
    if (filters.search) {
      where.OR = [
        { title: { contains: filters.search, mode: "insensitive" } },
        { description: { contains: filters.search, mode: "insensitive" } },
        { address: { contains: filters.search, mode: "insensitive" } },
        { city: { contains: filters.search, mode: "insensitive" } },
      ];
    }
    if (availability) {
      where.bookings = {
        none: {
          status: { in: ACTIVE_BOOKING_STATUSES },
          checkIn: { lt: availability.checkOut },
          checkOut: { gt: availability.checkIn },
        },
      };
    }

    const orderBy: Prisma.ApartmentOrderByWithRelationInput =
      filters.sort === "price_asc"
        ? { pricePerNight: "asc" }
        : filters.sort === "price_desc"
          ? { pricePerNight: "desc" }
          : filters.sort === "rating_desc"
            ? { averageRating: "desc" }
            : { createdAt: "desc" };

    const [apartments, total] = await this.prisma.$transaction([
      this.prisma.apartment.findMany({
        where,
        include: apartmentInclude,
        orderBy,
        skip: (pagination.page - 1) * pagination.limit,
        take: pagination.limit,
      }),
      this.prisma.apartment.count({ where }),
    ]);
    return { apartments, total };
  }

  listApartmentsByOwner(ownerId: string) {
    return this.prisma.apartment.findMany({
      where: { ownerId },
      include: apartmentInclude,
      orderBy: { createdAt: "desc" },
    });
  }

  findActiveApartmentById(id: string) {
    return this.prisma.apartment.findFirst({
      where: { id, isActive: true },
      include: apartmentInclude,
    });
  }

  findApartmentById(id: string) {
    return this.prisma.apartment.findUnique({ where: { id } });
  }

  updateApartment(id: string, data: Prisma.ApartmentUpdateInput) {
    return this.prisma.apartment.update({
      where: { id },
      data,
      include: apartmentInclude,
    });
  }

  deactivateApartment(id: string) {
    return this.prisma.apartment.update({
      where: { id },
      data: { isActive: false },
    });
  }
}
