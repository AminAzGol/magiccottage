import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router";
import { useForm } from "react-hook-form";
import {
  IRAN_PROVINCES,
  citiesOf,
  createOrderSchema,
  formatToman,
  type CreateOrderInput,
} from "@magic-cottage/shared";
import { api, ApiError } from "../lib/api";
import { useCart } from "../lib/cart";
import type { Order, Paginated, ProductCard, ShippingMethod } from "../lib/types";

type FormValues = Omit<CreateOrderInput, "items" | "shippingMethodId"> & { shippingMethodId: string };

export function CheckoutPage() {
  const navigate = useNavigate();
  const items = useCart((s) => s.items);
  const clear = useCart((s) => s.clear);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const form = useForm<FormValues>({
    defaultValues: {
      fullName: "",
      phone: "",
      province: "تهران",
      city: "تهران",
      addressLine: "",
      postalCode: "",
      notes: "",
      shippingMethodId: "",
    },
  });
  const province = form.watch("province");
  const cities = useMemo(() => citiesOf(province), [province]);

  const shipping = useQuery({
    queryKey: ["shipping"],
    queryFn: () => api<ShippingMethod[]>("/shipping-methods"),
  });
  const products = useQuery({
    queryKey: ["products", "cart", items.map((i) => i.productId).join(",")],
    queryFn: () => {
      const ids = items.map((i) => i.productId).join(",");
      return api<Paginated<ProductCard>>(`/products?ids=${encodeURIComponent(ids)}&pageSize=48`);
    },
    enabled: items.length > 0,
  });
  const byId = new Map((products.data?.items ?? []).map((p) => [p.id, p]));
  const lines = items
    .map((line) => {
      const product = byId.get(line.productId);
      return product ? { ...line, product } : null;
    })
    .filter((row): row is { productId: string; quantity: number; product: ProductCard } => Boolean(row));
  const subtotal = lines.reduce((sum, line) => sum + line.product.priceToman * line.quantity, 0);
  const method = shipping.data?.find((s) => s.id === form.watch("shippingMethodId"));

  async function submit(values: FormValues) {
    setError("");
    const payload = {
      ...values,
      notes: values.notes || undefined,
      items: items.map((item) => ({ productId: item.productId, quantity: item.quantity })),
    };
    const parsed = createOrderSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "فرم را کامل کنید");
      return;
    }
    try {
      const order = await api<Order>("/orders", {
        method: "POST",
        body: JSON.stringify(parsed.data),
      });
      clear();
      navigate(`/order/${order.code}`, { state: { order } });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ثبت سفارش ممکن نشد");
    }
  }

  if (items.length === 0) {
    return <p className="empty">سبد خالی است؛ چیزی برای سفارش نیست.</p>;
  }

  return (
    <section className="form-panel panel">
      <h1>ثبت سفارش</h1>
      <div className="steps">
        {["آدرس", "روش ارسال", "بازبینی"].map((label, index) => (
          <div key={label} className={`step ${index === step ? "active" : ""} ${index < step ? "done" : ""}`}>
            <i />
            {label}
          </div>
        ))}
      </div>
      <form onSubmit={form.handleSubmit(submit)}>
        {step === 0 ? (
          <>
            <label className="form-row">
              نام و نام خانوادگی
              <input {...form.register("fullName")} />
            </label>
            <label className="form-row">
              موبایل
              <input {...form.register("phone")} dir="ltr" placeholder="09121234567" />
            </label>
            <label className="form-row">
              استان
              <select
                {...form.register("province", {
                  onChange: (event) => {
                    const next = citiesOf(event.target.value)[0] ?? "";
                    form.setValue("city", next);
                  },
                })}
              >
                {IRAN_PROVINCES.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-row">
              شهر
              <select {...form.register("city")}>
                {cities.map((city) => (
                  <option key={city} value={city}>
                    {city}
                  </option>
                ))}
              </select>
            </label>
            <label className="form-row">
              نشانی
              <textarea rows={3} {...form.register("addressLine")} />
            </label>
            <label className="form-row">
              کد پستی
              <input {...form.register("postalCode")} dir="ltr" />
            </label>
            <label className="form-row">
              یادداشت (اختیاری)
              <textarea rows={2} {...form.register("notes")} />
            </label>
            <button type="button" className="wax-seal" onClick={() => setStep(1)}>
              ادامه
            </button>
          </>
        ) : null}
        {step === 1 ? (
          <>
            {(shipping.data ?? []).map((item) => (
              <label key={item.id} className="form-row">
                <input type="radio" value={item.id} {...form.register("shippingMethodId")} />
                {item.name} — {formatToman(item.priceToman)} ({item.estimatedDays} روز)
              </label>
            ))}
            <div className="admin-actions">
              <button type="button" className="wax-seal" onClick={() => setStep(0)}>
                بازگشت
              </button>
              <button type="button" className="wax-seal" onClick={() => setStep(2)}>
                ادامه
              </button>
            </div>
          </>
        ) : null}
        {step === 2 ? (
          <>
            {lines.map((line) => (
              <p key={line.productId}>
                {line.product.name} × {line.quantity} — {formatToman(line.product.priceToman * line.quantity)}
              </p>
            ))}
            <p>ارسال: {method ? formatToman(method.priceToman) : "انتخاب نشده"}</p>
            <p className="ledger-total">
              مبلغ کل: {formatToman(subtotal + (method?.priceToman ?? 0))}
            </p>
            <p>پرداخت آنلاین نیست؛ پس از ثبت سفارش برای هماهنگی تماس می‌گیریم.</p>
            {error ? <p className="error">{error}</p> : null}
            <div className="admin-actions">
              <button type="button" className="wax-seal" onClick={() => setStep(1)}>
                بازگشت
              </button>
              <button type="submit" className="wax-seal">
                ثبت سفارش
              </button>
            </div>
          </>
        ) : null}
      </form>
    </section>
  );
}
