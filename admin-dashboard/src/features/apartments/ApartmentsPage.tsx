
import { useEffect, useState } from "react";
import { Apartment } from "../../shared/api/types";
import { Badge, Empty, ErrorBox, IconActionButton, Loading, Modal, PageHead, Pagination, Stars } from "../../shared/components/ui";
import { fmtDate, fmtMoney, fmtNum } from "../../shared/lib/format";
import { useApartments } from "./hooks";

const amenityLabel: Record<string, string> = {
  wifi: "واي فاي", ac: "تكييف", kitchen: "مطبخ", tv: "تلفاز", elevator: "مصعد",
  parking: "موقف سيارات", pool: "مسبح", gym: "صالة رياضية", balcony: "شرفة", heating: "تدفئة",
};

export default function ApartmentsPage() {
  const [search, setSearch] = useState(""); const [debounced, setDebounced] = useState("");
  const [page, setPage] = useState(1); const [selected, setSelected] = useState<Apartment | null>(null);
  useEffect(() => { const t = setTimeout(() => { setDebounced(search); setPage(1); }, 400); return () => clearTimeout(t); }, [search]);
  const query = useApartments({ search: debounced || undefined, page });
  return (
    <>
      <PageHead title="الشقق" sub="كل الشقق المنشورة على المنصة وملّاكها" />
      <div className="toolbar"><div className="field search">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input placeholder="ابحث بعنوان الشقة أو المدينة…" value={search} onChange={(e) => setSearch(e.target.value)} />
      </div></div>
      {query.isLoading ? <Loading />
        : query.isError ? <ErrorBox message={(query.error as Error).message} retry={() => query.refetch()} />
        : !query.data!.data.length ? <Empty title="لا توجد شقق" sub="جرّب تغيير البحث" />
        : <>
          <div className="apt-grid">{query.data!.data.map((a) => (
            <article className="card apt" key={a.id}>
              {a.images[0] && <img className="cover" src={a.images[0]} alt={a.title} loading="lazy" />}
              <div className="apt-body">
                <div style={{ display: "flex", justifyContent: "space-between", gap: 10 }}>
                  <h3>{a.title}</h3>
                  <Badge tone={a.isActive ? "green" : "gray"}>{a.isActive ? "نشطة" : "متوقفة"}</Badge>
                </div>
                <div className="apt-meta"><span>{a.governorate} · {a.city} · {a.address}</span></div>
                <div className="apt-meta">
                  <span>{fmtNum(a.rooms)} غرف</span><span>{fmtNum(a.bathrooms)} حمّام</span>
                  <span>{fmtNum(a.maxGuests)} ضيوف</span><span>{fmtNum(a.areaSqm)} م²</span>
                </div>
                <div className="apt-meta">
                  <Stars rating={a.averageRating} /><span>{a.reviewCount ? `${fmtNum(a.reviewCount)} تقييم` : "بلا تقييمات بعد"}</span>
                  {a.owner && <span>المالك: {a.owner.fullName}</span>}
                </div>
                <div className="apt-foot">
                  <span className="price">{fmtMoney(a.pricePerNight, a.currency)} <small>/ ليلة</small></span>
                  <IconActionButton icon="details" label={`تفاصيل ${a.title}`} onClick={() => setSelected(a)} />
                </div>
              </div>
            </article>))}</div>
          <Pagination p={query.data!.pagination} onPage={setPage} />
        </>}
      {selected && (
        <Modal title={selected.title} onClose={() => setSelected(null)} wide>
          <div className="modal-body">
            {selected.images[0] && <img className="identity-img" style={{ marginBottom: 16, maxHeight: 300, objectFit: "cover" }} src={selected.images[0]} alt={selected.title} />}
            <p style={{ marginBottom: 16, color: "var(--text)" }}>{selected.description}</p>
            <dl className="detail-grid">
              <div><dt>الموقع</dt><dd>{selected.governorate} · {selected.city} · {selected.address}</dd></div>
              <div><dt>السعر</dt><dd>{fmtMoney(selected.pricePerNight, selected.currency)} / ليلة</dd></div>
              <div><dt>الغرف / الحمّامات / الأسرّة</dt><dd>{fmtNum(selected.rooms)} / {fmtNum(selected.bathrooms)} / {fmtNum(selected.beds)}</dd></div>
              <div><dt>المساحة والضيوف</dt><dd>{fmtNum(selected.areaSqm)} م² · حتى {fmtNum(selected.maxGuests)} ضيوف</dd></div>
              <div><dt>المالك</dt><dd>{selected.owner?.fullName || "—"}</dd></div>
              <div><dt>تاريخ النشر</dt><dd>{fmtDate(selected.createdAt)}</dd></div>
              <div><dt>المرافق</dt><dd>{selected.amenities.map((x) => amenityLabel[x] || x).join("، ") || "—"}</dd></div>
              <div><dt>التقييم</dt><dd><Stars rating={selected.averageRating} /> ({fmtNum(selected.reviewCount)})</dd></div>
              {selected.houseRules && <div><dt>قواعد المنزل</dt><dd>{selected.houseRules}</dd></div>}
            </dl>
          </div>
        </Modal>)}
    </>
  );
}
