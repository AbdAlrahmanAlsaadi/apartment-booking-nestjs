
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as bookingsApi from "./api";
export const useBookings = (q: bookingsApi.BookingsQuery) =>
  useQuery({ queryKey: ["bookings", q], queryFn: () => bookingsApi.listBookings(q) });
export function useCancelBooking() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; reason: string }) => bookingsApi.cancelBooking(v.id, v.reason),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["bookings"] }); qc.invalidateQueries({ queryKey: ["stats"] }); },
  });
}
