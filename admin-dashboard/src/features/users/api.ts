
import { api, apiBlob, qs } from "../../shared/api/client";
import { Paginated, User } from "../../shared/api/types";
export interface UsersQuery { status?: string; role?: string; search?: string; page: number; limit?: number; }
export const listUsers = (q: UsersQuery) => api<Paginated<User>>(`/admin/users${qs({ ...q, limit: q.limit ?? 10 })}`);
export const approveUser = (id: string) => api<User>(`/admin/users/${id}/approve`, { method: "PATCH" });
export const rejectUser = (id: string, reason: string) =>
  api<User>(`/admin/users/${id}/reject`, { method: "PATCH", body: JSON.stringify({ reason }) });
export const deleteUser = (id: string) => api(`/admin/users/${id}`, { method: "DELETE" });
export const identityImage = (id: string) => apiBlob(`/admin/users/${id}/identity-image`);
