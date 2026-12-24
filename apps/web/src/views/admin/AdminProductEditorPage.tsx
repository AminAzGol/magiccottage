"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  PRODUCT_INVENTORY_LABELS,
  PRODUCT_KINDS,
  CRAFT_STYLES,
  CRAFT_STYLE_LABELS,
  applyDiscount,
  formatNumberFa,
  formatToman,
  normalizeSlug,
  type CraftStyle,
  type ProductKind,
} from "@magic-cottage/shared";
import { api, ApiError } from "../../lib/api";
import { AdminSearchPick } from "../../components/admin/AdminSearchPick";
import { ListingMediaField } from "../../components/admin/ListingMediaField";
import { MoneyField } from "../../components/admin/MoneyField";
import { RequiredMark } from "../../components/admin/RequiredMark";
import { CheckIcon, PlusIcon } from "../../components/Icons";
import { type MediaItem } from "../../lib/media";
import type { Category, Tag, ThemeCard } from "../../lib/types";

type AdminSku = {
  id: string;
  stock: number;
  isDefault: boolean;
  optionValues: { id: string; label: string }[];
  media?: MediaItem | null;
  imageUrl?: string | null;
};
type AdminPiece = { id: string; name: string; imageUrl: string | null; isAvailable: boolean; media?: MediaItem | null };
type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  origin: string;
  property: string;
  weightGram: number;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  priceToman: number;
  discountPercent: number | null;
  kind: ProductKind;
  uniqueAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  shelves: { id: string; name: string }[];
  collections: { id: string; name: string }[];
  primaryShelf?: { id: string } | null;
  primaryShelfId?: string | null;
  subcategory?: { id: string } | null;
  subcategoryId?: string | null;
  themes?: { id: string }[];
  craftStyle?: CraftStyle | null;
  images: MediaItem[];
  media?: MediaItem[];
  tags: { id: string; name: string }[];
  options: { id: string; name: string; values: { id: string; label: string }[] }[];
  skus: AdminSku[];
  pieces: AdminPiece[];
};

type CollectionRow = { id: string; slug: string; name: string; shelfId: string };

type FormState = {
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  origin: string;
  property: string;
  weightGram: number;
  lengthCm: number | "";
  widthCm: number | "";
  heightCm: number | "";
  priceToman: number;
  discountPercent: number | "";
  kind: ProductKind;
  uniqueAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  shelfIds: string[];
  primaryShelfId: string;
  subcategoryId: string;
  themeIds: string[];
  craftStyle: "" | CraftStyle;
  collectionIds: string[];
  tagNames: string[];
  stock: number;
  optionsText: { name: string; values: string }[];
  skuStocks: { values: string[]; stock: number; isDefault: boolean; media: MediaItem[] }[];
  pieces: { name: string; media: MediaItem[]; isAvailable: boolean }[];
  media: MediaItem[];
};

const empty: FormState = {
  slug: "",
  name: "",
  subtitle: "",
  description: "",
  origin: "",
  property: "",
  weightGram: 100,
  lengthCm: "",
  widthCm: "",
  heightCm: "",
  priceToman: 100000,
  discountPercent: "",
  kind: "STANDARD",
  uniqueAvailable: true,
  isFeatured: false,
  isActive: true,
  shelfIds: [],
  primaryShelfId: "",
  subcategoryId: "",
  themeIds: [],
  craftStyle: "",
  collectionIds: [],
  tagNames: [],
  stock: 0,
  optionsText: [],
  skuStocks: [],
  pieces: [],
  media: [],
};

function asMediaList(media?: MediaItem | null, imageUrl?: string | null): MediaItem[] {
  if (media) return [media];
  if (imageUrl) return [{ id: imageUrl, url: imageUrl, alt: "", kind: "IMAGE" }];
  return [];
}

function pickedMediaId(items: MediaItem[]) {
  const id = items[0]?.id;
  return id && /^[0-9a-f-]{36}$/i.test(id) ? id : null;
}

function cartesian(options: { name: string; values: string[] }[]) {
  return options.reduce<string[][]>((rows, option) => {
    if (!option.values.length) return rows;
    if (!rows.length) return option.values.map((value) => [value]);
    return rows.flatMap((row) => option.values.map((value) => [...row, value]));
  }, []);
}

