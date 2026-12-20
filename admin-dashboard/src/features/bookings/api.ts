
import { api, qs } from "../../shared/api/client";
import { Booking, Paginated } from "../../shared/api/types";
export interface BookingsQuery { status?: string; search?: string; page: number; limit?: number; }
export const listBookings = (q: BookingsQuery) =>
  api<Paginated<Booking>>(`/admin/bookings${qs({ ...q, limit: q.limit ?? 10 })}`);
export const cancelBooking = (id: string, reason: string) =>
  api<Booking>(`/bookings/${id}/cancel`, { method: "PATCH", body: JSON.stringify({ reason }) });
