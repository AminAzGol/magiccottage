"use client";

import { useEffect, useRef, useState, type ChangeEvent } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import {
  digitsOnly,
  formatIranianMobile,
  formatJalali,
  formatNumberFa,
  IRANIAN_PHONE_MESSAGE,
  normalizeIranianMobile,
  ORDER_STATUS_LABELS,
  sanitizePhoneInput,
  type OrderStatus,
} from "@magic-cottage/shared";
import { api, ApiError } from "../lib/api";
import { useCustomerSession } from "../lib/customer";
import { identifyPosthogByPhone } from "../lib/posthog";
import { usePosthogIdentifyPhone } from "../lib/use-posthog-identify";
import { OrderDetails, OrderPayButton, orderAwaitingPayment, orderNeedsPayment } from "../components/OrderDetails";
import { ChevronIcon } from "../components/Icons";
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

function phoneField(register: UseFormRegisterReturn) {
  return {
    ...register,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      event.target.value = sanitizePhoneInput(event.target.value);
      return register.onChange(event);
    },
  };
}

function statusTone(status: OrderStatus, unpaid: boolean) {
  if (status === "CANCELLED") return "order-status--cancel";
  if (status === "DELIVERED") return "order-status--done";
  if (unpaid) return "order-status--pay";
  if (status === "SHIPPED") return "order-status--ship";
  if (status === "CRAFTING") return "order-status--craft";
  return "order-status--progress";
}

function orderPreview(order: Order) {
  const first = order.items[0];
  if (!first) return "بدون کالا";
  if (order.items.length === 1) {
    return first.pieceName ? `${first.productName} — ${first.pieceName}` : first.productName;
  }
  return `${first.productName} و ${formatNumberFa(order.items.length - 1)} کالای دیگر`;
}

function itemCount(order: Order) {
  return order.items.reduce((sum, line) => sum + line.quantity, 0);
}

