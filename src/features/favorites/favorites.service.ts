import { Injectable, NotFoundException } from "@nestjs/common";
import { presentApartment } from "../../common/utils/presenters";
import {
  FavoriteWithApartment,
  FavoritesRepository,
} from "./favorites.repository";

@Injectable()
export class FavoritesService {
  constructor(private readonly favoritesRepository: FavoritesRepository) {}

  async list(userId: string) {
    const favorites = await this.favoritesRepository.listFavorites(userId);
    return favorites.map((favorite) => this.presentFavorite(favorite));
  }

  async add(userId: string, apartmentId: string) {
    const apartment =
      await this.favoritesRepository.findActiveApartment(apartmentId);
    if (!apartment) throw new NotFoundException("Apartment not found");
    const favorite = await this.favoritesRepository.upsertFavorite(
      userId,
      apartmentId,
    );
    return this.presentFavorite(favorite);
  }

  async remove(userId: string, apartmentId: string) {
    await this.favoritesRepository.removeFavorite(userId, apartmentId);
    return { message: "Apartment removed from favorites" };
  }

  private presentFavorite(favorite: FavoriteWithApartment) {
    return {
      id: favorite.id,
      createdAt: favorite.createdAt,
      apartment: presentApartment(favorite.apartment),
    };
  }
}
