"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useParams } from "next/navigation";
import { api } from "../lib/api";
import { OrderReceipt } from "../components/OrderDetails";
import type { Order } from "../lib/types";

export function OrderPage() {
  const params = useParams<{ code: string }>();
  const code = typeof params.code === "string" ? params.code : undefined;
  const query = useQuery({
    queryKey: ["order", code],
    queryFn: () => api<Order>(`/orders/${code}`),
    enabled: Boolean(code),
  });
  const order = query.data;

  if (query.isError) {
    return (
      <div className="empty-state">
        <p className="empty-state-mark" aria-hidden="true">
          ✦
        </p>
        <h1 className="empty-state-title">این طومار پیدا نشد</h1>
        <p>کد سفارش را در صفحهٔ پیگیری امتحان کنید.</p>
        <Link href="/track" className="wax-seal">
          سفارش من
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

  return <OrderReceipt order={order} />;
}
