"use client";

import { useState, type ChangeEvent } from "react";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { digitsOnly, orderLookupSchema, toLatinDigits } from "@magic-cottage/shared";
import { api, ApiError } from "../lib/api";
import { OrderDetails } from "../components/OrderDetails";
import type { Order } from "../lib/types";

export function TrackPage() {
  const form = useForm({ mode: "onTouched", defaultValues: { code: "", phone: "" } });
  const { errors } = form.formState;
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const phoneField: UseFormRegisterReturn = form.register("phone", {
    required: "شماره موبایل را وارد کنید",
    pattern: { value: /^09\d{9}$/, message: "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد" },
  });

  async function onSubmit(values: { code: string; phone: string }) {
    setError("");
    const normalized = { code: toLatinDigits(values.code).trim(), phone: digitsOnly(values.phone, 11) };
    const parsed = orderLookupSchema.safeParse(normalized);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "اطلاعات را بررسی کنید");
      return;
    }
    setLoading(true);
    try {
      const found = await api<Order>(
        `/orders/lookup?code=${encodeURIComponent(parsed.data.code)}&phone=${encodeURIComponent(parsed.data.phone)}`,
      );
      setOrder(found);
    } catch (err) {
      setOrder(null);
      setError(err instanceof ApiError ? err.message : "سفارشی با این اطلاعات پیدا نشد");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="narrow-page">
      <section className="form-panel panel">
        <h1>پیگیری سفارش</h1>
        <p className="panel-intro">کد سفارش و شمارهٔ موبایلی که هنگام ثبت وارد کرده‌اید را بنویسید.</p>
        <form onSubmit={form.handleSubmit(onSubmit)} noValidate>
          <div className="form-grid">
            <label className="form-row">
              کد سفارش
              <input
                dir="ltr"
                placeholder="MC-1405-0001"
                autoComplete="off"
                aria-invalid={Boolean(errors.code)}
                {...form.register("code", { required: "کد سفارش را وارد کنید" })}
              />
              {errors.code ? (
                <span className="field-error" role="alert">
                  {errors.code.message}
                </span>
              ) : null}
            </label>
            <label className="form-row">
              موبایل
              <input
                dir="ltr"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="09121234567"
                aria-invalid={Boolean(errors.phone)}
                {...phoneField}
                onChange={(event: ChangeEvent<HTMLInputElement>) => {
                  event.target.value = digitsOnly(event.target.value, 11);
                  return phoneField.onChange(event);
                }}
              />
              {errors.phone ? (
                <span className="field-error" role="alert">
                  {errors.phone.message}
                </span>
              ) : null}
            </label>
          </div>
          {error ? (
            <p className="field-error" role="alert">
              {error}
            </p>
          ) : null}
          <div className="form-actions">
            <button type="submit" className="wax-seal" disabled={loading}>
              {loading ? "در حال جستجو…" : "جستجوی سفارش"}
            </button>
          </div>
        </form>
      </section>

      {order ? (
        <section className="form-panel panel" aria-label="نتیجهٔ پیگیری">
          <h2 className="panel-title">سفارش شما</h2>
          <OrderDetails order={order} />
        </section>
      ) : null}
    </div>
  );
}
