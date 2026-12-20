import { api } from "../../shared/api/client";
import { Apartment, Paginated, Stats, User } from "../../shared/api/types";
export const getStats = () => api<Stats>("/admin/stats");
export const getPendingUsers = () => api<Paginated<User>>("/admin/users?status=pending&limit=5");
const userTotal = async (status: string) =>
  (await api<Paginated<User>>(`/admin/users?status=${status}&limit=1`)).pagination.total;
export const getUserStatusCounts = async () => {
  const [approved, pending, rejected] = await Promise.all([
    userTotal("approved"), userTotal("pending"), userTotal("rejected"),
  ]);
  return { approved, pending, rejected };
};
export const getApartmentsOverview = () => api<Paginated<Apartment>>("/apartments?limit=100");
export const BOOKING_STATUSES = ["pending_owner","approved","completed","modification_pending","rejected","cancelled"] as const;
export const getBookingStatusCounts = async (): Promise<Record<string, number> | null> => {
  try {
    const totals = await Promise.all(BOOKING_STATUSES.map(async (st) =>
      (await api<Paginated<unknown>>(`/admin/bookings?status=${st}&limit=1`)).pagination.total));
    return Object.fromEntries(BOOKING_STATUSES.map((st, i) => [st, totals[i]]));
  } catch { return null; }
};
export const getUnreadCount = () => api<{ unreadCount: number }>("/notifications/unread-count");
