"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ORDER_STATUS_LABELS,
  formatIranianMobile,
  formatJalali,
  formatNumberFa,
  SHOPPER_PAYMENT_RETRY,
  type OrderStatus,
} from "@magic-cottage/shared";
import { api, ApiError } from "../lib/api";
import { usePosthogIdentifyPhone } from "../lib/use-posthog-identify";
import { Price } from "./Price";
import { CheckIcon } from "./Icons";
import type { Order } from "../lib/types";

const FLOW: OrderStatus[] = [
  "AWAITING_PAYMENT",
  "PENDING_REVIEW",
  "CONFIRMED",
  "PACKING",
  "SHIPPED",
  "DELIVERED",
];

const CRAFTING_FLOW: OrderStatus[] = [
  "AWAITING_PAYMENT",
  "PENDING_REVIEW",
  "CONFIRMED",
  "CRAFTING",
  "PACKING",
  "SHIPPED",
  "DELIVERED",
];

export function CraftingOrderNote({ order }: { order: Order }) {
  if (!order.isCrafting) return null;
  return (
    <div className="crafting-note" role="note">
      <strong className="crafting-note-title">سفارش ساخت</strong>
      <p>
        کالاهای «سفارش ساخت» پس از پرداخت برایتان ساخته می‌شوند
        {order.craftingDays ? (
          <>
            {" "}
            و ساخت حدود <strong>{formatNumberFa(order.craftingDays)} روز</strong> طول می‌کشد
          </>
        ) : null}
        . پس از پایان ساخت، همهٔ کالاهای این سفارش با هم بسته‌بندی و ارسال می‌شوند.
      </p>
    </div>
  );
}

export function orderNeedsPayment(order: Order) {
  return order.status === "AWAITING_PAYMENT" && !order.paidAt && order.canPay !== false;
}

export function orderAwaitingPayment(order: Order) {
  return order.status === "AWAITING_PAYMENT" && !order.paidAt;
}

export function OrderPayButton({
  order,
  className = "wax-seal",
}: {
  order: Order;
  className?: string;
}) {
  const [paying, setPaying] = useState(false);
  const [payError, setPayError] = useState("");

  if (!orderNeedsPayment(order)) return null;

  async function payNow() {
    setPayError("");
    setPaying(true);
    try {
      const started = await api<Order>(`/orders/${order.code}/pay`, { method: "POST" });
      if (!started.paymentUrl) throw new Error("missing-url");
      window.location.assign(started.paymentUrl);
    } catch (error) {
      setPaying(false);
      setPayError(error instanceof ApiError ? error.message : SHOPPER_PAYMENT_RETRY);
    }
  }

  return (
    <span className="order-pay">
      {payError ? (
        <p className="field-error" role="alert">
          {payError}
        </p>
      ) : null}
      <button type="button" className={className} onClick={() => void payNow()} disabled={paying}>
        {paying ? "در حال انتقال…" : "پرداخت آنلاین"}
      </button>
    </span>
  );
}

export function OrderReceipt({
  order,
  notice,
  variant,
}: {
  order: Order;
  notice?: string;
  variant?: "paid" | "awaiting" | "failed";
}) {
  usePosthogIdentifyPhone(order.phone, { name: order.fullName });
  const unpaid = orderAwaitingPayment(order);
  const paid = Boolean(order.paidAt);
  const mode = variant ?? (paid ? "paid" : unpaid ? "awaiting" : "paid");
  const failed = mode === "failed";
  const copy =
    mode === "paid"
      ? {
          title: order.isCrafting ? "سفارش ساخت ثبت شد" : "پرداخت ثبت شد",
          intro: order.isCrafting
            ? "پرداخت با موفقیت انجام شد. ساخت کالاهای شما را شروع می‌کنیم و پس از آماده شدن ارسال می‌کنیم."
            : "پرداخت با موفقیت انجام شد. سفارش را بررسی می‌کنیم و برای ارسال آماده می‌کنیم.",
        }
      : mode === "failed"
        ? {
            title: "پرداخت انجام نشد",
            intro: notice ?? "پرداخت کامل نشد. سبد خرید باقی است و می‌توانید دوباره تلاش کنید.",
          }
        : {
            title: "در انتظار پرداخت",
            intro: "سفارش ثبت شده؛ برای تکمیل خرید، پرداخت آنلاین را انجام دهید.",
          };

  return (
    <div className="narrow-page">
      <section className={`form-panel panel order-confirm${failed ? " order-confirm--failed" : ""}`}>
        {mode === "paid" ? (
          <Image
            src="/stump.webp"
            alt="مهر کلبه"
            width={176}
            height={176}
            className="wax-seal-hero"
            sizes="176px"
            priority
          />
        ) : null}
        <h1>{copy.title}</h1>
        <p className={`panel-intro${failed ? " order-fail-intro" : ""}`} role={failed ? "alert" : undefined}>
          {copy.intro}
        </p>
        {notice && mode !== "failed" ? (
          <p className="notice notice--warn" role="alert">
            {notice}
          </p>
        ) : null}
        <OrderDetails order={order} />
        <div className="form-actions">
          <OrderPayButton order={order} />
          {failed ? (
            <Link href="/cart" className="wax-seal wax-seal--ghost">
              سبد خرید
            </Link>
          ) : (
            <Link href="/shop" className={paid ? "wax-seal" : "wax-seal wax-seal--ghost"}>
              ادامهٔ خرید
            </Link>
          )}
          <Link href="/track" className="wax-seal wax-seal--ghost">
            سفارش من
          </Link>
        </div>
      </section>
    </div>
  );
}

