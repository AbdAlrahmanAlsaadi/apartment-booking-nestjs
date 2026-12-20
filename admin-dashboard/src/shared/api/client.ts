
const BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) || "/api/v1";
let accessToken: string | null = null;
export const setAccessToken = (t: string | null) => { accessToken = t; };
export const getRefreshToken = () => localStorage.getItem("admin_refresh_token");
export const setRefreshToken = (t: string | null) =>
  t ? localStorage.setItem("admin_refresh_token", t) : localStorage.removeItem("admin_refresh_token");

export class ApiError extends Error { constructor(public status: number, message: string) { super(message); } }

async function parseError(res: Response): Promise<ApiError> {
  let msg = `حدث خطأ (${res.status})`;
  try { const j = await res.json(); msg = Array.isArray(j.message) ? j.message.join("، ") : j.message || msg; } catch { /* ignore */ }
  return new ApiError(res.status, msg);
}

async function refresh(): Promise<boolean> {
  const rt = getRefreshToken(); if (!rt) return false;
  const res = await fetch(`${BASE}/auth/refresh`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ refreshToken: rt }) });
  if (!res.ok) { setRefreshToken(null); setAccessToken(null); return false; }
  const j = await res.json(); setAccessToken(j.accessToken); if (j.refreshToken) setRefreshToken(j.refreshToken);
  return true;
}

export async function api<T>(path: string, options: RequestInit = {}, retry = true): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const res = await fetch(`${BASE}${path}`, { ...options, headers });
  if (res.status === 401 && retry && path !== "/auth/login" && path !== "/auth/refresh") {
    if (await refresh()) return api<T>(path, options, false);
    window.dispatchEvent(new Event("admin:unauthorized"));
  }
  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export async function apiBlob(path: string): Promise<Blob> {
  const headers = new Headers(); if (accessToken) headers.set("Authorization", `Bearer ${accessToken}`);
  const res = await fetch(`${BASE}${path}`, { headers });
  if (!res.ok) throw await parseError(res);
  return res.blob();
}

export function qs(params: Record<string, string | number | undefined>): string {
  const u = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== "") u.set(k, String(v)); });
  const s = u.toString(); return s ? `?${s}` : "";
}
export const mediaUrl = (p: string | null) => (!p ? null : p.startsWith("http") ? p : p);
