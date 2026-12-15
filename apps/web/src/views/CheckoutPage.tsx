"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Controller, useForm, type UseFormRegisterReturn } from "react-hook-form";
import {
  IRAN_PROVINCES,
  citiesOf,
  createOrderSchema,
  digitsOnly,
  formatNumberFa,
  IRANIAN_PHONE_MESSAGE,
  normalizeIranianMobile,
  sanitizePhoneInput,
  PAYMENT_METHOD_LABELS,
  SHOPPER_PAYMENT_RETRY,
  type CreateOrderInput,
  type PaymentMethod,
} from "@magic-cottage/shared";
import { api } from "../lib/api";
import { Price } from "../components/Price";
import { CheckIcon } from "../components/Icons";
import { SearchSelect } from "../components/SearchSelect";
import { ShopImage } from "../components/ShopImage";
import { coverMedia, type MediaItem } from "../lib/media";
import { StoryPlayer, VideoPoster } from "../components/MediaGallery";
import {
  useCart,
  useCartReady,
  cartLineKey,
  cartProductIds,
  cartCollectionIds,
  isCraftingLine,
} from "../lib/cart";
import { useCraftingDays } from "../lib/crafting";
import { useCustomerSession } from "../lib/customer";
import { identifyPosthogByPhone } from "../lib/posthog";
import { usePosthogIdentifyPhone } from "../lib/use-posthog-identify";
import type { CollectionDetail, Order, Paginated, ProductCard, ShippingMethod } from "../lib/types";

type FormValues = Omit<CreateOrderInput, "items" | "shippingMethodId"> & { shippingMethodId: string };

const STEPS = ["آدرس", "روش ارسال", "بازبینی"];

