import { PAYMENT_PROVIDER_LABELS } from "@magic-cottage/shared";
import type { Order } from "./types";

export function paymentMethodLabel(order: Pick<Order, "paidAt" | "paymentProvider">) {
  const provider = order.paymentProvider
    ? (PAYMENT_PROVIDER_LABELS[order.paymentProvider] ?? order.paymentProvider)
    : null;
  if (order.paidAt && provider) return provider;
  if (provider) return `${provider} · پرداخت نشده`;
  return "پرداخت نشده";
}
