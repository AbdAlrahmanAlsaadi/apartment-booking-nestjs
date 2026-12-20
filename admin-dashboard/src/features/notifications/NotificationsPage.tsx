
import { useState } from "react";
import { Empty, ErrorBox, IconActionButton, Loading, PageHead, Pagination } from "../../shared/components/ui";
import { fmtDateTime } from "../../shared/lib/format";
import { useNotificationActions, useNotifications } from "./hooks";

export default function NotificationsPage() {
  const [page, setPage] = useState(1); const [unreadOnly, setUnreadOnly] = useState(false);
  const query = useNotifications(page, unreadOnly);
  const actions = useNotificationActions();
  return (
    <>
      <PageHead title="الإشعارات" sub="إشعارات حساب الأدمن"
        action={<IconActionButton icon="readAll" label="تعليم الكل كمقروء" tone="green" disabled={actions.markAllRead.isPending} onClick={() => actions.markAllRead.mutate()} />} />
      <div className="toolbar">
        <button className={`btn ${!unreadOnly ? "btn-primary" : "btn-ghost"}`} onClick={() => { setUnreadOnly(false); setPage(1); }}>الكل</button>
        <button className={`btn ${unreadOnly ? "btn-primary" : "btn-ghost"}`} onClick={() => { setUnreadOnly(true); setPage(1); }}>غير المقروءة</button>
      </div>
      {query.isLoading ? <Loading rows={4} />
        : query.isError ? <ErrorBox message={(query.error as Error).message} retry={() => query.refetch()} />
        : !query.data!.data.length ? <Empty title="لا توجد إشعارات" sub={unreadOnly ? "كل إشعاراتك مقروءة" : "ستظهر هنا إشعارات المنصة"} />
        : <div className="card">
            {query.data!.data.map((n) => (
              <div className={`notif ${n.isRead ? "" : "unread"}`} key={n.id}>
                <span className={`notif-dot ${n.isRead ? "read" : ""}`} />
                <div style={{ flex: 1 }}><h3>{n.title}</h3><p>{n.body}</p></div>
                <div style={{ textAlign: "end" }}>
                  <time>{fmtDateTime(n.createdAt)}</time>
                  {!n.isRead && <div><IconActionButton icon="read" label="تعليم كمقروء" tone="green" style={{ marginTop: 6 }} onClick={() => actions.markRead.mutate(n.id)} /></div>}
                </div>
              </div>))}
            <Pagination p={query.data!.pagination} onPage={setPage} />
          </div>}
    </>
  );
}
