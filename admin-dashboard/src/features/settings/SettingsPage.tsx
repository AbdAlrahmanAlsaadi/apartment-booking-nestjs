
import { FormEvent, useState } from "react";
import { PageHead } from "../../shared/components/ui";
import { fmtDate, roleLabel } from "../../shared/lib/format";
import { useAuth } from "../auth/AuthContext";
import { useUpdatePreferences, useUpdateProfile } from "./hooks";
import { useTheme, Theme } from "../../shared/theme/ThemeContext";

export default function SettingsPage() {
  const { user, setUser } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName || "");
  const [lastName, setLastName] = useState(user?.lastName || "");
  const [language, setLanguage] = useState(user?.language || "ar");
  const [theme, setTheme] = useState(user?.theme || "light");
  const [notice, setNotice] = useState(""); const [error, setError] = useState("");
  const profile = useUpdateProfile(); const prefs = useUpdatePreferences(); const { setTheme: applyTheme } = useTheme();

  async function save(e: FormEvent) {
    e.preventDefault(); setNotice(""); setError("");
    try {
      const updated = await profile.mutateAsync({ firstName: firstName.trim(), lastName: lastName.trim() });
      const withPrefs = await prefs.mutateAsync({ language, theme });
      setUser({ ...updated, ...withPrefs }); setNotice("تم حفظ الإعدادات بنجاح");
    } catch (err) { setError(err instanceof Error ? err.message : "تعذّر الحفظ"); }
  }
  if (!user) return null;
  return (
    <>
      <PageHead title="الإعدادات" sub="بيانات حساب الأدمن وتفضيلاته" />
      {notice && <div className="alert alert-ok">{notice}</div>}
      {error && <div className="alert alert-error">{error}</div>}
      <div className="grid-2">
        <form className="card pad" onSubmit={save}>
          <h2 style={{ fontSize: 17, color: "var(--heading)", marginBottom: 18 }}>الملف الشخصي</h2>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            <div><label className="lbl" htmlFor="fn">الاسم الأول</label>
              <input id="fn" className="input" style={{ width: "100%" }} value={firstName} onChange={(e) => setFirstName(e.target.value)} required /></div>
            <div><label className="lbl" htmlFor="ln">الكنية</label>
              <input id="ln" className="input" style={{ width: "100%" }} value={lastName} onChange={(e) => setLastName(e.target.value)} required /></div>
            <div><label className="lbl" htmlFor="lang">اللغة</label>
              <select id="lang" className="input" style={{ width: "100%" }} value={language} onChange={(e) => setLanguage(e.target.value)}>
                <option value="ar">العربية</option><option value="en">English</option></select></div>
            <div><label className="lbl" htmlFor="theme">المظهر</label>
              <select id="theme" className="input" style={{ width: "100%" }} value={theme} onChange={(e) => { setTheme(e.target.value); applyTheme(e.target.value as Theme); }}>
                <option value="light">فاتح</option><option value="dark">داكن</option></select></div>
          </div>
          <button className="btn btn-primary" style={{ marginTop: 20 }} disabled={profile.isPending || prefs.isPending}>
            {profile.isPending || prefs.isPending ? "جارٍ الحفظ…" : "حفظ التغييرات"}</button>
        </form>
        <div className="card pad">
          <h2 style={{ fontSize: 17, color: "var(--heading)", marginBottom: 18 }}>معلومات الحساب</h2>
          <dl className="detail-grid" style={{ gridTemplateColumns: "1fr" }}>
            <div><dt>الاسم الكامل</dt><dd>{user.fullName}</dd></div>
            <div><dt>رقم الهاتف</dt><dd dir="ltr" style={{ textAlign: "right" }}>{user.phone}</dd></div>
            <div><dt>الدور</dt><dd>{roleLabel[user.role]}</dd></div>
            <div><dt>تاريخ إنشاء الحساب</dt><dd>{fmtDate(user.createdAt)}</dd></div>
          </dl>
        </div>
      </div>
    </>
  );
}