export function TrackPage() {
  const session = useCustomerSession();
  if (!session.ready || session.loading) {
    return (
      <div className="narrow-page" aria-busy="true">
        <section className="form-panel panel">
          <h1>سفارش من</h1>
          <p className="panel-intro">
            با همان شماره‌ای که سفارش داده‌اید وارد شوید تا وضعیت و پرداخت سفارش‌ها را ببینید.
          </p>
          <div className="form-row">
            موبایل
            <span className="skeleton-line" style={{ width: "100%", height: 46, margin: 0 }} />
            <span className="field-hint">ثبت سفارش بدون ورود هم ممکن است؛ بعداً با همین شماره پیگیری کنید.</span>
          </div>
          <div className="form-actions">
            <span className="wax-seal">ارسال کد ورود</span>
          </div>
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
  const [resendIn, setResendIn] = useState(0);
  const codeRef = useRef<HTMLInputElement | null>(null);
  const typedPhone = form.watch("phone");
  usePosthogIdentifyPhone(phone || typedPhone);

  useEffect(() => {
    if (resendIn <= 0) return;
    const timer = window.setTimeout(() => setResendIn((value) => value - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [resendIn]);

  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
  }, [step]);

  async function requestCode(values: { phone: string }) {
    setError("");
    const normalized = normalizeIranianMobile(values.phone);
    if (!normalized) {
      setError(IRANIAN_PHONE_MESSAGE);
      return;
    }
    setLoading(true);
    try {
      const result = await api<{ resendAfterSeconds?: number }>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({ phone: normalized }),
      });
      setPhone(normalized);
      identifyPosthogByPhone(normalized);
      setStep("code");
      setResendIn(result.resendAfterSeconds ?? 90);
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

  const codeField = digitField(
    form.register("code", { required: "کد ورود را وارد کنید" }),
    5,
  );

  return (
    <div className="narrow-page">
      <section className="form-panel panel">
        <h1>سفارش من</h1>
        <p className="panel-intro">
          {step === "phone"
            ? "با همان شماره‌ای که سفارش داده‌اید وارد شوید تا وضعیت و پرداخت سفارش‌ها را ببینید."
            : `کد ۵ رقمی به ${formatIranianMobile(phone)} پیامک شد.`}
        </p>
        {step === "phone" ? (
          <form onSubmit={form.handleSubmit(requestCode)} noValidate>
            <label className="form-row">
              موبایل
              <input
                dir="ltr"
                inputMode="tel"
                autoComplete="tel"
                placeholder="09121234567"
                aria-invalid={Boolean(errors.phone)}
                {...phoneField(
                  form.register("phone", {
                    required: "شماره موبایل را وارد کنید",
                    validate: (value) => Boolean(normalizeIranianMobile(value)) || IRANIAN_PHONE_MESSAGE,
                  }),
                )}
              />
              {errors.phone ? (
                <span className="field-error" role="alert">
                  {errors.phone.message}
                </span>
              ) : (
                <span className="field-hint">ثبت سفارش بدون ورود هم ممکن است؛ بعداً با همین شماره پیگیری کنید.</span>
              )}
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
            <label className="form-row">
              کد ورود
              <input
                className="otp-input"
                dir="ltr"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={5}
                placeholder="۱۲۳۴۵"
                aria-invalid={Boolean(errors.code)}
                {...codeField}
                ref={(node) => {
                  codeField.ref(node);
                  codeRef.current = node;
                }}
              />
              {errors.code ? (
                <span className="field-error" role="alert">
                  {errors.code.message}
                </span>
              ) : (
                <span className="field-hint">کد تا پنج دقیقه معتبر است.</span>
              )}
            </label>
            {error ? (
              <p className="field-error" role="alert">
                {error}
              </p>
            ) : null}
            <div className="form-actions">
              <button type="submit" className="wax-seal" disabled={loading}>
                {loading ? "در حال ورود…" : "ورود"}
              </button>
              <button
                type="button"
                className="wax-seal wax-seal--ghost"
                onClick={() => {
                  setStep("phone");
                  setError("");
                  setResendIn(0);
                }}
              >
                تغییر شماره
              </button>
            </div>
            <p className="field-hint">
              <button
                type="button"
                className="text-button"
                disabled={loading || resendIn > 0}
                onClick={() => void requestCode({ phone })}
              >
                {resendIn > 0 ? `ارسال دوباره تا ${formatNumberFa(resendIn)} ثانیه دیگر` : "ارسال دوبارهٔ کد"}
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
  const openedOnce = useRef(false);
  const orders = useQuery({
    queryKey: ["orders", "mine"],
    queryFn: () => api<Order[]>("/orders/mine"),
  });
  const list = orders.data ?? [];

  useEffect(() => {
    if (openedOnce.current || !orders.data) return;
    openedOnce.current = true;
    const unpaid = orders.data.find(orderNeedsPayment);
    if (unpaid) setOpenId(unpaid.id);
  }, [orders.data]);

  return (
    <div className="narrow-page">
      <section className="form-panel panel">
        <div className="session-bar">
          <p>
            {profile.fullName ? <strong>{profile.fullName}</strong> : "وارد شده‌اید"}
            <span dir="ltr" className="session-phone">
              {formatIranianMobile(profile.phone)}
            </span>
          </p>
          <button type="button" className="text-button" onClick={onLogout}>
            خروج
          </button>
        </div>
        <h1>سفارش من</h1>
        {orders.isLoading ? (
          <div className="order-list" aria-busy="true">
            <span className="skeleton-line" style={{ height: 72 }} />
            <span className="skeleton-line" style={{ height: 72 }} />
            <span className="skeleton-line" style={{ height: 72 }} />
          </div>
        ) : orders.isError ? (
          <div className="notice notice--warn">
            <p>سفارش‌ها خوانده نشد؛ کمی بعد دوباره تلاش کنید.</p>
            <button type="button" className="text-button" onClick={() => void orders.refetch()}>
              تلاش دوباره
            </button>
          </div>
        ) : list.length === 0 ? (
          <div className="orders-empty">
            <p className="panel-intro">هنوز سفارشی با این شماره ثبت نشده است.</p>
            <Link href="/shop" className="wax-seal">
              رفتن به فروشگاه
            </Link>
          </div>
        ) : (
          <>
            <p className="panel-intro">
              {formatNumberFa(list.length)} سفارش با این شماره. برای دیدن جزئیات، هر سفارش را باز کنید.
            </p>
            <ul className="order-list">
              {list.map((order) => {
                const expanded = openId === order.id;
                const status = order.status as OrderStatus;
                const awaiting = orderAwaitingPayment(order);
                const unpaid = orderNeedsPayment(order);
                const panelId = `order-panel-${order.id}`;
                return (
                  <li key={order.id} className={`order-item${expanded ? " is-open" : ""}`}>
                    <div className="order-card">
                      <button
                        type="button"
                        className="order-card-toggle"
                        onClick={() => setOpenId(expanded ? null : order.id)}
                        aria-expanded={expanded}
                        aria-controls={panelId}
                        aria-label={`جزئیات سفارش ${order.code}`}
                      >
                        <span className="order-card-main">
                          <strong className="order-code">
                            <bdi>{order.code}</bdi>
                          </strong>
                          <small className="order-card-preview">
                            {order.isCrafting ? <span className="crafting-badge">سفارش ساخت</span> : null}
                            {orderPreview(order)}
                          </small>
                          <small>
                            {formatJalali(order.createdAt)} · {formatNumberFa(itemCount(order))} قلم
                          </small>
                        </span>
                        <span className="order-card-meta">
                          <span className={`order-status ${statusTone(status, awaiting)}`}>
                            {ORDER_STATUS_LABELS[status] ?? order.status}
                          </span>
                          <Price toman={order.totalToman} size="sm" />
                        </span>
                        <ChevronIcon className={`order-card-chevron${expanded ? " is-open" : ""}`} />
                      </button>
                      {unpaid && !expanded ? (
                        <div className="order-card-pay">
                          <OrderPayButton order={order} className="wax-seal wax-seal--sm" />
                        </div>
                      ) : null}
                    </div>
                    {expanded ? (
                      <div className="order-card-body" id={panelId}>
                        <OrderDetails order={order} />
                        <div className="form-actions">
                          <OrderPayButton order={order} />
                          <Link href={`/order/${order.code}`} className="wax-seal wax-seal--ghost">
                            طومار سفارش
                          </Link>
                        </div>
                      </div>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
    </div>
  );
}
