"use client";

import { useState, type ChangeEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { digitsOnly, formatJalali, ORDER_STATUS_LABELS, type OrderStatus } from "@magic-cottage/shared";
import { api, ApiError } from "../lib/api";
import { useCustomerSession } from "../lib/customer";
import { OrderDetails } from "../components/OrderDetails";
import { Price } from "../components/Price";
import type { CustomerProfile, Order } from "../lib/types";

function digitField(register: UseFormRegisterReturn, maxLength: number) {
  return {
    ...register,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      event.target.value = digitsOnly(event.target.value, maxLength);
      return register.onChange(event);
    },
  };
}

export function TrackPage() {
  const session = useCustomerSession();
  if (!session.ready || session.loading) {
    return (
      <div className="narrow-page" aria-busy="true">
        <section className="form-panel panel">
          <span className="skeleton-line" style={{ width: "40%", height: 24 }} />
          <span className="skeleton-line" style={{ width: "80%" }} />
        </section>
      </div>
    );
  }
  if (session.loggedIn && session.profile) {
    return <OrdersForCustomer profile={session.profile} onLogout={session.logout} />;
  }
  return <PhoneLogin onLogin={session.login} />;
}

function PhoneLogin({ onLogin }: { onLogin: (token: string, profile: CustomerProfile) => void }) {
  const form = useForm({ mode: "onTouched", defaultValues: { phone: "", code: "" } });
  const { errors } = form.formState;
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function requestCode(values: { phone: string }) {
    setError("");
    const normalized = digitsOnly(values.phone, 11);
    if (!/^09\d{9}$/.test(normalized)) {
      setError("شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد");
      return;
    }
    setLoading(true);
    try {
      await api("/auth/otp/request", { method: "POST", body: JSON.stringify({ phone: normalized }) });
      setPhone(normalized);
      setStep("code");
      form.setValue("code", "");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ارسال کد ممکن نشد");
    } finally {
      setLoading(false);
    }
  }

  async function verify(values: { code: string }) {
    setError("");
    const code = digitsOnly(values.code, 5);
    if (!/^\d{5}$/.test(code)) {
      setError("کد ۵ رقمی پیامک‌شده را وارد کنید");
      return;
    }
    setLoading(true);
    try {
      const result = await api<{ token: string; profile: CustomerProfile }>("/auth/otp/verify", {
        method: "POST",
        body: JSON.stringify({ phone, code }),
      });
      onLogin(result.token, result.profile);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ورود ناموفق بود");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="narrow-page">
      <section className="form-panel panel">
        <h1>سفارش من</h1>
        <p className="panel-intro">
          با شماره موبایل وارد شوید تا همهٔ سفارش‌های همان شماره را ببینید. ثبت سفارش بدون ورود هم ممکن است.
        </p>
        {step === "phone" ? (
          <form onSubmit={form.handleSubmit(requestCode)} noValidate>
            <label className="form-row">
              موبایل
              <input
                dir="ltr"
                inputMode="numeric"
                autoComplete="tel"
                placeholder="09121234567"
                aria-invalid={Boolean(errors.phone)}
                {...digitField(
                  form.register("phone", {
                    required: "شماره موبایل را وارد کنید",
                    pattern: { value: /^09\d{9}$/, message: "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد" },
                  }),
                  11,
                )}
              />
              {errors.phone ? (
                <span className="field-error" role="alert">
                  {errors.phone.message}
                </span>
              ) : null}
            </label>
            {error ? (
              <p className="field-error" role="alert">
                {error}
              </p>
            ) : null}
            <div className="form-actions">
              <button type="submit" className="wax-seal" disabled={loading}>
                {loading ? "در حال ارسال…" : "ارسال کد ورود"}
              </button>
            </div>
          </form>
        ) : (
          <form onSubmit={form.handleSubmit(verify)} noValidate>
            <p className="notice">
              کد ۵ رقمی به <span dir="ltr">{phone}</span> پیامک شد.
            </p>
            <label className="form-row">
              کد ورود
              <input
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="۱۲۳۴۵"
                aria-invalid={Boolean(errors.code)}
                {...digitField(form.register("code", { required: "کد ورود را وارد کنید" }), 5)}
              />
              {errors.code ? (
                <span className="field-error" role="alert">
                  {errors.code.message}
                </span>
              ) : null}
            </label>
            {error ? (
              <p className="field-error" role="alert">
                {error}
              </p>
            ) : null}
            <div className="form-actions">
              <button type="button" className="wax-seal wax-seal--ghost" onClick={() => { setStep("phone"); setError(""); }}>
                تغییر شماره
              </button>
              <button type="submit" className="wax-seal" disabled={loading}>
                {loading ? "در حال ورود…" : "ورود"}
              </button>
            </div>
            <p className="field-hint">
              <button type="button" className="text-button" disabled={loading} onClick={() => requestCode({ phone })}>
                ارسال دوبارهٔ کد
              </button>
            </p>
          </form>
        )}
      </section>
    </div>
  );
}

function OrdersForCustomer({ profile, onLogout }: { profile: CustomerProfile; onLogout: () => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const orders = useQuery({
    queryKey: ["orders", "mine"],
    queryFn: () => api<Order[]>("/orders/mine"),
  });

  return (
    <div className="narrow-page">
      <section className="form-panel panel">
        <div className="session-bar">
          <p>
            وارد شده‌اید با <span dir="ltr">{profile.phone}</span>
          </p>
          <button type="button" className="text-button" onClick={onLogout}>
            خروج
          </button>
        </div>
        <h1>سفارش من</h1>
        {orders.isLoading ? (
          <p className="notice">در حال خواندن سفارش‌ها…</p>
        ) : orders.isError ? (
          <p className="notice notice--warn">سفارش‌ها خوانده نشد؛ کمی بعد دوباره تلاش کنید.</p>
        ) : (orders.data ?? []).length === 0 ? (
          <p className="notice">هنوز سفارشی با این شماره ثبت نشده است.</p>
        ) : (
          <ul className="order-list">
            {(orders.data ?? []).map((order) => {
              const expanded = openId === order.id;
              const status = order.status as OrderStatus;
              return (
                <li key={order.id}>
                  <button
                    type="button"
                    className={`order-card${expanded ? " is-open" : ""}`}
                    onClick={() => setOpenId(expanded ? null : order.id)}
                    aria-expanded={expanded}
                  >
                    <span>
                      <strong dir="ltr" className="order-code">
                        {order.code}
                      </strong>
                      <small>{formatJalali(order.createdAt)}</small>
                    </span>
                    <span className="order-card-meta">
                      <small>{ORDER_STATUS_LABELS[status] ?? order.status}</small>
                      <Price toman={order.totalToman} size="sm" />
                    </span>
                  </button>
                  {expanded ? <OrderDetails order={order} /> : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
