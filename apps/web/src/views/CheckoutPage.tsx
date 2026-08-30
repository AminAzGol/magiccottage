"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Controller, useForm, type UseFormRegisterReturn } from "react-hook-form";
import {
  IRAN_PROVINCES,
  citiesOf,
  createOrderSchema,
  digitsOnly,
  formatNumberFa,
  type CreateOrderInput,
} from "@magic-cottage/shared";
import { api, ApiError } from "../lib/api";
import { Price } from "../components/Price";
import { CheckIcon } from "../components/Icons";
import { SearchSelect } from "../components/SearchSelect";
import { ShopImage } from "../components/ShopImage";
import { useCart, useCartReady } from "../lib/cart";
import type { Order, Paginated, ProductCard, ShippingMethod } from "../lib/types";

type FormValues = Omit<CreateOrderInput, "items" | "shippingMethodId"> & { shippingMethodId: string };

const STEPS = ["آدرس", "روش ارسال", "بازبینی"];
const ADDRESS_FIELDS = ["fullName", "phone", "province", "city", "addressLine", "postalCode"] as const;

/** Lets people type Persian digits into fields the API expects in ASCII. */
function numeric(field: UseFormRegisterReturn, maxLength: number) {
  return {
    ...field,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      event.target.value = digitsOnly(event.target.value, maxLength);
      return field.onChange(event);
    },
  };
}

