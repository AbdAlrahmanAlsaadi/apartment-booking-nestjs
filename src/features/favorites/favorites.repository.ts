import { Injectable } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { PrismaService } from "../../database/prisma.service";

const favoriteInclude = {
  apartment: { include: { owner: true } },
} satisfies Prisma.FavoriteInclude;

export type FavoriteWithApartment = Prisma.FavoriteGetPayload<{
  include: typeof favoriteInclude;
}>;

/** Database access for favourite apartments. */
@Injectable()
export class FavoritesRepository {
  constructor(private readonly prisma: PrismaService) {}

  listFavorites(userId: string) {
    return this.prisma.favorite.findMany({
      where: { userId, apartment: { isActive: true } },
      include: favoriteInclude,
      orderBy: { createdAt: "desc" },
    });
  }

  findActiveApartment(apartmentId: string) {
    return this.prisma.apartment.findFirst({
      where: { id: apartmentId, isActive: true },
      select: { id: true },
    });
  }

  /** Adding an already-favourited apartment is a no-op, not an error. */
  upsertFavorite(userId: string, apartmentId: string) {
    return this.prisma.favorite.upsert({
      where: { userId_apartmentId: { userId, apartmentId } },
      create: { userId, apartmentId },
      update: {},
      include: favoriteInclude,
    });
  }

  removeFavorite(userId: string, apartmentId: string) {
    return this.prisma.favorite.deleteMany({ where: { userId, apartmentId } });
  }
}
