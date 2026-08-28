import { useQuery } from "@tanstack/react-query";
import { useLocation, useParams } from "react-router";
import { ORDER_STATUS_LABELS, formatJalali, formatToman, type OrderStatus } from "@magic-cottage/shared";
import { api } from "../lib/api";
import type { Order } from "../lib/types";

export function OrderPage() {
  const { code } = useParams();
  const location = useLocation();
  const fromState = (location.state as { order?: Order } | null)?.order;
  const query = useQuery({
    queryKey: ["order", code],
    queryFn: () => api<Order>(`/orders/${code}`),
    enabled: Boolean(code) && !fromState,
  });
  const order = fromState ?? query.data;
  if (!order) return <p className="empty">در حال گشودن طومار سفارش…</p>;

  return (
    <section className="form-panel panel" style={{ textAlign: "center" }}>
      <div className="wax-seal-hero">
        <div>
          سفارش
          <br />
          {order.code}
        </div>
      </div>
      <h1>سفارش ثبت شد</h1>
      <p>پرداختی انجام نشده. به‌زودی برای هماهنگی پرداخت و ارسال با شما تماس می‌گیریم.</p>
      <p>وضعیت: {ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}</p>
      <p>تاریخ: {formatJalali(order.createdAt)}</p>
      <p>مبلغ: {formatToman(order.totalToman)}</p>
    </section>
  );
}
