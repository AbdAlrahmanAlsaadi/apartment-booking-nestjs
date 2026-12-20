
import { api, qs } from "../../shared/api/client";
import { AppNotification, Paginated } from "../../shared/api/types";
export const listNotifications = (page: number, unreadOnly: boolean) =>
  api<Paginated<AppNotification>>(`/notifications${qs({ page, limit: 15, unreadOnly: unreadOnly ? "true" : undefined })}`);
export const unreadCount = () => api<{ unreadCount: number }>("/notifications/unread-count");
export const markRead = (id: string) => api(`/notifications/${id}/read`, { method: "PATCH" });
export const markAllRead = () => api("/notifications/read-all", { method: "PATCH" });
