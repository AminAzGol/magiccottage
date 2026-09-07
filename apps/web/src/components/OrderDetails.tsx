import Image from "next/image";
import Link from "next/link";
import {
  ORDER_STATUS_LABELS,
  formatJalali,
  formatNumberFa,
  type OrderStatus,
} from "@magic-cottage/shared";
import { Price } from "./Price";
import { CheckIcon } from "./Icons";
import type { Order } from "../lib/types";

const FLOW: OrderStatus[] = [
  "PENDING_REVIEW",
  "CONFIRMED",
  "AWAITING_PAYMENT",
  "PACKING",
  "SHIPPED",
  "DELIVERED",
];

export function OrderReceipt({ order }: { order: Order }) {
  return (
    <div className="narrow-page">
      <section className="form-panel panel order-confirm">
        <Image
          src="/stump.webp"
          alt="مهر کلبه"
          width={176}
          height={176}
          className="wax-seal-hero"
          sizes="176px"
          priority
        />
        <h1>سفارش ثبت شد</h1>
        <p className="panel-intro">
          پرداختی انجام نشده است. به‌زودی برای هماهنگی پرداخت و ارسال با شما تماس می‌گیریم.
        </p>
        <OrderDetails order={order} />
        <div className="form-actions">
          <Link href="/track" className="wax-seal wax-seal--ghost">
            سفارش من
          </Link>
          <Link href="/shop" className="wax-seal">
            ادامهٔ خرید
          </Link>
        </div>
      </section>
    </div>
  );
}

export function OrderDetails({ order }: { order: Order }) {
  const status = order.status as OrderStatus;
  const cancelled = status === "CANCELLED";
  const reached = FLOW.indexOf(status);

  return (
    <div className="order-details">
      <dl className="order-facts">
        <div>
          <dt>کد سفارش</dt>
          <dd dir="ltr" className="order-code">
            {order.code}
          </dd>
        </div>
        <div>
          <dt>تاریخ</dt>
          <dd>{formatJalali(order.createdAt)}</dd>
        </div>
        <div>
          <dt>وضعیت</dt>
          <dd>{ORDER_STATUS_LABELS[status] ?? order.status}</dd>
        </div>
      </dl>

      {cancelled ? (
        <p className="notice notice--warn">این سفارش لغو شده است.</p>
      ) : (
        <ol className="timeline">
          {FLOW.map((stage, index) => {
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
      )}

      <section className="order-block">
        <h2>کالاها</h2>
        <ul className="review-lines">
          {order.items.map((line) => (
            <li key={line.id}>
              <span>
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
          {order.fullName} — <span dir="ltr">{order.phone}</span>
          <br />
          {order.province}، {order.city}، {order.addressLine}
          <br />
          کد پستی: <span dir="ltr">{order.postalCode}</span>
        </p>
      </section>
    </div>
  );
}
