
import { api, qs } from "../../shared/api/client";
import { Paginated, Review } from "../../shared/api/types";
export const listReviews = (apartmentId: string, page: number) =>
  api<Paginated<Review>>(`/reviews/apartment/${apartmentId}${qs({ page, limit: 10 })}`);
