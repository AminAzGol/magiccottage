"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { PRODUCT_KIND_LABELS, PRODUCT_KINDS, applyDiscount, formatToman, type ProductKind } from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { MoneyField } from "../../components/admin/MoneyField";
import { AdminSearchPick } from "../../components/admin/AdminSearchPick";
import { ListingMediaField } from "../../components/admin/ListingMediaField";
import { AdminCoverPhoto } from "../../components/admin/AdminCoverPhoto";
import { type MediaItem } from "../../lib/media";
import type { Category } from "../../lib/types";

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
  priceToman: number;
  discountPercent: number | null;
  kind: ProductKind;
  uniqueAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  shelfId: string;
  collectionId: string | null;
  shelf: { id: string; name: string };
  collection: { id: string; name: string } | null;
  images: MediaItem[];
  media?: MediaItem[];
  tags: { id: string }[];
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
  priceToman: number;
  discountPercent: number | "";
  kind: ProductKind;
  uniqueAvailable: boolean;
  isFeatured: boolean;
  isActive: boolean;
  shelfId: string;
  collectionId: string;
  tagIds: string[];
  stock: number;
  optionsText: { name: string; values: string }[];
  skuStocks: { values: string[]; stock: number; isDefault: boolean; media: MediaItem[] }[];
  pieces: { name: string; media: MediaItem[]; isAvailable: boolean }[];
  media: MediaItem[];
};

