
import { Navigate, NavLink, Outlet, Route, Routes, useLocation } from "react-router-dom";
import { IconActionButton, ToastProvider } from "../shared/components/ui";
import { AuthProvider, useAuth } from "../features/auth/AuthContext";
import LoginPage from "../features/auth/LoginPage";
import ApartmentsPage from "../features/apartments/ApartmentsPage";
import BookingsPage from "../features/bookings/BookingsPage";
import DashboardPage from "../features/dashboard/DashboardPage";
import NotificationsPage from "../features/notifications/NotificationsPage";
import { useUnreadCount } from "../features/notifications/hooks";
import ReviewsPage from "../features/reviews/ReviewsPage";
import SettingsPage from "../features/settings/SettingsPage";
import UsersPage from "../features/users/UsersPage";
import { initials } from "../shared/lib/format";
import { ThemeToggle, useTheme, Theme } from "../shared/theme/ThemeContext";
import { updatePreferences } from "../features/settings/api";
import { useEffect, useRef } from "react";

const I = (d: string) => (
  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);
const nav = [
  { to: "/", label: "نظرة عامة", icon: I("M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z"), end: true },
  { to: "/users", label: "المستخدمون", icon: I("M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8") },
  { to: "/apartments", label: "الشقق", icon: I("M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6") },
  { to: "/bookings", label: "الحجوزات", icon: I("M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3 10h18M8 3v4M16 3v4") },
  { to: "/reviews", label: "التقييمات", icon: I("M12 3l2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9 6.6 19.8l1.1-6.1L3.2 9.4l6.1-.8z") },
  { to: "/notifications", label: "الإشعارات", icon: I("M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8M10.3 21a2 2 0 0 0 3.4 0") },
  { to: "/settings", label: "الإعدادات", icon: I("M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.9 2.9l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.9-2.9l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.9-2.9l.1.1a1.7 1.7 0 0 0 1.9.3h0a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.5h0a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.9 2.9l-.1.1a1.7 1.7 0 0 0-.3 1.9v0a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.4 1z") },
];

function Layout() {
  const { user, signOut, setUser } = useAuth();
  const { setTheme } = useTheme();
  const syncedFor = useRef<string>("");
  useEffect(() => {
    if (user && syncedFor.current !== user.id) {
      syncedFor.current = user.id;
      if (user.theme === "dark" || user.theme === "light") setTheme(user.theme);
    }
  }, [user, setTheme]);
  const persistTheme = (t: Theme) => {
    if (!user) return;
    updatePreferences({ language: user.language || "ar", theme: t })
      .then((u) => setUser({ ...user, ...u })).catch(() => {});
  };
  const unread = useUnreadCount();
  if (!user) return null;
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg>
          </div>
          <div className="brand-name">حجز الشقق</div>
          <div className="brand-sub">لوحة تحكم مدير النظام</div>
        </div>
        <nav className="nav">
          <div className="nav-label">الإدارة</div>
          {nav.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => (isActive ? "active" : "")}>
              {n.icon}{n.label}
              {n.to === "/notifications" && !!unread.data?.unreadCount && <span className="count">{unread.data.unreadCount}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="side-user">
          <div className="avatar">{initials(user.fullName)}</div>
          <div className="who"><b>{user.fullName}</b><span>مدير النظام</span></div>
          <IconActionButton icon="logout" label="تسجيل الخروج" tone="slate" className="action-on-dark" onClick={signOut} />
        </div>
      </aside>
      <main className="main"><div className="topbar"><ThemeToggle onToggle={persistTheme} /></div><div key={useLocation().pathname} className="page-enter"><Outlet /></div></main>
    </div>
  );
}

function Protected() {
  const { user, loading } = useAuth();
  if (loading) return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--muted)" }}>جارٍ التحقق من الجلسة…</div>;
  return user ? <Layout /> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider><ToastProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<Protected />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/users" element={<UsersPage />} />
          <Route path="/apartments" element={<ApartmentsPage />} />
          <Route path="/bookings" element={<BookingsPage />} />
          <Route path="/reviews" element={<ReviewsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </ToastProvider></AuthProvider>
  );
}