function CheckoutEmptyHold() {
  return (
    <div className="empty-state stable-hold checkout-empty-hold">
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

function CheckoutPending() {
  return (
    <div className="checkout-pending" inert>
      <div className="checkout-layout">
        <section className="form-panel panel">
          <h1>ثبت سفارش</h1>
          <ol className="steps">
            {STEPS.map((label, index) => (
              <li key={label} className={`step${index === 0 ? " active" : ""}`}>
                <button type="button" disabled>
                  <span className="step-mark">{formatNumberFa(index + 1)}</span>
                  <span className="step-label">{label}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="form-grid">
            <label className="form-row">
              نام و نام خانوادگی
              <input readOnly value="" />
            </label>
            <label className="form-row">
              موبایل
              <input readOnly dir="ltr" value="" />
              <small className="field-hint field-hint--reserve">
                بدون ورود هم می‌توانید سفارش بدهید و بعداً با همین شماره در «سفارش من» ببینید.
              </small>
            </label>
            <div className="form-row">
              <span>استان</span>
              <span className="select-trigger">
                <span>استان را انتخاب کنید</span>
              </span>
            </div>
            <div className="form-row">
              <span>شهر</span>
              <span className="select-trigger">
                <span>شهر را انتخاب کنید</span>
              </span>
            </div>
            <label className="form-row form-row--wide">
              نشانی
              <textarea rows={3} readOnly value="" />
            </label>
            <label className="form-row">
              کد پستی (اختیاری)
              <input readOnly dir="ltr" value="" />
            </label>
            <label className="form-row form-row--wide">
              یادداشت (اختیاری)
              <textarea rows={2} readOnly value="" />
            </label>
            <div className="form-actions">
              <span className="wax-seal">ادامه به روش ارسال</span>
            </div>
          </div>
        </section>
        <aside className="summary panel">
          <h2>خلاصهٔ سفارش</h2>
          <ul className="summary-items">
            <li>
              <span className="summary-item-thumb" />
              <span className="summary-item-name">
                <span className="skeleton-line" style={{ width: "80%", height: 16 }} />
              </span>
              <Price toman={0} size="sm" />
            </li>
          </ul>
          <dl className="summary-rows">
            <div>
              <dt>جمع کالاها</dt>
              <dd>
                <Price toman={0} />
              </dd>
            </div>
            <div>
              <dt>ارسال</dt>
              <dd>
                <span className="summary-muted">—</span>
              </dd>
            </div>
          </dl>
          <p className="summary-total">
            <span>مبلغ کل</span>
            <Price toman={0} size="lg" />
          </p>
        </aside>
      </div>
    </div>
  );
}
const ADDRESS_FIELDS = ["fullName", "phone", "province", "city", "addressLine"] as const;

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

function phoneInput(field: UseFormRegisterReturn) {
  return {
    ...field,
    onChange: (event: ChangeEvent<HTMLInputElement>) => {
      event.target.value = sanitizePhoneInput(event.target.value);
      return field.onChange(event);
    },
  };
}

export function CheckoutPage() {
  const queryClient = useQueryClient();
  const ready = useCartReady();
  const session = useCustomerSession();
  const items = useCart((s) => s.items);
  // One crafted line makes this a crafting order: everything ships together once crafting is done.
  const crafting = items.some(isCraftingLine);
  const craftingDays = useCraftingDays();
  const [craftingAck, setCraftingAck] = useState(false);
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("zibal");
  const [story, setStory] = useState<MediaItem | null>(null);
  const filledFromProfile = useRef(false);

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
  const checkoutPhone = form.watch("phone");
  const checkoutName = form.watch("fullName");
  const cities = useMemo(() => citiesOf(province), [province]);
  const selectedShipping = form.watch("shippingMethodId");
  usePosthogIdentifyPhone(checkoutPhone, {
    id: session.profile?.id,
    name: checkoutName || session.profile?.fullName,
  });

  const shipping = useQuery({
    queryKey: ["shipping"],
    queryFn: () => api<ShippingMethod[]>("/shipping-methods"),
  });
  const productIds = cartProductIds(items);
  const collectionIds = cartCollectionIds(items);

  const products = useQuery({
    queryKey: ["products", "cart", productIds.join(",")],
    queryFn: () =>
      api<Paginated<ProductCard>>(`/products?ids=${encodeURIComponent(productIds.join(","))}&pageSize=48`),
    enabled: productIds.length > 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });
  const collections = useQuery({
    queryKey: ["collections", "cart"],
    queryFn: () => api<CollectionDetail[]>("/collections"),
    enabled: collectionIds.length > 0,
    staleTime: 0,
    refetchOnWindowFocus: true,
  });

  // Pre-select a method so the second step is never a dead end.
  useEffect(() => {
    if (!selectedShipping && shipping.data?.length) {
      form.setValue("shippingMethodId", shipping.data[0].id);
    }
  }, [shipping.data, selectedShipping, form]);

  useEffect(() => {
    const profile = session.profile;
    if (!profile || filledFromProfile.current) return;
    form.setValue("phone", profile.phone);
    if (profile.fullName) form.setValue("fullName", profile.fullName);
    if (profile.province) {
      form.setValue("province", profile.province);
      const nextCities = citiesOf(profile.province);
      form.setValue("city", nextCities.includes(profile.city) ? profile.city : (nextCities[0] ?? ""));
    }
    if (profile.addressLine) form.setValue("addressLine", profile.addressLine);
    if (profile.postalCode) form.setValue("postalCode", profile.postalCode);
    filledFromProfile.current = true;
  }, [session.profile, form]);

  const byId = new Map((products.data?.items ?? []).map((p) => [p.id, p]));
  const byCollection = new Map((collections.data ?? []).map((c) => [c.id, c]));
  const lines = items
    .map((line) => {
      const key = cartLineKey(line);
      if (line.kind === "COLLECTION") {
        const collection = byCollection.get(line.collectionId);
        return collection
          ? {
              key,
              name: collection.name,
              quantity: 1,
              price: collection.bundlePriceToman,
              cover: coverMedia(collection),
              crafted: false,
            }
          : null;
      }
      const product = byId.get(line.productId);
      if (!product) return null;
      const crafted = isCraftingLine(line);
      if (line.kind === "STANDARD") {
        return {
          key,
          name: product.name,
          quantity: line.quantity,
          price: product.priceToman,
          cover: coverMedia(product),
          crafted,
        };
      }
      return { key, name: product.name, quantity: 1, price: product.priceToman, cover: coverMedia(product), crafted };
    })
    .filter((row): row is NonNullable<typeof row> => Boolean(row));
  const subtotal = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const method = shipping.data?.find((s) => s.id === selectedShipping);
  const total = subtotal + (method?.priceToman ?? 0);
  const deliveryDays = method ? craftingDays + method.estimatedDays : null;

  const torobPay = useQuery({
    queryKey: ["torobpay-eligible", total],
    queryFn: () =>
      api<{ enabled: boolean; eligible: boolean; messageTitle: string; description: string }>(
        `/payments/torobpay/eligible?amountRial=${total * 10}`,
      ),
    enabled: total > 0 && step === 2,
    staleTime: 60_000,
  });
  const torobPayOffer =
    torobPay.data?.enabled && torobPay.data.eligible
      ? {
          title: torobPay.data.messageTitle || PAYMENT_METHOD_LABELS.torobpay,
          description: torobPay.data.description,
        }
      : null;

  useEffect(() => {
    if (paymentMethod === "torobpay" && torobPay.data && !torobPay.data.eligible) {
      setPaymentMethod("zibal");
    }
  }, [paymentMethod, torobPay.data]);

  async function goToStep(next: number) {
    setError("");
    if (next > 0 && !(await form.trigger(ADDRESS_FIELDS))) return;
    if (next > 1 && !(await form.trigger("shippingMethodId"))) return;
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(values: FormValues) {
    setError("");
    if (crafting && !craftingAck) {
      setError("لطفاً زمان ساخت سفارش را تأیید کنید");
      return;
    }
    const payload = {
      ...values,
      postalCode: values.postalCode?.trim() || "",
      notes: values.notes || undefined,
      items,
      paymentMethod,
    };
    const parsed = createOrderSchema.safeParse(payload);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "فرم را کامل کنید");
      return;
    }
    identifyPosthogByPhone(parsed.data.phone, {
      id: session.profile?.id,
      name: parsed.data.fullName,
    });
    setSubmitting(true);
    try {
      const created = await api<Order>("/orders", { method: "POST", body: JSON.stringify(parsed.data) });
      if (!created.paymentUrl) {
        setError(SHOPPER_PAYMENT_RETRY);
        setSubmitting(false);
        return;
      }
      queryClient.setQueryData(["order", created.code], created);
      window.location.assign(created.paymentUrl);
    } catch {
      setError(SHOPPER_PAYMENT_RETRY);
      setSubmitting(false);
    }
  }

  if (!ready) {
    return (
      <div aria-busy="true">
        <CheckoutEmptyHold />
        <CheckoutPending />
      </div>
    );
  }

  if (items.length === 0) {
    return <CheckoutEmptyHold />;
  }

  return (
    <div className="checkout-layout">
      <section className="form-panel panel">
        <h1>ثبت سفارش</h1>
        {crafting ? (
          <div className="crafting-note" role="note">
            <strong className="crafting-note-title">این سفارش ساختنی دارد</strong>
            <p>
              کالاهای «سفارش ساخت» پس از پرداخت برایتان ساخته می‌شوند. ساخت حدود{" "}
              <strong className="crafting-days">{formatNumberFa(craftingDays)}</strong> روز طول می‌کشد و پس از آن همهٔ
              کالاهای این سفارش با هم
              ارسال می‌شوند.
            </p>
          </div>
        ) : null}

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

        <form
          onSubmit={form.handleSubmit(submit, (formErrors) => {
            const first = Object.values(formErrors)[0];
            const message = first && "message" in first ? first.message : undefined;
            setError(typeof message === "string" && message ? message : "فرم را کامل کنید");
          })}
          noValidate
        >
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
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="09121234567"
                  readOnly={Boolean(session.profile)}
                  aria-invalid={Boolean(errors.phone)}
                  {...phoneInput(
                    form.register("phone", {
                      required: "شماره موبایل را وارد کنید",
                      validate: (value) => Boolean(normalizeIranianMobile(value)) || IRANIAN_PHONE_MESSAGE,
                    }),
                  )}
                />
                {session.profile ? (
                  <small className="field-hint field-hint--reserve">
                    با این شماره وارد شده‌اید؛ نشانی برای سفارش‌های بعد ذخیره می‌شود.
                  </small>
                ) : (
                  <small className="field-hint field-hint--reserve">
                    بدون ورود هم می‌توانید سفارش بدهید و بعداً با همین شماره در «سفارش من» ببینید.
                  </small>
                )}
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
                کد پستی (اختیاری)
                <input
                  dir="ltr"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  placeholder="1234567890"
                  aria-invalid={Boolean(errors.postalCode)}
                  {...numeric(
                    form.register("postalCode", {
                      required: false,
                      validate: (value) =>
                        !value || /^\d{10}$/.test(value) || "کد پستی باید ۱۰ رقم باشد",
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
                        <small>
                          {crafting
                            ? `ارسال تا ${formatNumberFa(option.estimatedDays)} روز کاری پس از پایان ساخت`
                            : `تحویل تا ${formatNumberFa(option.estimatedDays)} روز کاری`}
                        </small>
                      </span>
                      <Price toman={option.priceToman} size="sm" zeroAsFree />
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
                    <li key={line.key}>
                      <span>
                        {line.crafted ? <span className="crafting-badge">سفارش ساخت</span> : null}
                        {line.name}
                        <small> × {formatNumberFa(line.quantity)}</small>
                      </span>
                      <Price toman={line.price * line.quantity} size="sm" />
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
                </p>
                <label className="form-row">
                  کد پستی (اختیاری)
                  <input
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder="1234567890"
                    aria-invalid={Boolean(errors.postalCode)}
                    {...numeric(
                      form.register("postalCode", {
                        required: false,
                        validate: (value) =>
                          !value || /^\d{10}$/.test(value) || "کد پستی باید ۱۰ رقم باشد",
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
                  <dd>{method ? <Price toman={method.priceToman} zeroAsFree /> : "انتخاب نشده"}</dd>
                </div>
              </dl>
              <p className="summary-total">
                <span>مبلغ کل</span>
                <Price toman={total} size="lg" />
              </p>
              {crafting ? (
                <section className="review-block">
                  <h2>زمان تحویل</h2>
                  <dl className="summary-rows">
                    <div>
                      <dt>ساخت</dt>
                      <dd>حدود {formatNumberFa(craftingDays)} روز</dd>
                    </div>
                    <div>
                      <dt>ارسال پس از ساخت</dt>
                      <dd>{method ? `تا ${formatNumberFa(method.estimatedDays)} روز کاری` : "—"}</dd>
                    </div>
                    {deliveryDays ? (
                      <div>
                        <dt>تحویل تقریبی</dt>
                        <dd>حدود {formatNumberFa(deliveryDays)} روز پس از پرداخت</dd>
                      </div>
                    ) : null}
                  </dl>
                  <label className="crafting-ack">
                    <input
                      type="checkbox"
                      checked={craftingAck}
                      onChange={(event) => setCraftingAck(event.target.checked)}
                    />
                    <span>
                      می‌دانم این سفارش ساختنی دارد و همهٔ کالاها با هم، حدود{" "}
                      {formatNumberFa(deliveryDays ?? craftingDays)} روز پس از پرداخت به دستم می‌رسد.
                    </span>
                  </label>
                </section>
              ) : null}
              <fieldset className="pay-methods">
                <legend>روش پرداخت</legend>
                <label className="pay-method">
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === "zibal"}
                    onChange={() => setPaymentMethod("zibal")}
                  />
                  <span>{PAYMENT_METHOD_LABELS.zibal}</span>
                </label>
                {torobPayOffer ? (
                  <label className="pay-method">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === "torobpay"}
                      onChange={() => setPaymentMethod("torobpay")}
                    />
                    <span>
                      {torobPayOffer.title}
                      {torobPayOffer.description ? (
                        <small className="pay-method-desc">{torobPayOffer.description}</small>
                      ) : null}
                    </span>
                  </label>
                ) : null}
              </fieldset>
              <p className="pay-note">پس از ثبت، برای پرداخت به درگاه انتخاب‌شده منتقل می‌شوید.</p>
              {error ? (
                <p className="field-error" role="alert">
                  {error}
                </p>
              ) : null}
              <div className="form-actions">
                <button type="button" className="wax-seal wax-seal--ghost" onClick={() => goToStep(1)}>
                  بازگشت
                </button>
                <button type="submit" className="wax-seal" disabled={submitting || (crafting && !craftingAck)}>
                  {submitting ? "در حال انتقال به درگاه…" : "ثبت و پرداخت"}
                </button>
              </div>
            </>
          ) : null}
        </form>
      </section>

      <aside className="summary panel" aria-label="خلاصهٔ سفارش">
        <h2>خلاصهٔ سفارش</h2>
        <ul className="summary-items">
          {lines.length === 0 && (products.isLoading || products.isFetching) && items.length > 0
            ? items.map((item) => (
                <li key={cartLineKey(item)}>
                  <span className="summary-item-thumb" />
                  <span className="summary-item-name">
                    <span className="skeleton-line" style={{ width: "70%", height: 16, margin: 0 }} />
                  </span>
                  <Price toman={0} size="sm" />
                </li>
              ))
            : null}
          {lines.map((line) => (
            <li key={line.key}>
              {line.cover?.kind === "VIDEO" ? (
                <button
                  type="button"
                  className="summary-item-thumb"
                  onClick={() => setStory(line.cover)}
                  aria-label={`پخش ویدیو ${line.name}`}
                >
                  <VideoPoster item={line.cover} />
                </button>
              ) : (
                <span className="summary-item-thumb">
                  {line.cover ? <ShopImage src={line.cover.url} alt="" sizes="44px" /> : null}
                </span>
              )}
              <span className="summary-item-name">
                {line.crafted ? <span className="crafting-badge">سفارش ساخت</span> : null}
                {line.name}
                <small>× {formatNumberFa(line.quantity)}</small>
              </span>
              <Price toman={line.price * line.quantity} size="sm" />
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
            <dd>{method ? <Price toman={method.priceToman} zeroAsFree /> : <span className="summary-muted">—</span>}</dd>
          </div>
        </dl>
        <p className="summary-total">
          <span>مبلغ کل</span>
          <Price toman={total} size="lg" />
        </p>
      </aside>
      {story ? <StoryPlayer item={story} alt={story.alt} onClose={() => setStory(null)} /> : null}
    </div>
  );
}
