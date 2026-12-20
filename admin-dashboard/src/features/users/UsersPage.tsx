
import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { mediaUrl } from "../../shared/api/client";
import { User } from "../../shared/api/types";
import { Badge, Empty, ErrorBox, IconActionButton, Loading, Modal, PageHead, Pagination, userTone } from "../../shared/components/ui";
import { fmtDate, initials, roleLabel, userStatusLabel } from "../../shared/lib/format";
import { identityImage } from "./api";
import { useUserActions, useUsers } from "./hooks";

type Dialog = { kind: "reject" | "delete" | "identity" | "details"; user: User } | null;

export default function UsersPage() {
  const [params] = useSearchParams();
  const [search, setSearch] = useState(""); const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState(params.get("status") || "");
  const [role, setRole] = useState(""); const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [reason, setReason] = useState(""); const [notice, setNotice] = useState("");
  const [identityUrl, setIdentityUrl] = useState<string | null>(null);
  const [identityError, setIdentityError] = useState("");

  useEffect(() => { const t = setTimeout(() => { setDebounced(search); setPage(1); }, 400); return () => clearTimeout(t); }, [search]);
  useEffect(() => () => { if (identityUrl) URL.revokeObjectURL(identityUrl); }, [identityUrl]);

  const query = useUsers({ status: status || undefined, role: role || undefined, search: debounced || undefined, page });
  const actions = useUserActions();
  const busy = actions.approve.isPending || actions.reject.isPending || actions.remove.isPending;

  async function openIdentity(user: User) {
    setDialog({ kind: "identity", user }); setIdentityUrl(null); setIdentityError("");
    try { setIdentityUrl(URL.createObjectURL(await identityImage(user.id))); }
    catch (e) { setIdentityError(e instanceof Error ? e.message : "تعذّر تحميل صورة الهوية"); }
  }
  async function run(fn: () => Promise<unknown>, msg: string) {
    try { await fn(); setNotice(msg); setDialog(null); setReason(""); }
    catch (e) { setNotice(e instanceof Error ? e.message : "حدث خطأ"); }
  }

  return (
    <>
      <PageHead title="المستخدمون" sub="مراجعة طلبات التسجيل وإدارة حسابات الملّاك والمستأجرين" />
      {notice && <div className="alert alert-info">{notice}</div>}
      <div className="toolbar">
        <div className="field search">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input placeholder="ابحث بالاسم أو رقم الهاتف…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="field"><select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">كل الحالات</option><option value="pending">بانتظار الموافقة</option>
          <option value="approved">مقبول</option><option value="rejected">مرفوض</option></select></div>
        <div className="field"><select value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }}>
          <option value="">كل الأدوار</option><option value="owner">مالك شقة</option>
          <option value="tenant">مستأجر</option><option value="admin">مدير النظام</option></select></div>
      </div>
      {query.isLoading ? <Loading />
        : query.isError ? <ErrorBox message={(query.error as Error).message} retry={() => query.refetch()} />
        : !query.data!.data.length ? <Empty title="لا يوجد مستخدمون" sub="جرّب تغيير البحث أو الفلاتر" />
        : <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>المستخدم</th><th>الدور</th><th>الحالة</th><th>تاريخ التسجيل</th><th>الإجراءات</th></tr></thead>
          <tbody>{query.data!.data.map((u) => (
            <tr key={u.id}>
              <td><div className="person">
                <div className="avatar">{u.avatarUrl ? <img src={mediaUrl(u.avatarUrl)!} alt="" /> : initials(u.fullName)}</div>
                <div><b>{u.fullName}</b><span>{u.phone}</span></div></div></td>
              <td><Badge tone="blue">{roleLabel[u.role]}</Badge></td>
              <td><Badge tone={userTone(u.status)}>{userStatusLabel[u.status]}</Badge>
                {u.status === "rejected" && u.rejectionReason && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3 }}>{u.rejectionReason}</div>}</td>
              <td>{fmtDate(u.createdAt)}</td>
              <td><div className="row-actions">
                <IconActionButton icon="details" label={`تفاصيل ${u.fullName}`} onClick={() => setDialog({ kind: "details", user: u })} />
                {u.hasIdentityImage && <IconActionButton icon="identity" label={`صورة هوية ${u.fullName}`} tone="amber" onClick={() => openIdentity(u)} />}
                {u.role !== "admin" && u.status !== "approved" &&
                  <IconActionButton icon="approve" label={`الموافقة على ${u.fullName}`} tone="green" disabled={busy} onClick={() => run(() => actions.approve.mutateAsync(u.id), `تم قبول ${u.fullName}`)} />}
                {u.role !== "admin" && u.status !== "rejected" &&
                  <IconActionButton icon="reject" label={`رفض طلب ${u.fullName}`} tone="red" disabled={busy} onClick={() => setDialog({ kind: "reject", user: u })} />}
                {u.role !== "admin" &&
                  <IconActionButton icon="delete" label={`حذف حساب ${u.fullName}`} tone="red" disabled={busy} onClick={() => setDialog({ kind: "delete", user: u })} />}
              </div></td>
            </tr>))}</tbody></table></div>
          <Pagination p={query.data!.pagination} onPage={setPage} /></div>}

      {dialog?.kind === "details" && (
        <Modal title={dialog.user.fullName} onClose={() => setDialog(null)}>
          <div className="modal-body"><dl className="detail-grid">
            <div><dt>رقم الهاتف</dt><dd dir="ltr" style={{ textAlign: "right" }}>{dialog.user.phone}</dd></div>
            <div><dt>الدور</dt><dd>{roleLabel[dialog.user.role]}</dd></div>
            <div><dt>الحالة</dt><dd>{userStatusLabel[dialog.user.status]}</dd></div>
            <div><dt>تاريخ الولادة</dt><dd>{fmtDate(dialog.user.dateOfBirth)}</dd></div>
            <div><dt>تاريخ التسجيل</dt><dd>{fmtDate(dialog.user.createdAt)}</dd></div>
            <div><dt>اللغة / المظهر</dt><dd>{dialog.user.language === "ar" ? "العربية" : "English"} · {dialog.user.theme === "dark" ? "داكن" : "فاتح"}</dd></div>
            {dialog.user.rejectionReason && <div><dt>سبب الرفض</dt><dd>{dialog.user.rejectionReason}</dd></div>}
          </dl></div>
        </Modal>)}
      {dialog?.kind === "identity" && (
        <Modal title={`صورة هوية ${dialog.user.fullName}`} onClose={() => setDialog(null)} wide>
          <div className="modal-body">
            {identityError ? <div className="alert alert-error">{identityError}</div>
              : identityUrl ? <img className="identity-img" src={identityUrl} alt="صورة الهوية" />
              : <div className="skeleton" style={{ height: 280 }} />}
          </div>
        </Modal>)}
      {dialog?.kind === "reject" && (
        <Modal title={`رفض طلب ${dialog.user.fullName}`} onClose={() => setDialog(null)}>
          <div className="modal-body">
            <label className="lbl" htmlFor="reason">سبب الرفض (يصل للمستخدم)</label>
            <textarea id="reason" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثال: صورة الهوية غير واضحة" />
            <div className="modal-actions">
              <button className="btn btn-danger" disabled={busy || !reason.trim()}
                onClick={() => run(() => actions.reject.mutateAsync({ id: dialog.user.id, reason: reason.trim() }), `تم رفض طلب ${dialog.user.fullName}`)}>تأكيد الرفض</button>
              <button className="btn btn-ghost" onClick={() => setDialog(null)}>إلغاء</button>
            </div>
          </div>
        </Modal>)}
      {dialog?.kind === "delete" && (
        <Modal title="حذف مستخدم" onClose={() => setDialog(null)}>
          <div className="modal-body">
            <p>سيتم حذف حساب <b>{dialog.user.fullName}</b> من التطبيق ولن يستطيع تسجيل الدخول. هل أنت متأكد؟</p>
            <div className="modal-actions">
              <button className="btn btn-danger" disabled={busy}
                onClick={() => run(() => actions.remove.mutateAsync(dialog.user.id), `تم حذف ${dialog.user.fullName}`)}>نعم، احذف</button>
              <button className="btn btn-ghost" onClick={() => setDialog(null)}>إلغاء</button>
            </div>
          </div>
        </Modal>)}
    </>
  );
}
