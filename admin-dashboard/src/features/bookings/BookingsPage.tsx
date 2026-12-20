
import { useEffect, useState } from "react";
import { Booking } from "../../shared/api/types";
import { Badge, bookingTone, Empty, ErrorBox, IconActionButton, Loading, Modal, PageHead, Pagination } from "../../shared/components/ui";
import { bookingStatusLabel, fmtDate, fmtMoney, fmtNum, initials, paymentLabel } from "../../shared/lib/format";
import { useBookings, useCancelBooking } from "./hooks";

export default function BookingsPage() {
  const [search, setSearch] = useState(""); const [debounced, setDebounced] = useState("");
  const [status, setStatus] = useState(""); const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [cancelling, setCancelling] = useState<Booking | null>(null);
  const [reason, setReason] = useState(""); const [notice, setNotice] = useState("");
  useEffect(() => { const t = setTimeout(() => { setDebounced(search); setPage(1); }, 400); return () => clearTimeout(t); }, [search]);
  const query = useBookings({ status: status || undefined, search: debounced || undefined, page });
  const cancel = useCancelBooking();
  const notFound = query.isError && (query.error as { status?: number }).status === 404;

  return (
    <>
      <PageHead title="الحجوزات" sub="كل حجوزات المنصة وحالاتها ومدفوعاتها" />
      {notice && <div className="alert alert-info">{notice}</div>}
      <div className="toolbar">
        <div className="field search">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
          <input placeholder="ابحث باسم المستأجر أو الشقة أو المدينة…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <div className="field"><select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }}>
          <option value="">كل الحالات</option>
          {Object.entries(bookingStatusLabel).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select></div>
      </div>
      {query.isLoading ? <Loading />
        : notFound ? <div className="alert alert-info">قسم الحجوزات الكامل يعمل بعد نشر تحديث الباك إند (endpoint ‏admin/bookings). الواجهة جاهزة وستعرض البيانات فور النشر.</div>
        : query.isError ? <ErrorBox message={(query.error as Error).message} retry={() => query.refetch()} />
        : !query.data!.data.length ? <Empty title="لا توجد حجوزات" sub="جرّب تغيير البحث أو الفلتر" />
        : <div className="card"><div className="table-wrap"><table>
          <thead><tr><th>المستأجر</th><th>الشقة</th><th>الإقامة</th><th>المبلغ</th><th>الحالة</th><th>الإجراءات</th></tr></thead>
          <tbody>{query.data!.data.map((b) => (
            <tr key={b.id}>
              <td><div className="person"><div className="avatar">{initials(b.tenant?.fullName || "؟")}</div>
                <div><b>{b.tenant?.fullName || "—"}</b><span>{b.tenant?.phone || ""}</span></div></div></td>
              <td><b style={{ color: "var(--heading)" }}>{b.apartment?.title || "—"}</b>
                <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{b.apartment ? `${b.apartment.governorate} · ${b.apartment.city}` : ""}</div></td>
              <td>{fmtDate(b.checkIn)} ← {fmtDate(b.checkOut)}
                <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{fmtNum(b.nights)} ليالٍ · {fmtNum(b.guests)} ضيوف</div></td>
              <td><b style={{ color: "var(--heading)" }}>{fmtMoney(b.totalPrice, b.apartment?.currency)}</b>
                <div style={{ fontSize: 12.5, color: "var(--muted)" }}>{paymentLabel[b.paymentMethod] || b.paymentMethod}</div></td>
              <td><Badge tone={bookingTone(b.status)}>{bookingStatusLabel[b.status]}</Badge></td>
              <td><div className="row-actions">
                <IconActionButton icon="details" label={`تفاصيل حجز ${b.tenant?.fullName || "المستأجر"}`} onClick={() => setSelected(b)} />
                {!["cancelled", "completed", "rejected"].includes(b.status) &&
                  <IconActionButton icon="cancel" label={`إلغاء حجز ${b.tenant?.fullName || "المستأجر"}`} tone="red" onClick={() => setCancelling(b)} />}
              </div></td>
            </tr>))}</tbody></table></div>
          <Pagination p={query.data!.pagination} onPage={setPage} /></div>}

      {selected && (
        <Modal title="تفاصيل الحجز" onClose={() => setSelected(null)} wide>
          <div className="modal-body"><dl className="detail-grid">
            <div><dt>الشقة</dt><dd>{selected.apartment?.title || "—"}</dd></div>
            <div><dt>المستأجر</dt><dd>{selected.tenant?.fullName || "—"}</dd></div>
            <div><dt>المالك</dt><dd>{selected.apartment?.owner?.fullName || "—"}</dd></div>
            <div><dt>الحالة</dt><dd>{bookingStatusLabel[selected.status]}</dd></div>
            <div><dt>الدخول / الخروج</dt><dd>{fmtDate(selected.checkIn)} ← {fmtDate(selected.checkOut)}</dd></div>
            <div><dt>الليالي والضيوف</dt><dd>{fmtNum(selected.nights)} ليالٍ · {fmtNum(selected.guests)} ضيوف</dd></div>
            <div><dt>سعر الليلة</dt><dd>{fmtMoney(selected.pricePerNight, selected.apartment?.currency)}</dd></div>
            <div><dt>المبلغ الإجمالي</dt><dd>{fmtMoney(selected.totalPrice, selected.apartment?.currency)}</dd></div>
            <div><dt>طريقة الدفع</dt><dd>{paymentLabel[selected.paymentMethod] || selected.paymentMethod} · {selected.paymentStatus}</dd></div>
            <div><dt>عنوان الضيف</dt><dd>{selected.guestAddress}</dd></div>
            <div><dt>تاريخ إنشاء الحجز</dt><dd>{fmtDate(selected.createdAt)}</dd></div>
            {selected.notes && <div><dt>ملاحظات</dt><dd>{selected.notes}</dd></div>}
            {selected.cancellationReason && <div><dt>سبب الإلغاء</dt><dd>{selected.cancellationReason}</dd></div>}
          </dl></div>
        </Modal>)}
      {cancelling && (
        <Modal title="إلغاء حجز" onClose={() => setCancelling(null)}>
          <div className="modal-body">
            <p style={{ marginBottom: 14 }}>سيتم إلغاء حجز <b>{cancelling.tenant?.fullName}</b> في <b>{cancelling.apartment?.title}</b>.</p>
            <label className="lbl" htmlFor="cancel-reason">سبب الإلغاء</label>
            <textarea id="cancel-reason" className="input" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="مثال: إلغاء بقرار من إدارة المنصة" />
            <div className="modal-actions">
              <button className="btn btn-danger" disabled={cancel.isPending}
                onClick={async () => {
                  try { await cancel.mutateAsync({ id: cancelling.id, reason: reason.trim() || "Cancelled by admin" }); setNotice("تم إلغاء الحجز"); setCancelling(null); setReason(""); }
                  catch (e) { setNotice(e instanceof Error ? e.message : "تعذّر إلغاء الحجز"); }
                }}>تأكيد الإلغاء</button>
              <button className="btn btn-ghost" onClick={() => setCancelling(null)}>تراجع</button>
            </div>
          </div>
        </Modal>)}
    </>
  );
}
