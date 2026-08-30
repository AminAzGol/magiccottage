import { useQuery } from "@tanstack/react-query";
import { Link, useLocation, useParams } from "react-router";
import { api } from "../lib/api";
import { OrderDetails } from "../components/OrderDetails";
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

  if (query.isError) {
    return (
      <div className="empty-state">
        <p className="empty-state-mark" aria-hidden="true">
          ✦
        </p>
        <h1 className="empty-state-title">این طومار پیدا نشد</h1>
        <p>کد سفارش را در صفحهٔ پیگیری امتحان کنید.</p>
        <Link to="/track" className="wax-seal">
          پیگیری سفارش
        </Link>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="narrow-page" aria-busy="true">
        <section className="form-panel panel">
          <span className="skeleton-line" style={{ width: "55%", height: 24 }} />
          <span className="skeleton-line" style={{ width: "80%" }} />
          <span className="skeleton-line" style={{ width: "70%" }} />
        </section>
      </div>
    );
  }

  return (
    <div className="narrow-page">
      <section className="form-panel panel order-confirm">
        <div className="wax-seal-hero" aria-hidden="true">
          <span>مهر کلبه</span>
        </div>
        <h1>سفارش ثبت شد</h1>
        <p className="panel-intro">
          پرداختی انجام نشده است. به‌زودی برای هماهنگی پرداخت و ارسال با شما تماس می‌گیریم.
        </p>
        <OrderDetails order={order} />
        <div className="form-actions">
          <Link to="/track" className="wax-seal wax-seal--ghost">
            پیگیری سفارش
          </Link>
          <Link to="/shop" className="wax-seal">
            ادامهٔ خرید
          </Link>
        </div>
      </section>
    </div>
  );
}
