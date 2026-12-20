
import { api, qs } from "../../shared/api/client";
import { Apartment, Paginated } from "../../shared/api/types";
export interface ApartmentsQuery { search?: string; governorate?: string; page: number; limit?: number; }
export const listApartments = (q: ApartmentsQuery) =>
  api<Paginated<Apartment>>(`/apartments${qs({ ...q, limit: q.limit ?? 12 })}`);
export const listAllApartments = () => api<Paginated<Apartment>>("/apartments?limit=100");
