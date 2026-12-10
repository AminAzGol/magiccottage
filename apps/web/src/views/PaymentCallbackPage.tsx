"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import { SHOPPER_PAYMENT_RETRY } from "@magic-cottage/shared";
import { api } from "../lib/api";
import { useCart } from "../lib/cart";
import { OrderReceipt } from "../components/OrderDetails";
import type { Order } from "../lib/types";

export function PaymentCallbackPage() {
  const params = useParams<{ code: string }>();
  const search = useSearchParams();
  const code = typeof params.code === "string" ? params.code : undefined;
  const ran = useRef(false);
  const clearCart = useCart((s) => s.clear);
  const [order, setOrder] = useState<Order | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!code || ran.current) return;
    ran.current = true;

    const trackId = search.get("trackId")?.trim() ?? "";
    const success = search.get("success") === "1";
    const provider = search.get("provider");
    const providerParam =
      provider === "torobpay" || provider === "zibal" ? { provider } : {};

    (async () => {
      const show = (next: Order, unpaidNotice?: string) => {
        setOrder(next);
        if (next.paidAt) clearCart();
        else if (unpaidNotice) setNotice(unpaidNotice);
      };
      try {
        if (trackId) {
          const settled = await api<Order>(`/orders/${code}/verify-payment`, {
            method: "POST",
            body: JSON.stringify({ trackId, success, ...providerParam }),
          });
          show(settled, success ? SHOPPER_PAYMENT_RETRY : "پرداخت کامل نشد یا لغو شد.");
          return;
        }
        const current = await api<Order>(`/orders/${code}`);
        show(current, success ? SHOPPER_PAYMENT_RETRY : "پرداخت کامل نشد یا لغو شد.");
      } catch {
        try {
          const current = await api<Order>(`/orders/${code}`);
          show(current, SHOPPER_PAYMENT_RETRY);
        } catch {
          setError(SHOPPER_PAYMENT_RETRY);
        }
      }
    })();
  }, [clearCart, code, search]);

  if (error) {
    return (
      <div className="empty-state">
        <p className="empty-state-mark" aria-hidden="true">
          ✦
        </p>
        <h1 className="empty-state-title">پرداخت ناتمام ماند</h1>
        <p>{error}</p>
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

  return (
    <OrderReceipt
      order={order}
      variant={order.paidAt ? "paid" : "failed"}
      notice={notice || undefined}
    />
  );
}