function uniqueCopySlug(base: string, taken: string[]) {
  const used = new Set(taken);
  let n = 1;
  while (true) {
    const suffix = n === 1 ? "-copy" : `-copy-${n}`;
    const slug = `${base.slice(0, 80 - suffix.length)}${suffix}`;
    if (!used.has(slug)) return slug;
    n += 1;
  }
}

function optionalCm(value: number | "") {
  if (value === "" || Number(value) <= 0) return null;
  return Number(value);
}

function formFromProduct(product: AdminProduct, slug = product.slug): FormState {
  return {
    slug,
    name: product.name,
    subtitle: product.subtitle,
    description: product.description,
    origin: product.origin,
    property: product.property,
    weightGram: product.weightGram,
    lengthCm: product.lengthCm ?? "",
    widthCm: product.widthCm ?? "",
    heightCm: product.heightCm ?? "",
    priceToman: product.priceToman,
    discountPercent: product.discountPercent ?? "",
    kind: product.kind,
    uniqueAvailable: product.uniqueAvailable,
    isFeatured: product.isFeatured,
    isActive: product.isActive,
    shelfIds: product.shelves.map((shelf) => shelf.id),
    primaryShelfId: product.primaryShelf?.id ?? product.primaryShelfId ?? "",
    subcategoryId: product.subcategory?.id ?? product.subcategoryId ?? "",
    themeIds: product.themes?.map((theme) => theme.id) ?? [],
    craftStyle: product.craftStyle ?? "",
    collectionIds: product.collections.map((collection) => collection.id),
    tagNames: product.tags.map((tag) => tag.name),
    stock: product.skus[0]?.stock ?? 0,
    optionsText: product.options.map((option) => ({
      name: option.name,
      values: option.values.map((value) => value.label).join("، "),
    })),
    skuStocks: product.skus.map((sku, index) => ({
      values: sku.optionValues.map((value) => value.label),
      stock: sku.stock,
      isDefault: sku.isDefault || index === 0,
      media: asMediaList(sku.media, sku.imageUrl),
    })),
    pieces: product.pieces.map((piece) => ({
      name: piece.name,
      media: asMediaList(piece.media, piece.imageUrl),
      isAvailable: piece.isAvailable,
    })),
    media: product.media ?? product.images ?? [],
  };
}