export function CheckoutPage() {
  const router = useRouter();
  const ready = useCartReady();
  const items = useCart((s) => s.items);
  const clear = useCart((s) => s.clear);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const form = useForm<FormValues>({
    mode: "onTouched",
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
  const { errors } = form.formState;
  const province = form.watch("province");
  const cities = useMemo(() => citiesOf(province), [province]);
  const selectedShipping = form.watch("shippingMethodId");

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

  // Pre-select a method so the second step is never a dead end.
  useEffect(() => {
    if (!selectedShipping && shipping.data?.length) {
      form.setValue("shippingMethodId", shipping.data[0].id);
    }
  }, [shipping.data, selectedShipping, form]);

  const byId = new Map((products.data?.items ?? []).map((p) => [p.id, p]));
  const lines = items
    .map((line) => {
      const product = byId.get(line.productId);
      return product ? { ...line, product } : null;
    })
    .filter((row): row is { productId: string; quantity: number; product: ProductCard } => Boolean(row));
  const subtotal = lines.reduce((sum, line) => sum + line.product.priceToman * line.quantity, 0);
  const method = shipping.data?.find((s) => s.id === selectedShipping);
  const total = subtotal + (method?.priceToman ?? 0);

  async function goToStep(next: number) {
    setError("");
    if (next > 0 && !(await form.trigger(ADDRESS_FIELDS))) return;
    if (next > 1 && !(await form.trigger("shippingMethodId"))) return;
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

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
    setSubmitting(true);
    try {
      const order = await api<Order>("/orders", { method: "POST", body: JSON.stringify(parsed.data) });
      clear();
      router.push(`/order/${order.code}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "ثبت سفارش ممکن نشد");
    } finally {
      setSubmitting(false);
    }
  }

  if (!ready) {
    return (
      <div className="checkout-layout" aria-busy="true">
        <section className="form-panel panel">
          <span className="skeleton-line" style={{ width: "40%", height: 24 }} />
          <span className="skeleton-line" style={{ width: "80%" }} />
        </section>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="empty-state">
        <p className="empty-state-mark" aria-hidden="true">
          ✦
        </p>
        <h1 className="empty-state-title">سبد خالی است</h1>
        <p>چیزی برای سفارش نیست.</p>
        <Link href="/shop" className="wax-seal">
          گشتی در فروشگاه
        </Link>
      </div>
    );
  }

  return (
    <div className="checkout-layout">
      <section className="form-panel panel">
        <h1>ثبت سفارش</h1>

        <ol className="steps">
          {STEPS.map((label, index) => {
            const state = index === step ? "active" : index < step ? "done" : "";
            return (
              <li key={label} className={`step ${state}`}>
                <button
                  type="button"
                  onClick={() => (index < step ? goToStep(index) : undefined)}
                  disabled={index >= step}
                  aria-current={index === step ? "step" : undefined}
                >
                  <span className="step-mark">
                    {index < step ? <CheckIcon /> : formatNumberFa(index + 1)}
                  </span>
                  <span className="step-label">{label}</span>
                </button>
              </li>
            );
          })}
        </ol>

        <form onSubmit={form.handleSubmit(submit)} noValidate>
          {step === 0 ? (
            <div className="form-grid">
              <label className="form-row">
                نام و نام خانوادگی
                <input
                  autoComplete="name"
                  aria-invalid={Boolean(errors.fullName)}
                  {...form.register("fullName", {
                    required: "نام را وارد کنید",
                    minLength: { value: 2, message: "نام را کامل وارد کنید" },
                  })}
                />
                {errors.fullName ? (
                  <span className="field-error" role="alert">
                    {errors.fullName.message}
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
                  {...numeric(
                    form.register("phone", {
                      required: "شماره موبایل را وارد کنید",
                      pattern: {
                        value: /^09\d{9}$/,
                        message: "شماره موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد",
                      },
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

              <div className="form-row">
                <span>استان</span>
                <Controller
                  name="province"
                  control={form.control}
                  rules={{ required: "استان را انتخاب کنید" }}
                  render={({ field }) => (
                    <SearchSelect
                      value={field.value}
                      placeholder="استان را انتخاب کنید"
                      searchPlaceholder="جستجوی استان…"
                      invalid={Boolean(errors.province)}
                      options={IRAN_PROVINCES.map((item) => ({ value: item.name, label: item.name }))}
                      onChange={(next) => {
                        field.onChange(next);
                        const nextCities = citiesOf(next);
                        if (!nextCities.includes(form.getValues("city"))) {
                          form.setValue("city", nextCities[0] ?? "", { shouldValidate: true, shouldDirty: true });
                        }
                      }}
                    />
                  )}
                />
                {errors.province ? (
                  <span className="field-error" role="alert">
                    {errors.province.message}
                  </span>
                ) : null}
              </div>

              <div className="form-row">
                <span>شهر</span>
                <Controller
                  name="city"
                  control={form.control}
                  rules={{ required: "شهر را انتخاب کنید" }}
                  render={({ field }) => (
                    <SearchSelect
                      value={field.value}
                      placeholder="شهر را انتخاب کنید"
                      searchPlaceholder="جستجوی شهر…"
                      invalid={Boolean(errors.city)}
                      options={cities.map((city) => ({ value: city, label: city }))}
                      onChange={field.onChange}
                    />
                  )}
                />
                {errors.city ? (
                  <span className="field-error" role="alert">
                    {errors.city.message}
                  </span>
                ) : null}
              </div>

              <label className="form-row form-row--wide">
                نشانی
                <textarea
                  rows={3}
                  autoComplete="street-address"
                  placeholder="خیابان، کوچه، پلاک، واحد"
                  aria-invalid={Boolean(errors.addressLine)}
                  {...form.register("addressLine", {
                    required: "نشانی را وارد کنید",
                    minLength: { value: 8, message: "نشانی کامل را وارد کنید" },
                  })}
                />
                {errors.addressLine ? (
                  <span className="field-error" role="alert">
                    {errors.addressLine.message}
                  </span>
                ) : null}
              </label>

              <label className="form-row">
                کد پستی
                <input
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="1234567890"
                  aria-invalid={Boolean(errors.postalCode)}
                  {...numeric(
                    form.register("postalCode", {
                      required: "کد پستی را وارد کنید",
                      pattern: { value: /^\d{10}$/, message: "کد پستی باید ۱۰ رقم باشد" },
                    }),
                    10,
                  )}
                />
                {errors.postalCode ? (
                  <span className="field-error" role="alert">
                    {errors.postalCode.message}
                  </span>
                ) : null}
              </label>

              <label className="form-row form-row--wide">
                یادداشت (اختیاری)
                <textarea rows={2} placeholder="نکته‌ای برای بسته‌بندی یا تحویل" {...form.register("notes")} />
              </label>

              <div className="form-actions">
                <button type="button" className="wax-seal" onClick={() => goToStep(1)}>
                  ادامه به روش ارسال
                </button>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <>
              <fieldset className="ship-options">
                <legend className="sr-only">روش ارسال</legend>
                {shipping.isLoading ? (
                  <p className="notice">در حال خواندن روش‌های ارسال…</p>
                ) : shipping.isError ? (
                  <p className="notice">روش‌های ارسال خوانده نشد؛ کمی بعد دوباره تلاش کنید.</p>
                ) : (
                  (shipping.data ?? []).map((option) => (
                    <label
                      key={option.id}
                      className={`ship-option${selectedShipping === option.id ? " is-selected" : ""}`}
                    >
                      <input
                        type="radio"
                        value={option.id}
                        {...form.register("shippingMethodId", { required: "روش ارسال را انتخاب کنید" })}
                      />
                      <span className="ship-body">
                        <strong>{option.name}</strong>
                        <small>تحویل تا {formatNumberFa(option.estimatedDays)} روز کاری</small>
                      </span>
                      <Price toman={option.priceToman} size="sm" />
                    </label>
                  ))
                )}
              </fieldset>
              {errors.shippingMethodId ? (
                <p className="field-error" role="alert">
                  {errors.shippingMethodId.message}
                </p>
              ) : null}
              <div className="form-actions">
                <button type="button" className="wax-seal wax-seal--ghost" onClick={() => goToStep(0)}>
                  بازگشت
                </button>
                <button type="button" className="wax-seal" onClick={() => goToStep(2)}>
                  ادامه به بازبینی
                </button>
              </div>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <section className="review-block">
                <h2>کالاها</h2>
                <ul className="review-lines">
                  {lines.map((line) => (
                    <li key={line.productId}>
                      <span>
                        {line.product.name}
                        <small> × {formatNumberFa(line.quantity)}</small>
                      </span>
                      <Price toman={line.product.priceToman * line.quantity} size="sm" />
                    </li>
                  ))}
                </ul>
              </section>

              <section className="review-block">
                <h2>گیرنده</h2>
                <p className="review-address">
                  {form.watch("fullName")} — <span dir="ltr">{form.watch("phone")}</span>
                  <br />
                  {form.watch("province")}، {form.watch("city")}، {form.watch("addressLine")}
                  <br />
                  کد پستی: <span dir="ltr">{form.watch("postalCode")}</span>
                </p>
              </section>

              <dl className="summary-rows">
                <div>
                  <dt>جمع کالاها</dt>
                  <dd>
                    <Price toman={subtotal} />
                  </dd>
                </div>
                <div>
                  <dt>ارسال {method ? `(${method.name})` : ""}</dt>
                  <dd>{method ? <Price toman={method.priceToman} /> : "انتخاب نشده"}</dd>
                </div>
              </dl>
              <p className="summary-total">
                <span>مبلغ کل</span>
                <Price toman={total} size="lg" />
              </p>
              <p className="pay-note">
                پرداخت آنلاین نداریم؛ پس از ثبت سفارش برای هماهنگی پرداخت و ارسال تماس می‌گیریم.
              </p>
              {error ? (
                <p className="field-error" role="alert">
                  {error}
                </p>
              ) : null}
              <div className="form-actions">
                <button type="button" className="wax-seal wax-seal--ghost" onClick={() => goToStep(1)}>
                  بازگشت
                </button>
                <button type="submit" className="wax-seal" disabled={submitting}>
                  {submitting ? "در حال ثبت…" : "ثبت سفارش"}
                </button>
              </div>
            </>
          ) : null}
        </form>
      </section>

      <aside className="summary panel" aria-label="خلاصهٔ سفارش">
        <h2>خلاصهٔ سفارش</h2>
        <ul className="summary-items">
          {lines.map((line) => (
            <li key={line.productId}>
              <span className="summary-item-thumb">
                {line.product.images[0] ? (
                  <ShopImage src={line.product.images[0].url} alt="" sizes="44px" />
                ) : null}
              </span>
              <span className="summary-item-name">
                {line.product.name}
                <small>× {formatNumberFa(line.quantity)}</small>
              </span>
              <Price toman={line.product.priceToman * line.quantity} size="sm" />
            </li>
          ))}
        </ul>
        <dl className="summary-rows">
          <div>
            <dt>جمع کالاها</dt>
            <dd>
              <Price toman={subtotal} />
            </dd>
          </div>
          <div>
            <dt>ارسال</dt>
            <dd>{method ? <Price toman={method.priceToman} /> : <span className="summary-muted">—</span>}</dd>
          </div>
        </dl>
        <p className="summary-total">
          <span>مبلغ کل</span>
          <Price toman={total} size="lg" />
        </p>
      </aside>
    </div>
  );
}
