
import { api, setAccessToken, setRefreshToken } from "../../shared/api/client";
import { User } from "../../shared/api/types";

interface LoginResponse { accessToken: string; refreshToken: string; user: User; }

export async function login(phone: string, password: string): Promise<User> {
  const res = await api<LoginResponse>("/auth/login", { method: "POST", body: JSON.stringify({ phone, password }) });
  if (res.user.role !== "admin") throw new Error("هذا الحساب ليس حساب مدير نظام، الدخول للأدمن فقط.");
  setAccessToken(res.accessToken); setRefreshToken(res.refreshToken);
  return res.user;
}
export const me = () => api<User>("/auth/me");
export async function logout() {
  try { await api("/auth/logout", { method: "POST" }); } catch { /* session may already be gone */ }
  setAccessToken(null); setRefreshToken(null);
}
export async function restoreSession(): Promise<User | null> {
  try { const user = await me(); return user.role === "admin" ? user : null; }
  catch { return null; }
}
