import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Badge, Empty, ErrorBox, IconActionButton, Loading, Modal, PageHead, useToast, userTone } from "../../shared/components/ui";
import { bookingStatusLabel, fmtDate, fmtNum, initials, roleLabel, userStatusLabel } from "../../shared/lib/format";
import { useUserActions } from "../users/hooks";
import { useApartmentsOverview, useBookingStatusCounts, usePendingUsers, useStats, useUnread, useUserStatusCounts } from "./hooks";

const icons = {
  users: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5M16 5.5a3.5 3.5 0 0 1 0 6M18.5 15.3c1.6.7 2.7 2.2 3 4.7"/></svg>,
  pending: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/></svg>,
  home: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M3 21h18M5 21V7l7-4 7 4v14M9 21v-6h6v6"/></svg>,
  calendar: <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>,
};

function CountUp({ value, decimals = 0 }: { value: number; decimals?: number }) {
  const [shown, setShown] = useState(0);
  const raf = useRef(0);
  useEffect(() => {
    const start = performance.now(), dur = 900;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / dur);
      setShown(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf.current);
  }, [value]);
  return <>{new Intl.NumberFormat("ar-SY", { minimumFractionDigits: decimals, maximumFractionDigits: decimals }).format(shown)}</>;
}

type Metric = "platform" | "users" | "bookings";
const metricTabs: { key: Metric; label: string }[] = [
  { key: "platform", label: "المنصة" },
  { key: "users", label: "المستخدمون" },
  { key: "bookings", label: "الحجوزات" },
];