export function AdminProductEditorPage({
  productId,
  copyFromId,
}: {
  productId: string | null;
  copyFromId: string | null;
}) {
  const client = useQueryClient();
  const router = useRouter();
  const [form, setForm] = useState<FormState>(empty);
  const loadId = productId ?? copyFromId;
  const product = useQuery({
    queryKey: ["admin", "products", loadId],
    queryFn: () => api<AdminProduct>(`/admin/products/${loadId}`),
    enabled: Boolean(loadId),
  });
  const slugs = useQuery({
    queryKey: ["admin", "products"],
    queryFn: () => api<{ slug: string }[]>("/admin/products"),
    enabled: Boolean(copyFromId),
  });
  const shelves = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });
  const collections = useQuery({
    queryKey: ["admin", "collections"],
    queryFn: () => api<CollectionRow[]>("/admin/collections"),
  });
  const origins = useQuery({
    queryKey: ["admin", "origins"],
    queryFn: () => api<{ id: string; name: string }[]>("/admin/origins"),
  });
  const tags = useQuery({ queryKey: ["admin", "tags"], queryFn: () => api<Tag[]>("/admin/tags") });
  const themes = useQuery({ queryKey: ["admin", "themes"], queryFn: () => api<ThemeCard[]>("/admin/themes") });

  useEffect(() => {
    if (!product.data) return;
    if (copyFromId && !productId) {
      setForm(
        formFromProduct(
          product.data,
          uniqueCopySlug(
            product.data.slug,
            (slugs.data ?? []).map((item) => item.slug),
          ),
        ),
      );
      return;
    }
    setForm(formFromProduct(product.data));
  }, [copyFromId, product.data, productId, slugs.data]);

  const parsedOptions = form.optionsText
    .map((option) => ({
      name: option.name.trim(),
      values: option.values.split(/[،,]/).map((value) => value.trim()).filter(Boolean),
    }))
    .filter((option) => option.name && option.values.length);

  const generatedSkus = useMemo(() => cartesian(parsedOptions), [form.optionsText]);
  const salePrice = applyDiscount(Number(form.priceToman) || 0, form.discountPercent === "" ? null : Number(form.discountPercent));

  function addPiece() {
    setForm({ ...form, pieces: [...form.pieces, { name: "", media: [], isAvailable: true }] });
  }

  function patchPiece(index: number, patch: Partial<(typeof form.pieces)[number]>) {
    const pieces = [...form.pieces];
    pieces[index] = { ...pieces[index], ...patch };
    setForm({ ...form, pieces });
  }

  function movePiece(index: number, delta: number) {
    const next = index + delta;
    if (next < 0 || next >= form.pieces.length) return;
    const pieces = [...form.pieces];
    const [item] = pieces.splice(index, 1);
    pieces.splice(next, 0, item);
    setForm({ ...form, pieces });
  }

  const save = useMutation({
    mutationFn: () => {
      const payload = {
        slug: form.slug,
        name: form.name,
        subtitle: form.subtitle,
        description: form.description,
        origin: form.origin,
        property: form.property,
        weightGram: Number(form.weightGram),
        lengthCm: optionalCm(form.lengthCm),
        widthCm: optionalCm(form.widthCm),
        heightCm: optionalCm(form.heightCm),
        priceToman: Number(form.priceToman),
        discountPercent: form.discountPercent === "" ? null : Number(form.discountPercent),
        kind: form.kind,
        uniqueAvailable: form.uniqueAvailable,
        isFeatured: form.isFeatured,
        isActive: form.isActive,
        shelfIds: form.shelfIds,
        primaryShelfId: form.primaryShelfId || null,
        subcategoryId: form.subcategoryId || null,
        themeIds: form.themeIds,
        craftStyle: form.craftStyle || null,
        collectionIds: form.collectionIds,
        tagNames: form.tagNames,
        stock: form.kind === "STANDARD" && !parsedOptions.length ? Number(form.stock) : undefined,
        options: form.kind === "STANDARD" && parsedOptions.length ? parsedOptions : undefined,
        skus:
          form.kind === "STANDARD" && parsedOptions.length
            ? generatedSkus.map((values, index) => {
                const found = form.skuStocks.find((sku) => sku.values.join() === values.join());
                return {
                  values,
                  stock: found?.stock ?? 0,
                  isDefault: found?.isDefault ?? index === 0,
                  mediaId: pickedMediaId(found?.media ?? []),
                };
              })
            : undefined,
        pieces:
          form.kind === "VARIANT"
            ? form.pieces.map((piece) => ({
                name: piece.name,
                isAvailable: piece.isAvailable,
                mediaId: pickedMediaId(piece.media),
                imageUrl: piece.media[0]?.url,
              }))
            : undefined,
        mediaIds: form.media.map((item) => item.id),
      };
      return api<AdminProduct>(productId ? `/admin/products/${productId}` : "/admin/products", {
        method: productId ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "products"] });
      client.invalidateQueries({ queryKey: ["admin", "origins"] });
      client.invalidateQueries({ queryKey: ["admin", "tags"] });
      router.replace("/admin/products");
    },
  });

  const errorLines =
    save.error instanceof ApiError
      ? save.error.details
      : save.isError
        ? ["ذخیره نشد. فیلدها را بررسی کنید."]
        : [];

  if (loadId && product.isLoading) {
    return (
      <section className="admin-page">
        <p className="admin-empty panel">در حال خواندن کالا…</p>
      </section>
    );
  }

  if (loadId && product.isError) {
    return (
      <section className="admin-page">
        <p className="notice">کالا پیدا نشد.</p>
        <Link href="/admin/products">بازگشت</Link>
      </section>
    );
  }

  return (
    <section className="admin-page">
      <header className="admin-list-bar panel admin-editor-bar">
        <div className="admin-list-bar-top">
          <h1>{productId ? "ویرایش کالا" : "کالای تازه"}</h1>
          <div className="admin-inline-actions">
            <Link href="/admin/products" className="admin-ghost">
              بازگشت
            </Link>
            <button type="submit" form="product-form" className="wax-seal wax-seal--sm" disabled={save.isPending}>
              {save.isPending ? "در حال ذخیره" : productId ? "ذخیره" : "افزودن"}
            </button>
          </div>
        </div>
        {errorLines.length ? (
          <div className="notice">
            {errorLines.length === 1 ? (
              errorLines[0]
            ) : (
              <ul>
                {errorLines.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            )}
          </div>
        ) : null}
      </header>

      <form
        id="product-form"
        className="admin-product-form"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <ListingMediaField
          label=""
          splitCover
          value={form.media}
          onChange={(media) => setForm({ ...form, media })}
          renderSplit={({ cover, gallery }) => (
            <>
              <div className="admin-product-col admin-product-col--wide">
                {gallery}
                <div className="panel admin-product-card admin-product-card--wide admin-product-seq-3">
                  <h2 className="admin-section-title">اطلاعات اصلی</h2>
          <label className="admin-field">
            <span>
              نام کالا <RequiredMark />
            </span>
            <input value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} required />
          </label>
          <label className="admin-field">
            نوع اصلی محصول
            <select
              value={form.primaryShelfId}
              onChange={(event) => setForm({ ...form, primaryShelfId: event.target.value, subcategoryId: "" })}
              required={form.isActive}
            >
              <option value="">انتخاب نوع محصول</option>
              {(shelves.data ?? [])
                .filter((shelf) => (shelf.kind ?? "PRODUCT_TYPE") === "PRODUCT_TYPE")
                .map((shelf) => (
                  <option key={shelf.id} value={shelf.id}>
                    {shelf.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="admin-field">
            زیردسته
            <select
              value={form.subcategoryId}
              onChange={(event) => setForm({ ...form, subcategoryId: event.target.value })}
              disabled={!form.primaryShelfId}
            >
              <option value="">بدون زیردسته</option>
              {(shelves.data ?? [])
                .filter((shelf) => shelf.kind === "SUBCATEGORY" && shelf.parentId === form.primaryShelfId)
                .map((shelf) => (
                  <option key={shelf.id} value={shelf.id}>
                    {shelf.name}
                  </option>
                ))}
            </select>
          </label>
          <div className="admin-field">
            تم‌ها
            <AdminSearchPick
              multiple
              options={(themes.data ?? []).map((theme) => ({ value: theme.id, label: theme.name, keywords: theme.slug }))}
              values={form.themeIds}
              onChange={(themeIds) => setForm({ ...form, themeIds })}
              placeholder="انتخاب تم"
            />
          </div>
          <label className="admin-field">
            سبک ساخت
            <select
              value={form.craftStyle}
              onChange={(event) => setForm({ ...form, craftStyle: event.target.value as FormState["craftStyle"] })}
            >
              <option value="">نامشخص</option>
              {CRAFT_STYLES.map((style) => (
                <option key={style} value={style}>
                  {CRAFT_STYLE_LABELS[style]}
                </option>
              ))}
            </select>
          </label>
          <div className="admin-field">
            قفسهٔ سازگار (قدیمی)
            <AdminSearchPick
              multiple
              options={(shelves.data ?? []).map((shelf) => ({
                value: shelf.id,
                label: shelf.name,
                keywords: shelf.slug,
              }))}
              values={form.shelfIds}
              onChange={(shelfIds) => setForm({ ...form, shelfIds })}
              placeholder="انتخاب قفسه"
            />
          </div>
          <div className="admin-field">
            ست هماهنگ / مجموعه
            <AdminSearchPick
              multiple
              options={(collections.data ?? []).map((collection) => ({
                value: collection.id,
                label: collection.name,
                keywords: collection.slug,
              }))}
              values={form.collectionIds}
              onChange={(collectionIds) => setForm({ ...form, collectionIds })}
              placeholder="انتخاب مجموعه"
            />
          </div>
          <label className="admin-field">
            <span>
              slug <RequiredMark />
            </span>
            <input
              dir="auto"
              value={form.slug}
              onChange={(event) => setForm({ ...form, slug: event.target.value })}
              onBlur={(event) => {
                const next = normalizeSlug(event.target.value);
                if (next) setForm({ ...form, slug: next });
              }}
              required
            />
          </label>
          <label className="admin-field form-row--wide">
            <span>
              شرح <RequiredMark />
            </span>
            <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} required />
          </label>
          <fieldset className="admin-field form-row--wide">
            <legend>وضعیت</legend>
            <div className="admin-kind-tabs admin-kind-tabs--2">
              <label className={form.isActive ? "is-on" : ""}>
                <input
                  className="sr-only"
                  type="radio"
                  name="product-status"
                  checked={form.isActive}
                  onChange={() => setForm({ ...form, isActive: true })}
                />
                فعال
              </label>
              <label className={!form.isActive ? "is-on" : ""}>
                <input
                  className="sr-only"
                  type="radio"
                  name="product-status"
                  checked={!form.isActive}
                  onChange={() => setForm({ ...form, isActive: false })}
                />
                غیرفعال
              </label>
            </div>
          </fieldset>
          <label className="admin-field form-row--wide">
            زیرعنوان
            <input value={form.subtitle} onChange={(event) => setForm({ ...form, subtitle: event.target.value })} />
          </label>
          <fieldset className="admin-field form-row--wide">
            <legend>نمایش در صفحه خانه</legend>
            <label className={`admin-feature-toggle${form.isFeatured ? " is-on" : ""}`}>
              <input
                type="checkbox"
                checked={form.isFeatured}
                onChange={(event) => setForm({ ...form, isFeatured: event.target.checked })}
              />
              <span className="admin-feature-toggle-mark" aria-hidden="true">
                {form.isFeatured ? <CheckIcon /> : null}
              </span>
              <span className="admin-feature-toggle-copy">
                <strong>{form.isFeatured ? "انتخاب‌شده" : "انتخاب نشده"}</strong>
                <span>{form.isFeatured ? "این کالا در صفحه خانه دیده می‌شود." : "برای نمایش در خانه این دکمه را بزنید."}</span>
              </span>
            </label>
          </fieldset>
        </div>

        <div className="panel admin-product-card admin-product-card--wide admin-product-seq-7">
          <h2 className="admin-section-title">موجودی</h2>
          <fieldset className="admin-field form-row--wide">
            <legend className="sr-only">نوع موجودی</legend>
            <div className="admin-kind-tabs">
              {PRODUCT_KINDS.map((kind) => (
                <label key={kind} className={form.kind === kind ? "is-on" : ""}>
                  <input
                    className="sr-only"
                    type="radio"
                    name="product-kind"
                    checked={form.kind === kind}
                    onChange={() => setForm({ ...form, kind })}
                  />
                  {PRODUCT_INVENTORY_LABELS[kind]}
                </label>
              ))}
            </div>
          </fieldset>

          {form.kind === "UNIQUE" ? (
            <label className="admin-check form-row--wide">
              <input
                type="checkbox"
                checked={form.uniqueAvailable}
                onChange={(event) => setForm({ ...form, uniqueAvailable: event.target.checked })}
              />
              این تک‌موجودی هنوز فروخته نشده
            </label>
          ) : null}

          {form.kind === "STANDARD" ? (
            <div className="admin-kind-block form-row--wide">
              {parsedOptions.length === 0 ? (
                <label className="admin-field">
                  موجودی
                  <input type="number" min={0} value={form.stock} onChange={(event) => setForm({ ...form, stock: Number(event.target.value) })} />
                </label>
              ) : null}
              <p className="field-hint">گزینه‌ها مثل رنگ و سایز. مقادیر را با ویرگول جدا کنید.</p>
              {form.optionsText.map((option, index) => (
                <div key={index} className="admin-option-card">
                  <label className="admin-field">
                    نام گزینه
                    <input
                      placeholder="رنگ، سایز، …"
                      value={option.name}
                      onChange={(event) => {
                        const optionsText = [...form.optionsText];
                        optionsText[index] = { ...option, name: event.target.value };
                        setForm({ ...form, optionsText });
                      }}
                    />
                  </label>
                  <label className="admin-field">
                    مقادیر
                    <textarea
                      rows={2}
                      placeholder="قرمز، آبی، سبز"
                      value={option.values}
                      onChange={(event) => {
                        const optionsText = [...form.optionsText];
                        optionsText[index] = { ...option, values: event.target.value };
                        setForm({ ...form, optionsText });
                      }}
                    />
                  </label>
                  <button type="button" onClick={() => setForm({ ...form, optionsText: form.optionsText.filter((_, i) => i !== index) })}>
                    حذف گزینه
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="admin-ghost"
                onClick={() => setForm({ ...form, optionsText: [...form.optionsText, { name: "", values: "" }] })}
              >
                افزودن گزینه
              </button>
              {generatedSkus.map((values, index) => {
                const current = form.skuStocks.find((sku) => sku.values.join() === values.join()) ?? {
                  values,
                  stock: 0,
                  isDefault: index === 0,
                  media: [] as MediaItem[],
                };
                function patchSku(patch: Partial<typeof current>) {
                  const next = form.skuStocks.filter((sku) => sku.values.join() !== values.join());
                  next.push({ ...current, ...patch, values });
                  setForm({ ...form, skuStocks: next });
                }
                return (
                  <div key={values.join()} className="admin-sku-card">
                    <span className="admin-sku-combo">{values.join(" / ")}</span>
                    <label className="admin-field">
                      موجودی
                      <input type="number" value={current.stock} onChange={(event) => patchSku({ stock: Number(event.target.value) })} />
                    </label>
                    <label className="admin-check">
                      <input
                        type="radio"
                        name="default-sku"
                        checked={current.isDefault}
                        onChange={() => {
                          setForm({
                            ...form,
                            skuStocks: generatedSkus.map((combo, skuIndex) => {
                              const found = form.skuStocks.find((sku) => sku.values.join() === combo.join());
                              return {
                                values: combo,
                                stock: found?.stock ?? 0,
                                isDefault: skuIndex === index,
                                media: found?.media ?? [],
                              };
                            }),
                          });
                        }}
                      />
                      پیش‌فرض
                    </label>
                    <ListingMediaField
                      compact
                      max={1}
                      kind="IMAGE"
                      label="تصویر این گونه"
                      hint=""
                      value={current.media}
                      onChange={(media) => patchSku({ media })}
                    />
                  </div>
                );
              })}
            </div>
          ) : null}

          {form.kind === "VARIANT" ? (
            <div className="admin-kind-block form-row--wide">
              <div className="admin-piece-toolbar">
                <p className="field-hint">
                  هر گونه یک نسخه یکتا از کالاست
                  {form.pieces.length ? ` · ${formatNumberFa(form.pieces.length)} گونه` : ""}
                </p>
              </div>
              {form.pieces.length ? (
                <ol className="admin-piece-list">
                  {form.pieces.map((piece, index) => (
                    <li key={index} className={`admin-piece-row${piece.isAvailable ? "" : " is-sold"}`}>
                      <header className="admin-piece-head">
                        <strong>گونه {formatNumberFa(index + 1)}</strong>
                        <div className="admin-inline-actions">
                          <button type="button" disabled={index === 0} onClick={() => movePiece(index, -1)}>
                            بالا
                          </button>
                          <button
                            type="button"
                            disabled={index === form.pieces.length - 1}
                            onClick={() => movePiece(index, 1)}
                          >
                            پایین
                          </button>
                          <button
                            type="button"
                            className="is-danger"
                            onClick={() => setForm({ ...form, pieces: form.pieces.filter((_, i) => i !== index) })}
                          >
                            حذف
                          </button>
                        </div>
                      </header>
                      <div className="admin-piece-body">
                        <ListingMediaField
                          compact
                          max={1}
                          kind="IMAGE"
                          label="تصویر:"
                          hint=""
                          value={piece.media}
                          onChange={(media) => patchPiece(index, { media })}
                        />
                        <div className="admin-piece-meta">
                          <label className="admin-field">
                            <span>
                              نام گونه <RequiredMark />
                            </span>
                            <input
                              placeholder="گونه اول"
                              required
                              value={piece.name}
                              onChange={(event) => patchPiece(index, { name: event.target.value })}
                            />
                          </label>
                          <fieldset className="admin-field">
                            <legend className="sr-only">وضعیت گونه</legend>
                            <div className="admin-kind-tabs admin-kind-tabs--2">
                              <label className={piece.isAvailable ? "is-on" : ""}>
                                <input
                                  className="sr-only"
                                  type="radio"
                                  name={`piece-avail-${index}`}
                                  checked={piece.isAvailable}
                                  onChange={() => patchPiece(index, { isAvailable: true })}
                                />
                                موجود
                              </label>
                              <label className={!piece.isAvailable ? "is-on" : ""}>
                                <input
                                  className="sr-only"
                                  type="radio"
                                  name={`piece-avail-${index}`}
                                  checked={!piece.isAvailable}
                                  onChange={() => patchPiece(index, { isAvailable: false })}
                                />
                                فروخته شده
                              </label>
                            </div>
                          </fieldset>
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="admin-empty">هنوز گونه‌ای ندارید.</p>
              )}
              <button type="button" className="admin-piece-add" onClick={addPiece}>
                <PlusIcon />
                افزودن گونه
              </button>
            </div>
          ) : null}
        </div>

              </div>
              <div className="admin-product-col admin-product-col--narrow">
                {cover}

        <div className="panel admin-product-card admin-product-card--narrow admin-product-seq-4">
          <h2 className="admin-section-title">خاستگاه و خاصیت</h2>
          <div className="admin-field">
            <span>
              خاستگاه <RequiredMark />
            </span>
            <AdminSearchPick
              options={(origins.data ?? []).map((item) => ({ value: item.name, label: item.name }))}
              values={form.origin ? [form.origin] : []}
              onChange={(ids) => setForm({ ...form, origin: ids[0] ?? "" })}
              placeholder="جستجو یا افزودن خاستگاه"
              allowCreate
            />
          </div>
          <label className="admin-field">
            خاصیت
            <input value={form.property} onChange={(event) => setForm({ ...form, property: event.target.value })} />
          </label>
        </div>

        <div className="panel admin-product-card admin-product-card--narrow admin-product-seq-5">
          <h2 className="admin-section-title">برچسب‌ها</h2>
          <AdminSearchPick
            multiple
            allowCreate
            options={(tags.data ?? []).map((tag) => ({
              value: tag.name,
              label: tag.name,
              keywords: tag.slug,
            }))}
            values={form.tagNames}
            onChange={(tagNames) => setForm({ ...form, tagNames })}
            placeholder="جستجو یا افزودن برچسب"
          />
        </div>

        <div className="panel admin-product-card admin-product-card--narrow admin-product-seq-6">
          <h2 className="admin-section-title">وزن و اندازه</h2>
          <div className="admin-measure">
            <label className="admin-field">
              <span>
                وزن (گرم) <RequiredMark />
              </span>
              <input
                type="number"
                min={1}
                required
                value={form.weightGram}
                onChange={(event) => setForm({ ...form, weightGram: Number(event.target.value) })}
              />
            </label>
            <div className="admin-dims">
              <label className="admin-field">
                طول (سانتی‌متر)
                <input
                  type="number"
                  min={1}
                  value={form.lengthCm}
                  onChange={(event) => setForm({ ...form, lengthCm: event.target.value === "" ? "" : Number(event.target.value) })}
                />
              </label>
              <label className="admin-field">
                عرض (سانتی‌متر)
                <input
                  type="number"
                  min={1}
                  value={form.widthCm}
                  onChange={(event) => setForm({ ...form, widthCm: event.target.value === "" ? "" : Number(event.target.value) })}
                />
              </label>
              <label className="admin-field">
                ارتفاع (سانتی‌متر)
                <input
                  type="number"
                  min={1}
                  value={form.heightCm}
                  onChange={(event) => setForm({ ...form, heightCm: event.target.value === "" ? "" : Number(event.target.value) })}
                />
              </label>
            </div>
          </div>
        </div>

        <div className="panel admin-product-card admin-product-card--narrow admin-product-seq-8">
          <h2 className="admin-section-title">قیمت</h2>
          <MoneyField required label="قیمت پایه" value={form.priceToman} onChange={(priceToman) => setForm({ ...form, priceToman })} />
          <label className="admin-field">
            تخفیف٪
            <input
              type="number"
              min={0}
              max={90}
              value={form.discountPercent}
              onChange={(event) =>
                setForm({ ...form, discountPercent: event.target.value === "" ? "" : Number(event.target.value) })
              }
            />
            {form.discountPercent !== "" && Number(form.discountPercent) > 0 ? (
              <span className="field-hint">قیمت پس از تخفیف: {formatToman(salePrice)}</span>
            ) : null}
          </label>
        </div>
              </div>
            </>
          )}
        />
      </form>
    </section>
  );
}