const empty: FormState = {
  slug: "",
  name: "",
  subtitle: "کالا · معمولی",
  description: "",
  origin: "",
  property: "",
  weightGram: 100,
  priceToman: 100000,
  discountPercent: "",
  kind: "STANDARD",
  uniqueAvailable: true,
  isFeatured: false,
  isActive: true,
  shelfId: "",
  collectionId: "",
  tagIds: [],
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

function stockLabel(product: AdminProduct) {
  if (product.kind === "UNIQUE") return product.uniqueAvailable ? "۱" : "۰";
  if (product.kind === "VARIANT") return String(product.pieces.filter((piece) => piece.isAvailable).length);
  return String(product.skus.reduce((sum, sku) => sum + sku.stock, 0));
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

function formFromProduct(product: AdminProduct): FormState {
  return {
    slug: product.slug,
    name: product.name,
    subtitle: product.subtitle,
    description: product.description,
    origin: product.origin,
    property: product.property,
    weightGram: product.weightGram,
    priceToman: product.priceToman,
    discountPercent: product.discountPercent ?? "",
    kind: product.kind,
    uniqueAvailable: product.uniqueAvailable,
    isFeatured: product.isFeatured,
    isActive: product.isActive,
    shelfId: product.shelfId,
    collectionId: product.collectionId ?? "",
    tagIds: product.tags.map((tag) => tag.id),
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

export function AdminProductsPage() {
  const client = useQueryClient();
  const [form, setForm] = useState<FormState>(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [kindFilter, setKindFilter] = useState("all");
  const [shelfFilter, setShelfFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const products = useQuery({ queryKey: ["admin", "products"], queryFn: () => api<AdminProduct[]>("/admin/products") });
  const shelves = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });
  const collections = useQuery({
    queryKey: ["admin", "collections"],
    queryFn: () => api<CollectionRow[]>("/admin/collections"),
  });
  const origins = useQuery({
    queryKey: ["admin", "origins"],
    queryFn: () => api<{ id: string; name: string }[]>("/admin/origins"),
  });

  const parsedOptions = form.optionsText
    .map((option) => ({
      name: option.name.trim(),
      values: option.values.split(/[،,]/).map((value) => value.trim()).filter(Boolean),
    }))
    .filter((option) => option.name && option.values.length);

  const generatedSkus = useMemo(() => cartesian(parsedOptions), [form.optionsText]);
  const shelfCollections = (collections.data ?? []).filter((item) => item.shelfId === form.shelfId);
  const salePrice = applyDiscount(Number(form.priceToman) || 0, form.discountPercent === "" ? null : Number(form.discountPercent));

  const filtered = (products.data ?? []).filter((product) => {
    if (kindFilter !== "all" && product.kind !== kindFilter) return false;
    if (shelfFilter !== "all" && product.shelfId !== shelfFilter) return false;
    if (statusFilter === "active" && !product.isActive) return false;
    if (statusFilter === "inactive" && product.isActive) return false;
    return matchesQuery(query, product.name, product.slug, product.origin, product.shelf.name, product.collection?.name);
  });

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm({ ...empty, shelfId: shelves.data?.[0]?.id ?? "" });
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
        priceToman: Number(form.priceToman),
        discountPercent: form.discountPercent === "" ? null : Number(form.discountPercent),
        kind: form.kind,
        uniqueAvailable: form.uniqueAvailable,
        isFeatured: form.isFeatured,
        isActive: form.isActive,
        shelfId: form.shelfId,
        collectionId: form.collectionId || null,
        tagIds: form.tagIds,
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
      return api(editing ? `/admin/products/${editing}` : "/admin/products", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
    },
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "products"] });
      client.invalidateQueries({ queryKey: ["admin", "origins"] });
      closeSheet();
    },
  });

  function loadProduct(product: AdminProduct) {
    setEditing(product.id);
    setSheetOpen(true);
    setForm(formFromProduct(product));
  }

  function duplicateProduct(product: AdminProduct) {
    setEditing(null);
    setSheetOpen(true);
    setForm({
      ...formFromProduct(product),
      slug: uniqueCopySlug(product.slug, (products.data ?? []).map((item) => item.slug)),
    });
  }

  return (
    <section className="admin-page">
      <AdminListBar
        title="کالاها"
        query={query}
        onQuery={setQuery}
        searchPlaceholder="نام، خاستگاه یا قفسه"
        addLabel="کالای تازه"
        onAdd={() => {
          setEditing(null);
          setForm({ ...empty, shelfId: shelves.data?.[0]?.id ?? "" });
          setSheetOpen(true);
        }}
      >
        <select value={kindFilter} onChange={(event) => setKindFilter(event.target.value)}>
          <option value="all">همه نوع‌ها</option>
          {PRODUCT_KINDS.map((kind) => (
            <option key={kind} value={kind}>{PRODUCT_KIND_LABELS[kind]}</option>
          ))}
        </select>
        <select value={shelfFilter} onChange={(event) => setShelfFilter(event.target.value)}>
          <option value="all">همه قفسه‌ها</option>
          {(shelves.data ?? []).map((shelf) => (
            <option key={shelf.id} value={shelf.id}>{shelf.name}</option>
          ))}
        </select>
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">همه وضعیت‌ها</option>
          <option value="active">فعال</option>
          <option value="inactive">غیرفعال</option>
        </select>
      </AdminListBar>

      {filtered.length === 0 ? <p className="admin-empty panel">کالایی پیدا نشد.</p> : null}
      <div className="admin-cards">
        {filtered.map((product) => (
          <article key={product.id} className="admin-card panel">
            <AdminCoverPhoto listing={product} name={product.name} />
            <div className="admin-card-body">
              <div className="admin-card-row">
                <h2 className="admin-card-title">{product.name}</h2>
                <span className={`admin-badge${product.isActive ? " is-on" : " is-off"}`}>
                  {product.isActive ? "فعال" : "غیرفعال"}
                </span>
              </div>
              <div className="admin-card-meta">
                <span className="admin-badge">{PRODUCT_KIND_LABELS[product.kind]}</span>
                <span className="admin-badge">{product.shelf.name}</span>
              </div>
              <div className="admin-card-row">
                <strong>{formatToman(product.priceToman)}</strong>
                <span>موجودی {stockLabel(product)}</span>
              </div>
              <div className="admin-card-actions">
                <button type="button" onClick={() => loadProduct(product)}>ویرایش</button>
                <button type="button" onClick={() => duplicateProduct(product)}>تکثیر</button>
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => {
                    if (!confirm("این کالا حذف شود؟")) return;
                    api(`/admin/products/${product.id}`, { method: "DELETE" }).then(() =>
                      client.invalidateQueries({ queryKey: ["admin", "products"] }),
                    );
                  }}
                >
                  حذف
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <AdminSheet
        open={sheetOpen}
        title={editing ? "ویرایش کالا" : "کالای تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={closeSheet}>انصراف</button>
            <button className="wax-seal" form="product-form" type="submit" disabled={save.isPending}>
              {editing ? "ذخیره" : "افزودن"}
            </button>
          </>
        }
      >
        <form
          id="product-form"
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <div className="admin-kind-block form-row--wide">
            <span className="admin-field">نوع کالا</span>
            <div className="admin-kind-tabs">
              {PRODUCT_KINDS.map((kind) => (
                <button
                  key={kind}
                  type="button"
                  className={form.kind === kind ? "is-on" : ""}
                  onClick={() => setForm({ ...form, kind })}
                >
                  {PRODUCT_KIND_LABELS[kind]}
                </button>
              ))}
            </div>
          </div>
          <label className="form-row">نام<input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></label>
          <label className="form-row">slug<input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} dir="ltr" /></label>
          <label className="form-row">زیرعنوان<input value={form.subtitle} onChange={(e) => setForm({ ...form, subtitle: e.target.value })} /></label>
          <label className="form-row form-row--wide">شرح<textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></label>
          <div className="form-row form-row--wide">
            خاستگاه
            <AdminSearchPick
              options={(origins.data ?? []).map((item) => ({ value: item.name, label: item.name }))}
              values={form.origin ? [form.origin] : []}
              onChange={(ids) => setForm({ ...form, origin: ids[0] ?? "" })}
              placeholder="جستجو یا افزودن خاستگاه"
              allowCreate
            />
          </div>
          <label className="form-row">خاصیت<input value={form.property} onChange={(e) => setForm({ ...form, property: e.target.value })} /></label>
          <label className="form-row">وزن (گرم)<input type="number" value={form.weightGram} onChange={(e) => setForm({ ...form, weightGram: Number(e.target.value) })} /></label>
          <MoneyField label="قیمت پایه" value={form.priceToman} onChange={(priceToman) => setForm({ ...form, priceToman })} />
          <label className="form-row">
            تخفیف٪
            <input
              type="number"
              min={0}
              max={90}
              value={form.discountPercent}
              onChange={(e) => setForm({ ...form, discountPercent: e.target.value === "" ? "" : Number(e.target.value) })}
            />
            {form.discountPercent !== "" && Number(form.discountPercent) > 0 ? (
              <span className="field-hint">قیمت پس از تخفیف: {formatToman(salePrice)}</span>
            ) : null}
          </label>
          <label className="form-row">
            قفسه
            <select value={form.shelfId} onChange={(e) => setForm({ ...form, shelfId: e.target.value, collectionId: "" })}>
              <option value="">انتخاب</option>
              {(shelves.data ?? []).map((shelf) => (
                <option key={shelf.id} value={shelf.id}>{shelf.name}</option>
              ))}
            </select>
          </label>
          <div className="form-row form-row--wide">
            مجموعه
            <AdminSearchPick
              options={shelfCollections.map((collection) => ({
                value: collection.id,
                label: collection.name,
                keywords: collection.slug,
              }))}
              values={form.collectionId ? [form.collectionId] : []}
              onChange={(ids) => setForm({ ...form, collectionId: ids[0] ?? "" })}
              emptyLabel="مستقل — بدون مجموعه"
              placeholder="جستجوی مجموعه"
              disabled={!form.shelfId}
              disabledHint="اول قفسه را انتخاب کنید"
            />
          </div>

          {form.kind === "UNIQUE" ? (
            <label className="admin-check form-row--wide">
              <input type="checkbox" checked={form.uniqueAvailable} onChange={(e) => setForm({ ...form, uniqueAvailable: e.target.checked })} />
              این تک‌موجودی هنوز فروخته نشده
            </label>
          ) : null}

          {form.kind === "STANDARD" ? (
            <div className="admin-kind-block form-row--wide">
              {parsedOptions.length === 0 ? (
                <label className="form-row">موجودی<input type="number" value={form.stock} onChange={(e) => setForm({ ...form, stock: Number(e.target.value) })} /></label>
              ) : null}
              <p className="field-hint">گزینه‌ها مثل رنگ و سایز. مقادیر را با ویرگول جدا کنید.</p>
              {form.optionsText.map((option, index) => (
                <div key={index} className="admin-option-card">
                  <label className="admin-field">
                    نام گزینه
                    <input
                      placeholder="رنگ، سایز، …"
                      value={option.name}
                      onChange={(e) => {
                        const optionsText = [...form.optionsText];
                        optionsText[index] = { ...option, name: e.target.value };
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
                      onChange={(e) => {
                        const optionsText = [...form.optionsText];
                        optionsText[index] = { ...option, values: e.target.value };
                        setForm({ ...form, optionsText });
                      }}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, optionsText: form.optionsText.filter((_, i) => i !== index) })}
                  >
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
                      <input
                        type="number"
                        value={current.stock}
                        onChange={(e) => patchSku({ stock: Number(e.target.value) })}
                      />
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
              <p className="field-hint">هر گونه یک نسخه یکتا از کالاست.</p>
              {form.pieces.map((piece, index) => (
                <div key={index} className="admin-piece-card">
                  <label className="admin-field">
                    نام گونه
                    <input
                      placeholder="گونه اول"
                      value={piece.name}
                      onChange={(e) => {
                        const pieces = [...form.pieces];
                        pieces[index] = { ...piece, name: e.target.value };
                        setForm({ ...form, pieces });
                      }}
                    />
                  </label>
                  <label className="admin-check">
                    <input
                      type="checkbox"
                      checked={piece.isAvailable}
                      onChange={(e) => {
                        const pieces = [...form.pieces];
                        pieces[index] = { ...piece, isAvailable: e.target.checked };
                        setForm({ ...form, pieces });
                      }}
                    />
                    موجود است
                  </label>
                  <ListingMediaField
                    compact
                    max={1}
                    kind="IMAGE"
                    label="تصویر گونه"
                    hint=""
                    value={piece.media}
                    onChange={(media) => {
                      const pieces = [...form.pieces];
                      pieces[index] = { ...piece, media };
                      setForm({ ...form, pieces });
                    }}
                  />
                  <button type="button" onClick={() => setForm({ ...form, pieces: form.pieces.filter((_, i) => i !== index) })}>
                    حذف گونه
                  </button>
                </div>
              ))}
              <button
                type="button"
                className="admin-ghost"
                onClick={() => setForm({ ...form, pieces: [...form.pieces, { name: "", media: [], isAvailable: true }] })}
              >
                افزودن گونه
              </button>
            </div>
          ) : null}

          <label className="admin-check">
            <input type="checkbox" checked={form.isFeatured} onChange={(e) => setForm({ ...form, isFeatured: e.target.checked })} />
            نمایش در صفحه خانه
          </label>
          <label className="admin-check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            فعال
          </label>

          <ListingMediaField value={form.media} onChange={(media) => setForm({ ...form, media })} />
          {save.isError ? <p className="admin-error form-row--wide">ذخیره نشد. فیلدها را بررسی کنید.</p> : null}
        </form>
      </AdminSheet>
    </section>
  );
}
