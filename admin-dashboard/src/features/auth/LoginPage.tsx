
import { FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { ThemeToggle } from "../../shared/theme/ThemeContext";

export default function LoginPage() {
  const { signIn } = useAuth(); const navigate = useNavigate();
  const [phone, setPhone] = useState("+963900000001");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault(); setBusy(true); setError("");
    try { await signIn(phone.trim(), password); navigate("/"); }
    catch (err) { setError(err instanceof Error ? err.message : "تعذّر تسجيل الدخول"); }
    finally { setBusy(false); }
  }
  return (
    <div className="login-shell">
      <section className="login-side login-photo">
        <div className="login-photo-inner">
          <div className="brand-mark" style={{ width: 52, height: 52 }}>
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg>
          </div>
          <p className="login-kicker">منصة حجز الشقق</p><h1>لوحة تحكم<br/>مدير النظام</h1>
          <p className="lead">إدارة المستخدمين والشقق والحجوزات والتقييمات لمنصة حجز الشقق، من مكان واحد وببيانات حية.</p>
          <ul className="login-points">
            <li><i>✓</i> مراجعة طلبات التسجيل وصور الهوية</li>
            <li><i>✓</i> متابعة كل الحجوزات وحالاتها</li>
            <li><i>✓</i> إحصائيات فورية عن المنصة</li>
          </ul>
        </div>
        <p style={{ color: "#6f8cae", fontSize: 13, position: "relative", zIndex: 1 }}>الدخول مخصص لمدير النظام فقط</p>
      </section>
      <section className="login-form" style={{ position: "relative" }}><ThemeToggle className="login-theme" />
        <form className="login-card reveal" onSubmit={submit}>
          <h2>تسجيل الدخول</h2>
          <p className="sub">أدخل رقم هاتف الأدمن وكلمة السر للمتابعة</p>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="group">
            <label className="lbl" htmlFor="phone">رقم الهاتف</label>
            <input id="phone" className="input" dir="ltr" style={{ textAlign: "left" }} value={phone} onChange={(e) => setPhone(e.target.value)} required autoComplete="username" />
          </div>
          <div className="group">
            <label className="lbl" htmlFor="password">كلمة السر</label>
            <input id="password" className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" placeholder="••••••••" />
          </div>
          <button className="btn btn-primary" disabled={busy}>{busy ? "جارٍ الدخول…" : "دخول إلى اللوحة"}</button>
        </form>
      </section>
    </div>
  );
}
