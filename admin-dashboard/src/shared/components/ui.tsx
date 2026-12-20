
import { CSSProperties, ReactNode, createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Pagination as PaginationType } from "../api/types";

export function PageHead({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return <div className="page-head"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>{action}</div>;
}
export function Badge({ tone, children }: { tone: string; children: ReactNode }) {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}
export const userTone = (s: string) => (s === "approved" ? "green" : s === "pending" ? "amber" : "red");
export const bookingTone = (s: string) =>
  s === "approved" || s === "completed" ? "green" : s === "pending_owner" || s === "modification_pending" ? "amber" : s === "cancelled" ? "gray" : "red";


export type ActionIconName =
  | "details" | "identity" | "approve" | "reject" | "delete" | "cancel"
  | "read" | "readAll" | "refresh" | "add" | "edit" | "close"
  | "previous" | "next" | "logout";

const actionPaths: Record<ActionIconName, ReactNode> = {
  details: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12Z" /><circle cx="12" cy="12" r="3" /></>,
  identity: <><rect x="3" y="5" width="18" height="14" rx="2.5" /><circle cx="8.3" cy="10.6" r="2" /><path d="M5.4 16.4c.65-1.45 1.62-2.15 2.9-2.15s2.25.7 2.9 2.15M14.2 9.2h3.7M14.2 12.6h3.7" /></>,
  approve: <path d="m4.5 12.5 4.7 4.7L19.5 6.8" />,
  reject: <path d="m6 6 12 12M18 6 6 18" />,
  delete: <><path d="M4 7h16M9.5 7V4.8A.8.8 0 0 1 10.3 4h3.4a.8.8 0 0 1 .8.8V7M6.5 7l.8 12.2A1.8 1.8 0 0 0 9.1 21h5.8a1.8 1.8 0 0 0 1.8-1.8L17.5 7" /><path d="M10 11v5.5M14 11v5.5" /></>,
  cancel: <><circle cx="12" cy="12" r="8.5" /><path d="m6.2 6.2 11.6 11.6" /></>,
  read: <><path d="M3.5 6.5A2.5 2.5 0 0 1 6 4h13.5v13.5H6A2.5 2.5 0 0 0 3.5 20Z" /><path d="M3.5 17.5A2.5 2.5 0 0 1 6 15h13.5M8 8.5h7M8 11.5h4.5" /></>,
  readAll: <><path d="m2.8 13.2 3.5 3.5L14 9" /><path d="m10.4 16.7 1.5 1.5 7.3-7.7" /></>,
  refresh: <><path d="M20 11.5A8 8 0 1 0 18.4 16" /><path d="M20 5v6h-6" /></>,
  add: <path d="M12 5v14M5 12h14" />,
  edit: <><path d="M4 20h4.5L19.7 8.8a2.1 2.1 0 0 0-3-3L5.5 17Z" /><path d="m14.8 7.7 3 3" /></>,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  previous: <path d="m9 5 7 7-7 7" />,
  next: <path d="m15 5-7 7 7 7" />,
  logout: <><path d="M10 4H6.5A2.5 2.5 0 0 0 4 6.5v11A2.5 2.5 0 0 0 6.5 20H10" /><path d="M14 8l4 4-4 4M18 12H9" /></>,
};

export function ActionIcon({ name, size = 18 }: { name: ActionIconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {actionPaths[name]}
    </svg>
  );
}

export function IconActionButton({
  icon, label, tone = "blue", disabled, onClick, className = "", style,
}: {
  icon: ActionIconName;
  label: string;
  tone?: "blue" | "green" | "red" | "amber" | "slate";
  disabled?: boolean;
  onClick?: () => void;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <button type="button" className={`action-btn action-${tone} ${className}`.trim()}
      disabled={disabled} onClick={onClick} aria-label={label} data-tooltip={label} style={style}>
      <ActionIcon name={icon} />
    </button>
  );
}

export function Pagination({ p, onPage }: { p: PaginationType; onPage: (n: number) => void }) {
  if (p.totalPages <= 1) return null;
  return (
    <div className="pagination">
      <IconActionButton icon="previous" label="الصفحة السابقة" tone="slate" disabled={p.page <= 1} onClick={() => onPage(p.page - 1)} />
      <span>صفحة {p.page} من {p.totalPages} · {p.total} نتيجة</span>
      <IconActionButton icon="next" label="الصفحة التالية" tone="slate" disabled={p.page >= p.totalPages} onClick={() => onPage(p.page + 1)} />
    </div>
  );
}
export function Loading({ rows = 5 }: { rows?: number }) {
  return <div className="card pad">{Array.from({ length: rows }).map((_, i) => <div key={i} className="skeleton" />)}</div>;
}
export function Empty({ title, sub }: { title: string; sub?: string }) {
  return <div className="card empty"><div className="empty-mark">—</div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>;
}
export function ErrorBox({ message, retry }: { message: string; retry?: () => void }) {
  return <div className="card empty error-box"><h3>تعذّر تحميل البيانات</h3><p>{message}</p>
    {retry && <button className="btn btn-primary" onClick={retry}>إعادة المحاولة</button>}</div>;
}
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h); return () => window.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="overlay" onClick={onClose}>
      <div className={`modal ${wide ? "modal-wide" : ""}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head"><h2>{title}</h2><IconActionButton icon="close" label="إغلاق" tone="slate" onClick={onClose} /></div>
        {children}
      </div>
    </div>
  );
}
export function Stars({ rating }: { rating: number }) {
  return <span className="stars" title={`${rating} من 5`}>{"★".repeat(Math.round(rating))}<span className="stars-off">{"★".repeat(5 - Math.round(rating))}</span></span>;
}

interface ToastItem { id: number; kind: "ok" | "error"; text: string; }
const ToastCtx = createContext<(text: string, kind?: "ok" | "error") => void>(() => {});
export const useToast = () => useContext(ToastCtx);
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const idRef = useRef(0);
  const push = useCallback((text: string, kind: "ok" | "error" = "ok") => {
    const id = ++idRef.current;
    setItems((v) => [...v.slice(-2), { id, kind, text }]);
    setTimeout(() => setItems((v) => v.filter((t) => t.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite">
        {items.map((t) => <div key={t.id} className={`toast toast-${t.kind}`}>{t.text}</div>)}
      </div>
    </ToastCtx.Provider>
  );
}
