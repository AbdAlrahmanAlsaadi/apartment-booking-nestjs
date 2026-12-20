
import { api } from "../../shared/api/client";
import { User } from "../../shared/api/types";
export const updateProfile = (v: { firstName: string; lastName: string }) =>
  api<User>("/users/me", { method: "PATCH", body: JSON.stringify(v) });
export const updatePreferences = (v: { language: string; theme: string }) =>
  api<User>("/users/me/preferences", { method: "PATCH", body: JSON.stringify(v) });
