
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as notifApi from "./api";
export const useNotifications = (page: number, unreadOnly: boolean) =>
  useQuery({ queryKey: ["notifications", page, unreadOnly], queryFn: () => notifApi.listNotifications(page, unreadOnly) });
export const useUnreadCount = () =>
  useQuery({ queryKey: ["notifications", "unread-count"], queryFn: notifApi.unreadCount, refetchInterval: 60000 });
export function useNotificationActions() {
  const qc = useQueryClient();
  const invalidate = () => qc.invalidateQueries({ queryKey: ["notifications"] });
  return {
    markRead: useMutation({ mutationFn: notifApi.markRead, onSuccess: invalidate }),
    markAllRead: useMutation({ mutationFn: notifApi.markAllRead, onSuccess: invalidate }),
  };
}
