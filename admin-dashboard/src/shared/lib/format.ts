
export const fmtNum = (n: number) => new Intl.NumberFormat("ar-SY").format(n);
export const fmtMoney = (n: number, currency = "SYP") =>
  `${new Intl.NumberFormat("ar-SY").format(n)} ${currency === "SYP" ? "ل.س" : currency}`;
export const fmtDate = (iso: string) =>
  new Intl.DateTimeFormat("ar-SY", { year: "numeric", month: "short", day: "numeric" }).format(new Date(iso));
export const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat("ar-SY", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
export const roleLabel: Record<string, string> = { admin: "مدير النظام", owner: "مالك شقة", tenant: "مستأجر" };
export const userStatusLabel: Record<string, string> = { pending: "بانتظار الموافقة", approved: "مقبول", rejected: "مرفوض" };
export const bookingStatusLabel: Record<string, string> = {
  pending_owner: "بانتظار المالك", approved: "مؤكد", rejected: "مرفوض",
  modification_pending: "طلب تعديل", cancelled: "ملغي", completed: "مكتمل",
};
export const paymentLabel: Record<string, string> = {
  cash: "نقداً", bank_transfer: "تحويل بنكي", card: "بطاقة", mobile_payment: "دفع إلكتروني",
};
export const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map((s) => s[0]).join("");
