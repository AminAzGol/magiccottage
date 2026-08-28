import { useState } from "react";
import { useForm } from "react-hook-form";
import { ORDER_STATUS_LABELS, formatToman, orderLookupSchema, type OrderStatus } from "@magic-cottage/shared";
import { api, ApiError } from "../lib/api";
import type { Order } from "../lib/types";

export function TrackPage() {
  const form = useForm({ defaultValues: { code: "", phone: "" } });
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");

  async function onSubmit(values: { code: string; phone: string }) {
    setError("");
    const parsed = orderLookupSchema.safeParse(values);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "اطلاعات را بررسی کنید");
      return;
    }
    try {
      const found = await api<Order>(
        `/orders/lookup?code=${encodeURIComponent(parsed.data.code)}&phone=${encodeURIComponent(parsed.data.phone)}`,
      );
      setOrder(found);
    } catch (err) {
      setOrder(null);
      setError(err instanceof ApiError ? err.message : "سفارشی پیدا نشد");
    }
  }

  return (
    <section className="form-panel panel">
      <h1>پیگیری سفارش</h1>
      <form onSubmit={form.handleSubmit(onSubmit)}>
        <label className="form-row">
          کد سفارش
          <input {...form.register("code")} dir="ltr" placeholder="MC-1405-0001" />
        </label>
        <label className="form-row">
          موبایل
          <input {...form.register("phone")} dir="ltr" />
        </label>
        {error ? <p className="error">{error}</p> : null}
        <button type="submit" className="wax-seal">
          جستجو
        </button>
      </form>
      {order ? (
        <div style={{ marginTop: 24 }}>
          <p>کد: {order.code}</p>
          <p>وضعیت: {ORDER_STATUS_LABELS[order.status as OrderStatus] ?? order.status}</p>
          <p>مبلغ: {formatToman(order.totalToman)}</p>
        </div>
      ) : null}
    </section>
  );
}