export function OrderDetails({ order }: { order: Order }) {
  const status = order.status as OrderStatus;
  const cancelled = status === "CANCELLED";
  const flow = order.isCrafting ? CRAFTING_FLOW : FLOW;
  const reached = flow.indexOf(status);

  return (
    <div className="order-details">
      <dl className="order-facts">
        <div>
          <dt>کد سفارش</dt>
          <dd className="order-code">
            <bdi>{order.code}</bdi>
          </dd>
        </div>
        <div>
          <dt>تاریخ</dt>
          <dd>{formatJalali(order.createdAt)}</dd>
        </div>
        {order.isCrafting ? (
          <div>
            <dt>نوع سفارش</dt>
            <dd>
              <span className="crafting-badge">سفارش ساخت</span>
            </dd>
          </div>
        ) : null}
        <div>
          <dt>وضعیت</dt>
          <dd>{ORDER_STATUS_LABELS[status] ?? order.status}</dd>
        </div>
        <div>
          <dt>پرداخت</dt>
          <dd>
            {order.paidAt
              ? "آنلاین، انجام‌شده"
              : orderNeedsPayment(order)
                ? "در انتظار پرداخت آنلاین"
                : status === "AWAITING_PAYMENT"
                  ? order.isCrafting
                    ? "کالا دیگر در فروشگاه نیست"
                    : "کالا دیگر موجود نیست"
                  : "ثبت نشده"}
          </dd>
        </div>
      </dl>

      {cancelled ? null : <CraftingOrderNote order={order} />}

      {cancelled ? (
        <p className="notice notice--warn">این سفارش لغو شده است.</p>
      ) : (
        <>
          {orderAwaitingPayment(order) && !orderNeedsPayment(order) ? (
            <p className="notice notice--warn">
              {order.isCrafting
                ? "یکی از کالاهای این سفارش دیگر در فروشگاه نیست؛ پرداخت ممکن نیست."
                : "یکی از کالاهای این سفارش دیگر در انبار موجود نیست؛ پرداخت ممکن نیست."}
            </p>
          ) : null}
          <ol className="timeline">
          {flow.map((stage, index) => {
            const state = index < reached ? "done" : index === reached ? "current" : "";
            return (
              <li key={stage} className={`timeline-step ${state}`}>
                <span className="timeline-mark" aria-hidden="true">
                  {index < reached ? <CheckIcon /> : null}
                </span>
                <span className="timeline-label">
                  {ORDER_STATUS_LABELS[stage]}
                  {index === reached ? <small>مرحلهٔ کنونی</small> : null}
                </span>
              </li>
            );
          })}
        </ol>
        </>
      )}

      <section className="order-block">
        <h2>کالاها</h2>
        <ul className="review-lines">
          {order.items.map((line) => (
            <li key={line.id}>
              <span>
                {line.isCrafted ? <span className="crafting-badge">سفارش ساخت</span> : null}
                {line.productName}
                {line.pieceName || line.skuLabel ? <small> — {line.pieceName || line.skuLabel}</small> : null}
                <small> × {formatNumberFa(line.quantity)}</small>
              </span>
              <Price toman={line.lineTotalToman ?? line.unitPriceToman * line.quantity} size="sm" />
            </li>
          ))}
        </ul>
      </section>

      <dl className="summary-rows">
        <div>
          <dt>جمع کالاها</dt>
          <dd>
            <Price toman={order.subtotalToman} />
          </dd>
        </div>
        {order.discountToman ? (
          <div className="summary-discount">
            <dt>
              کد تخفیف{order.discountCode ? <> (<bdi dir="ltr">{order.discountCode}</bdi>)</> : null}
            </dt>
            <dd>
              −<Price toman={order.discountToman} />
            </dd>
          </div>
        ) : null}
        <div>
          <dt>ارسال ({order.shippingName})</dt>
          <dd>
            <Price toman={order.shippingToman} />
          </dd>
        </div>
      </dl>
      <p className="summary-total">
        <span>مبلغ کل</span>
        <Price toman={order.totalToman} size="lg" />
      </p>

      <section className="order-block">
        <h2>گیرنده</h2>
        <p className="review-address">
          {order.fullName} — <span dir="ltr">{formatIranianMobile(order.phone)}</span>
          <br />
          {order.province}، {order.city}، {order.addressLine}
          {order.postalCode ? (
            <>
              <br />
              کد پستی: <span dir="ltr">{order.postalCode}</span>
            </>
          ) : null}
        </p>
      </section>
    </div>
  );
}
