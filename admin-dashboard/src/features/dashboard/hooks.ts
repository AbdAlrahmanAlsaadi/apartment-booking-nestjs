import { useQuery } from "@tanstack/react-query";
import { getApartmentsOverview, getBookingStatusCounts, getPendingUsers, getStats, getUnreadCount, getUserStatusCounts } from "./api";
export const useStats = () => useQuery({ queryKey: ["stats"], queryFn: getStats });
export const usePendingUsers = () => useQuery({ queryKey: ["users", "pending-preview"], queryFn: getPendingUsers });
export const useUserStatusCounts = () => useQuery({ queryKey: ["users", "status-counts"], queryFn: getUserStatusCounts });
export const useApartmentsOverview = () => useQuery({ queryKey: ["apartments", "overview"], queryFn: getApartmentsOverview });
export const useBookingStatusCounts = () => useQuery({ queryKey: ["bookings", "status-counts"], queryFn: getBookingStatusCounts, retry: false });
export const useUnread = () => useQuery({ queryKey: ["notifications", "unread-count"], queryFn: getUnreadCount });