export default function DashboardPage() {
  const stats = useStats();
  const pending = usePendingUsers();
  const userCounts = useUserStatusCounts();
  const apartments = useApartmentsOverview();
  const bookingCounts = useBookingStatusCounts();
  const unread = useUnread();
  const actions = useUserActions();
  const toast = useToast();
  const [metric, setMetric] = useState<Metric>("platform");
  const [hoverBar, setHoverBar] = useState<string | null>(null);
  const [hoverSeg, setHoverSeg] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<{ id: string; name: string } | null>(null);
  const [reason, setReason] = useState("");

  const aptStats = useMemo(() => {
    const list = apartments.data?.data ?? [];
    const rated = list.filter((a) => a.reviewCount > 0);
    const avg = rated.length ? rated.reduce((sum, a) => sum + a.averageRating, 0) / rated.length : 0;
    const byGov = new Map<string, number>();
    list.forEach((a) => byGov.set(a.governorate, (byGov.get(a.governorate) ?? 0) + 1));
    return { avg, rated: rated.length, govs: [...byGov.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5) };
  }, [apartments.data]);

  if (stats.isLoading) return <><PageHead title="نظرة عامة" /><Loading rows={6} /></>;
  if (stats.isError) return <><PageHead title="نظرة عامة" /><ErrorBox message={(stats.error as Error).message} retry={() => stats.refetch()} /></>;
  const s = stats.data!;
  const uc = userCounts.data;
  const acceptRate = uc && uc.approved + uc.rejected > 0 ? Math.round((uc.approved / (uc.approved + uc.rejected)) * 100) : null;

  const cards = [
    { label: "إجمالي المستخدمين", value: s.users, note: `${fmtNum(s.owners)} مالك · ${fmtNum(s.tenants)} مستأجر`, icon: icons.users, gold: false, to: "/users" },
    { label: "طلبات بانتظار الموافقة", value: s.pendingUsers, note: "تحتاج مراجعة الأدمن", icon: icons.pending, gold: true, to: "/users?status=pending" },
    { label: "الشقق المنشورة", value: s.apartments, note: "شقة نشطة على المنصة", icon: icons.home, gold: false, to: "/apartments" },
    { label: "إجمالي الحجوزات", value: s.bookings, note: "حجز منذ إطلاق المنصة", icon: icons.calendar, gold: false, to: "/bookings" },
  ];

  const barSets: Record<Metric, { label: string; value: number; gold?: boolean }[] | null> = {
    platform: [
      { label: "المستخدمون", value: s.users }, { label: "الملّاك", value: s.owners },
      { label: "المستأجرون", value: s.tenants }, { label: "الشقق", value: s.apartments },
      { label: "الحجوزات", value: s.bookings, gold: true },
    ],
    users: uc ? [
      { label: "مقبولون", value: uc.approved }, { label: "بانتظار الموافقة", value: uc.pending, gold: true },
      { label: "مرفوضون", value: uc.rejected }, { label: "ملّاك شقق", value: s.owners },
      { label: "مستأجرون", value: s.tenants },
    ] : null,
    bookings: bookingCounts.data
      ? Object.entries(bookingCounts.data).map(([st, value], i) => ({ label: bookingStatusLabel[st] ?? st, value, gold: i === 1 }))
      : null,
  };
  const bars = barSets[metric];
  const max = Math.max(...(bars?.map((b) => b.value) ?? [1]), 1);
  const barTotal = bars?.reduce((sum, b) => sum + b.value, 0) ?? 0;

  const segments = uc ? [
    { key: "approved", label: "مقبولون", value: uc.approved, color: "#3b82c4" },
    { key: "pending", label: "بانتظار الموافقة", value: uc.pending, color: "#c9a227" },
    { key: "rejected", label: "مرفوضون", value: uc.rejected, color: "#b3261e" },
  ] : [
    { key: "owners", label: "ملّاك شقق", value: s.owners, color: "#3b82c4" },
    { key: "tenants", label: "مستأجرون", value: s.tenants, color: "#3b82c4" },
  ];
  const segTotal = Math.max(segments.reduce((sum, x) => sum + x.value, 0), 1);
  const R = 54, C = 2 * Math.PI * R;
  let offset = 0;
  const arcs = segments.map((seg) => {
    const frac = seg.value / segTotal;
    const arc = { ...seg, dash: frac * C, start: offset, pct: Math.round(frac * 100) };
    offset += frac * C;
    return arc;
  });
  const activeSeg = arcs.find((a) => a.key === hoverSeg);

  const approve = (id: string, name: string) =>
    actions.approve.mutate(id, {
      onSuccess: () => toast(`تمت الموافقة على ${name}`),
      onError: (e) => toast((e as Error).message, "error"),
    });
  const reject = () => {
    if (!rejecting || !reason.trim()) return;
    actions.reject.mutate({ id: rejecting.id, reason: reason.trim() }, {
      onSuccess: () => { toast(`تم رفض طلب ${rejecting.name}`); setRejecting(null); setReason(""); },
      onError: (e) => toast((e as Error).message, "error"),
    });
  };

  return (
    <>
      <PageHead title="نظرة عامة" sub="إحصائيات حية وتفاعلية عن منصة حجز الشقق"
        action={<IconActionButton icon="refresh" label="تحديث البيانات" tone="slate" onClick={() => { stats.refetch(); pending.refetch(); userCounts.refetch(); toast("تم تحديث الإحصائيات"); }} />} />
      <div className="stats-grid">
        {cards.map((c, i) => (
          <Link key={c.label} to={c.to} className={`card stat reveal ${c.gold ? "gold" : ""}`} style={{ animationDelay: `${i * 70}ms` }}>
            <div className="stat-label">{c.label}<span className="stat-icon">{c.icon}</span></div>
            <div className="stat-value"><CountUp value={c.value} /></div>
            <div className="stat-note">{c.note}<span className="stat-go">عرض ←</span></div>
          </Link>
        ))}
      </div>

      <div className="mini-grid">
        {[
          { label: "متوسط تقييم الشقق", value: <CountUp value={aptStats.avg} decimals={1} />, note: `من ${fmtNum(aptStats.rated)} شقة مقيّمة`, to: "/reviews" },
          { label: "نسبة قبول التسجيلات", value: acceptRate === null ? "—" : <><CountUp value={acceptRate} />٪</>, note: uc ? `${fmtNum(uc.approved)} مقبول · ${fmtNum(uc.rejected)} مرفوض` : "جارٍ الحساب…", to: "/users" },
          { label: "إشعارات غير مقروءة", value: <CountUp value={unread.data?.unreadCount ?? 0} />, note: "إشعارات حساب الأدمن", to: "/notifications" },
          { label: "حجوزات لكل شقة", value: <CountUp value={s.apartments ? s.bookings / s.apartments : 0} decimals={1} />, note: "متوسط الحجوزات على الشقة", to: "/bookings" },
        ].map((m, i) => (
          <Link key={m.label} to={m.to} className="card mini-stat reveal" style={{ animationDelay: `${280 + i * 70}ms` }}>
            <span>{m.label}</span><b>{m.value}</b><small>{m.note}</small>
          </Link>
        ))}
      </div>

      <div className="grid-2">
        <div className="card reveal" style={{ animationDelay: "420ms" }}>
          <div className="card-head">
            <h2>أرقام المنصة</h2>
            <div className="segmented" role="tablist">
              {metricTabs.map((t) => (
                <button key={t.key} role="tab" aria-selected={metric === t.key}
                  className={metric === t.key ? "active" : ""} onClick={() => setMetric(t.key)}>{t.label}</button>
              ))}
            </div>
          </div>
          {bars ? (
            <div className="bars" key={metric}>
              {bars.map((b, i) => (
                <div className={`bar-row ${hoverBar === b.label ? "hovered" : ""}`} key={b.label}
                  onMouseEnter={() => setHoverBar(b.label)} onMouseLeave={() => setHoverBar(null)}>
                  <span>{b.label}</span>
                  <div className="bar-track">
                    <div className={`bar-fill ${b.gold ? "gold" : ""}`}
                      style={{ width: `${Math.max(3, (b.value / max) * 100)}%`, transitionDelay: `${i * 60}ms` }} />
                  </div>
                  <b>{fmtNum(b.value)}</b>
                  {hoverBar === b.label && (
                    <div className="chart-tip">{b.label}: {fmtNum(b.value)} ({barTotal ? Math.round((b.value / barTotal) * 100) : 0}٪ من المجموع)</div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="pad chart-note">
              {metric === "bookings"
                ? "توزيع حالات الحجوزات يظهر فور نشر تحديث الباك إند (endpoint حجوزات الأدمن)."
                : "جارٍ تحميل البيانات…"}
            </div>
          )}
          {aptStats.govs.length > 0 && (
            <div className="gov-strip">
              <span className="gov-title">الشقق حسب المحافظة:</span>
              {aptStats.govs.map(([gov, n]) => <span key={gov} className="gov-chip">{gov} <b>{fmtNum(n)}</b></span>)}
            </div>
          )}
        </div>

        <div className="card reveal" style={{ animationDelay: "500ms" }}>
          <div className="card-head"><h2>توزيع المستخدمين</h2></div>
          <div className="donut-wrap">
            <svg width="140" height="140" viewBox="0 0 140 140" className="donut">
              <circle cx="70" cy="70" r={R} fill="none" stroke="var(--line-2)" strokeWidth="16" />
              {arcs.map((a) => (
                <circle key={a.key} cx="70" cy="70" r={R} fill="none" stroke={a.color}
                  strokeWidth={hoverSeg === a.key ? 21 : 16}
                  strokeDasharray={`${Math.max(a.dash - 2, 0)} ${C}`}
                  strokeDashoffset={-a.start} transform="rotate(-90 70 70)"
                  className="donut-seg"
                  onMouseEnter={() => setHoverSeg(a.key)} onMouseLeave={() => setHoverSeg(null)} />
              ))}
              <text x="70" y="68" textAnchor="middle" className="donut-num">
                {fmtNum(activeSeg ? activeSeg.value : s.users)}
              </text>
              <text x="70" y="88" textAnchor="middle" className="donut-cap">
                {activeSeg ? `${activeSeg.label} · ${activeSeg.pct}٪` : "مستخدم"}
              </text>
            </svg>
            <div className="legend">
              {arcs.map((a) => (
                <span key={a.key} className={hoverSeg === a.key ? "hovered" : ""}
                  onMouseEnter={() => setHoverSeg(a.key)} onMouseLeave={() => setHoverSeg(null)}>
                  <i style={{ background: a.color }} />{a.label} <b>{fmtNum(a.value)}</b> <small>({a.pct}٪)</small>
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="quick-links reveal" style={{ animationDelay: "580ms" }}>
        {[
          { to: "/users?status=pending", label: "مراجعة الطلبات المعلّقة", sub: `${fmtNum(s.pendingUsers)} بانتظار قرارك` },
          { to: "/apartments", label: "تصفح الشقق", sub: `${fmtNum(s.apartments)} شقة منشورة` },
          { to: "/bookings", label: "متابعة الحجوزات", sub: `${fmtNum(s.bookings)} حجز إجمالاً` },
          { to: "/notifications", label: "الإشعارات", sub: `${fmtNum(unread.data?.unreadCount ?? 0)} غير مقروءة` },
        ].map((q) => (
          <Link key={q.to} to={q.to} className="card quick-link"><b>{q.label}</b><span>{q.sub}</span><i>←</i></Link>
        ))}
      </div>

      <div className="card reveal" style={{ marginTop: 16, animationDelay: "660ms" }}>
        <div className="card-head"><h2>أحدث طلبات التسجيل</h2><Link to="/users?status=pending">عرض الكل</Link></div>
        {pending.isLoading ? <div className="pad"><div className="skeleton" /><div className="skeleton" /></div>
          : !pending.data?.data.length ? <Empty title="لا توجد طلبات معلّقة" sub="كل طلبات التسجيل تمت مراجعتها" />
          : <div className="table-wrap"><table><thead><tr><th>المستخدم</th><th>الدور</th><th>تاريخ التسجيل</th><th>الحالة</th><th>إجراء سريع</th></tr></thead>
            <tbody>{pending.data.data.map((u) => (
              <tr key={u.id}>
                <td><div className="person"><div className="avatar">{initials(u.fullName)}</div><div><b>{u.fullName}</b><span>{u.phone}</span></div></div></td>
                <td>{roleLabel[u.role]}</td><td>{fmtDate(u.createdAt)}</td>
                <td><Badge tone={userTone(u.status)}>{userStatusLabel[u.status]}</Badge></td>
                <td><div className="row-actions">
                  <IconActionButton icon="approve" label={`الموافقة على ${u.fullName}`} tone="green" disabled={actions.approve.isPending} onClick={() => approve(u.id, u.fullName)} />
                  <IconActionButton icon="reject" label={`رفض طلب ${u.fullName}`} tone="red" onClick={() => setRejecting({ id: u.id, name: u.fullName })} />
                </div></td>
              </tr>))}</tbody></table></div>}
      </div>

      {rejecting && (
        <Modal title={`رفض طلب ${rejecting.name}`} onClose={() => setRejecting(null)}>
          <div className="modal-body">
            <label className="lbl" htmlFor="reject-reason">سبب الرفض</label>
            <textarea id="reject-reason" className="input" rows={3} value={reason}
              onChange={(e) => setReason(e.target.value)} placeholder="اكتب سبب الرفض…" autoFocus />
            <div className="modal-actions">
              <button className="btn btn-primary" disabled={!reason.trim() || actions.reject.isPending} onClick={reject}>
                {actions.reject.isPending ? "جارٍ الرفض…" : "تأكيد الرفض"}
              </button>
              <button className="btn btn-ghost" onClick={() => setRejecting(null)}>إلغاء</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}
