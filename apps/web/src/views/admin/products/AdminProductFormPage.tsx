"use client";

import Link from "next/link";
import { useParams, usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PRODUCT_STATUSES,
  applyDiscount,
  formatNumberFa,
  formatToman,
  type ProductStatus,
  type UpsertProductInput,
} from "@magic-cottage/shared";
import { api, formatApiError } from "@/lib/api";
import type { MediaItem } from "@/lib/media";
import type { AdminProductRow, Category, CollectionCard, Tag } from "@/lib/types";
import { Button } from "@/components/admin-ui/button";
import { Input } from "@/components/admin-ui/input";
import { Label } from "@/components/admin-ui/label";
import { Textarea } from "@/components/admin-ui/textarea";
import { Switch } from "@/components/admin-ui/switch";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/admin-ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin-ui/select";
import { MarkdownEditor } from "@/components/admin-ui/markdown-editor";
import { ListingMediaField } from "@/components/admin/ListingMediaField";
import { MoneyField } from "@/components/admin/MoneyField";
import { Counter } from "@/components/admin-ui/counter";

type VariantForm = NonNullable<UpsertProductInput["variants"]>[number];

const emptyVariant = (): VariantForm => ({
  label: "",
  colorHex: null,
  skuCode: null,
  stock: 0,
  priceToman: null,
  isActive: true,
  mediaId: null,
});

function productToForm(row: AdminProductRow): UpsertProductInput {
  return {
    slug: row.slug,
    name: row.name,
    subtitle: row.subtitle,
    description: row.description,
    origin: row.origin,
    property: row.property,
    weightGram: row.weightGram,
    priceToman: row.priceToman,
    salePriceToman: row.salePriceToman ?? null,
    status: row.status,
    skuCode: row.skuCode ?? null,
    stock: row.stock,
    lowStockThreshold: row.lowStockThreshold,
    hasVariants: row.hasVariants,
    lengthCm: row.lengthCm ?? null,
    widthCm: row.widthCm ?? null,
    heightCm: row.heightCm ?? null,
    isFeatured: row.isFeatured,
    shelfId: row.shelf.id,
    collectionId: row.collection?.id ?? null,
    tagIds: row.tags.map((t) => t.id),
    variants: row.variants.map((v) => ({
      id: v.id,
      label: v.label,
      colorHex: v.colorHex,
      skuCode: v.skuCode,
      stock: v.stock,
      priceToman: v.priceToman,
      isActive: v.isActive,
      mediaId: null,
    })),
    mediaIds: (row.media ?? row.images ?? []).map((m) => m.id),
  };
}

const emptyForm = (): UpsertProductInput => ({
  slug: "",
  name: "",
  subtitle: "",
  description: "",
  origin: "",
  property: "",
  weightGram: 100,
  priceToman: 100_000,
  salePriceToman: null,
  status: "DRAFT",
  skuCode: null,
  stock: 0,
  lowStockThreshold: 5,
  hasVariants: false,
  lengthCm: null,
  widthCm: null,
  heightCm: null,
  isFeatured: false,
  shelfId: "",
  collectionId: null,
  tagIds: [],
  tagNames: [],
  variants: [],
  mediaIds: [],
});

export function AdminProductFormPage() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useParams<{ id: string }>();
  const isNew = pathname.endsWith("/new");
  const productId = isNew ? undefined : params.id;
  const client = useQueryClient();

  const [form, setForm] = useState<UpsertProductInput>(() => emptyForm());
  const [formMedia, setFormMedia] = useState<MediaItem[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  const product = useQuery({
    queryKey: ["admin", "products", productId],
    queryFn: () => api<AdminProductRow>(`/admin/products/${productId}`),
    enabled: Boolean(productId),
  });
  const shelves = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });
  const collections = useQuery({
    queryKey: ["admin", "collections"],
    queryFn: () => api<CollectionCard[]>("/admin/collections"),
  });
  const tags = useQuery({ queryKey: ["admin", "tags"], queryFn: () => api<Tag[]>("/admin/tags") });

  useEffect(() => {
    if (product.data) {
      setForm(productToForm(product.data));
      setFormMedia(product.data.media ?? product.data.images ?? []);
    }
  }, [product.data]);

  useEffect(() => {
    if (isNew && shelves.data?.[0] && !form.shelfId) {
      setForm((prev) => ({ ...prev, shelfId: shelves.data![0].id }));
    }
  }, [isNew, shelves.data, form.shelfId]);

  const save = useMutation({
    mutationFn: (payload: UpsertProductInput) =>
      api<AdminProductRow>(productId ? `/admin/products/${productId}` : "/admin/products", {
        method: productId ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      }),
    onSuccess: (row) => {
      void client.invalidateQueries({ queryKey: ["admin", "products"] });
      router.push(`/admin/products/${row.id}`);
    },
    onError: (err) => setError(formatApiError(err)),
  });

  const shelfCollections = useMemo(
    () => (collections.data ?? []).filter((c) => c.shelf.id === form.shelfId),
    [collections.data, form.shelfId],
  );

  const discountPercent =
    form.salePriceToman != null && form.salePriceToman > 0 && form.salePriceToman < form.priceToman
      ? 100 - Math.round((form.salePriceToman / form.priceToman) * 100)
      : 0;

  const listedStock = form.hasVariants
    ? (form.variants ?? []).filter((v) => v.isActive).reduce((s, v) => s + v.stock, 0)
    : form.stock;

  function submit(status?: ProductStatus) {
    setError(null);
    const payload = {
      ...form,
      status: status ?? form.status,
      mediaIds: formMedia.map((m) => m.id),
    };
    if (!payload.shelfId) {
      setError("قفسه را انتخاب کنید");
      return;
    }
    save.mutate(payload);
  }

  function addTagName(name: string) {
    const trimmed = name.trim();
    if (!trimmed) return;
    setForm((prev) => ({ ...prev, tagNames: [...(prev.tagNames ?? []), trimmed] }));
    setTagInput("");
  }

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => router.push("/admin/products")}>
            بازگشت
          </Button>
          <Button variant="outline" disabled={save.isPending} onClick={() => submit("DRAFT")}>
            ذخیره پیش‌نویس
          </Button>
          <Button disabled={save.isPending} onClick={() => submit(form.status)}>
            ذخیره محصول
          </Button>
        </div>
        <div className="text-end">
          <h1 className="text-2xl font-semibold">{isNew ? "افزودن محصول جدید" : "ویرایش محصول"}</h1>
          <p className="text-sm text-muted-foreground">مشخصات محصول خود را تکمیل کنید و آن را در فروشگاه منتشر کنید.</p>
        </div>
      </div>

      {error ? <p className="text-sm text-destructive">{error}</p> : null}

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>اطلاعات اصلی</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <label className="grid gap-1 md:col-span-2">
                <Label>نام محصول *</Label>
                <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              </label>
              <label className="grid gap-1">
                <Label>نام قفسه *</Label>
                <Select
                  value={form.shelfId ?? ""}
                  onValueChange={(v) => {
                    if (v == null) return;
                    setForm({ ...form, shelfId: v, collectionId: null });
                  }}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="انتخاب قفسه" />
                  </SelectTrigger>
                  <SelectContent>
                    {(shelves.data ?? []).map((shelf) => (
                      <SelectItem key={shelf.id} value={shelf.id}>
                        {shelf.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="grid gap-1">
                <Label>نام مجموعه</Label>
                <Select
                  value={form.collectionId ?? "none"}
                  onValueChange={(v) => setForm({ ...form, collectionId: v === "none" ? null : v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="بدون مجموعه" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">بدون مجموعه</SelectItem>
                    {shelfCollections.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="grid gap-1">
                <Label>slug</Label>
                <Input dir="ltr" value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} />
              </label>
              <label className="grid gap-1">
                <Label>وضعیت انتشار</Label>
                <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as ProductStatus })}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_STATUSES.map((s) => (
                      <SelectItem key={s} value={s}>
                        {s === "DRAFT" ? "پیش‌نویس" : s === "ACTIVE" ? "فعال" : "غیرفعال"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>
              <label className="grid gap-1 md:col-span-2">
                <Label>توضیح کوتاه * ({form.subtitle.length}/200)</Label>
                <Textarea
                  maxLength={200}
                  value={form.subtitle}
                  onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                />
              </label>
              <div className="md:col-span-2">
                <Label>توضیحات محصول * ({form.description.length}/2000)</Label>
                <MarkdownEditor value={form.description} onChange={(description) => setForm({ ...form, description })} />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>تصاویر محصول</CardTitle>
            </CardHeader>
            <CardContent>
              <ListingMediaField
                max={5}
                value={formMedia}
                onChange={(media) => setFormMedia(media.slice(0, 5))}
              />
              <p className="mt-2 text-xs text-muted-foreground">حداکثر ۵ تصویر</p>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle>موجودی</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {!form.hasVariants ? (
                  <label className="grid gap-1">
                    <Label>موجودی *</Label>
                    <Input
                      type="number"
                      min={0}
                      value={form.stock}
                      onChange={(e) => setForm({ ...form, stock: Number(e.target.value) || 0 })}
                    />
                  </label>
                ) : null}
                <label className="grid gap-1">
                  <Label>آستانه موجودی کم</Label>
                  <Input
                    type="number"
                    min={0}
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm({ ...form, lowStockThreshold: Number(e.target.value) || 0 })}
                  />
                </label>
                <label className="grid gap-1">
                  <Label>SKU / کد محصول</Label>
                  <Input value={form.skuCode ?? ""} onChange={(e) => setForm({ ...form, skuCode: e.target.value || null })} />
                </label>
                <p className="text-sm text-muted-foreground">موجودی فعلی: {formatNumberFa(listedStock)}</p>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>قیمت‌گذاری</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                <MoneyField label="قیمت اصلی *" value={form.priceToman} onChange={(priceToman) => setForm({ ...form, priceToman })} />
                <MoneyField
                  label="قیمت با تخفیف (تومان)"
                  value={form.salePriceToman ?? 0}
                  onChange={(salePriceToman) =>
                    setForm({ ...form, salePriceToman: salePriceToman > 0 ? salePriceToman : null })
                  }
                />
                {discountPercent > 0 ? (
                  <p className="rounded-lg bg-primary/10 px-3 py-2 text-sm">
                    قیمت نهایی {formatToman(form.salePriceToman ?? applyDiscount(form.priceToman, discountPercent))} —{" "}
                    {formatNumberFa(discountPercent)}٪ تخفیف
                  </p>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>ویژگی / تنوع محصول</CardTitle>
              <label className="flex items-center gap-2 text-sm">
                <Switch
                  checked={form.hasVariants}
                  onCheckedChange={(hasVariants) =>
                    setForm({
                      ...form,
                      hasVariants,
                      variants: hasVariants ? form.variants?.length ? form.variants : [emptyVariant()] : [],
                    })
                  }
                />
                این محصول دارای تنوع است
              </label>
            </CardHeader>
            {form.hasVariants ? (
              <CardContent className="space-y-3">
                {(form.variants ?? []).map((variant, index) => (
                  <div key={index} className="grid gap-2 rounded-lg border border-border p-3 md:grid-cols-5">
                    <Input
                      placeholder="رنگ / طرح"
                      value={variant.label}
                      onChange={(e) => {
                        const variants = [...(form.variants ?? [])];
                        variants[index] = { ...variant, label: e.target.value };
                        setForm({ ...form, variants });
                      }}
                    />
                    <Input
                      placeholder="#RRGGBB"
                      dir="ltr"
                      value={variant.colorHex ?? ""}
                      onChange={(e) => {
                        const variants = [...(form.variants ?? [])];
                        variants[index] = { ...variant, colorHex: e.target.value || null };
                        setForm({ ...form, variants });
                      }}
                    />
                    <Counter
                      value={variant.stock}
                      onChange={(stock) => {
                        const variants = [...(form.variants ?? [])];
                        variants[index] = { ...variant, stock };
                        setForm({ ...form, variants });
                      }}
                    />
                    <Input
                      type="number"
                      placeholder="قیمت"
                      value={variant.priceToman ?? ""}
                      onChange={(e) => {
                        const variants = [...(form.variants ?? [])];
                        variants[index] = {
                          ...variant,
                          priceToman: e.target.value ? Number(e.target.value) : null,
                        };
                        setForm({ ...form, variants });
                      }}
                    />
                    <label className="flex items-center gap-2 text-sm">
                      <Switch
                        checked={variant.isActive}
                        onCheckedChange={(isActive) => {
                          const variants = [...(form.variants ?? [])];
                          variants[index] = { ...variant, isActive };
                          setForm({ ...form, variants });
                        }}
                      />
                      فعال
                    </label>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setForm({ ...form, variants: [...(form.variants ?? []), emptyVariant()] })}
                >
                  افزودن تنوع جدید
                </Button>
              </CardContent>
            ) : null}
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>پیش‌نمایش محصول</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm">
              <p className="font-medium">{form.name || "نام محصول"}</p>
              <p className="text-muted-foreground">{form.subtitle || "توضیح کوتاه"}</p>
              <p>{formatToman(form.salePriceToman && form.salePriceToman < form.priceToman ? form.salePriceToman : form.priceToman)}</p>
              <p>موجودی: {formatNumberFa(listedStock)}</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>برچسب‌ها</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <div className="flex gap-2">
                <Input
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addTagName(tagInput);
                    }
                  }}
                  placeholder="برچسب جدید"
                />
                <Button type="button" variant="outline" onClick={() => addTagName(tagInput)}>
                  افزودن
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {(form.tagIds ?? []).map((id) => {
                  const tag = tags.data?.find((t) => t.id === id);
                  return tag ? (
                    <span key={id} className="rounded-full bg-muted px-2 py-1 text-xs">
                      {tag.name}
                    </span>
                  ) : null;
                })}
                {(form.tagNames ?? []).map((name) => (
                  <span key={name} className="rounded-full bg-muted px-2 py-1 text-xs">
                    {name}
                  </span>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>وزن و ابعاد (اختیاری)</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <Input
                type="number"
                placeholder="وزن (گرم)"
                value={form.weightGram}
                onChange={(e) => setForm({ ...form, weightGram: Number(e.target.value) || 0 })}
              />
              <div className="grid grid-cols-3 gap-2">
                <Input
                  type="number"
                  placeholder="طول"
                  value={form.lengthCm ?? ""}
                  onChange={(e) => setForm({ ...form, lengthCm: e.target.value ? Number(e.target.value) : null })}
                />
                <Input
                  type="number"
                  placeholder="عرض"
                  value={form.widthCm ?? ""}
                  onChange={(e) => setForm({ ...form, widthCm: e.target.value ? Number(e.target.value) : null })}
                />
                <Input
                  type="number"
                  placeholder="ارتفاع"
                  value={form.heightCm ?? ""}
                  onChange={(e) => setForm({ ...form, heightCm: e.target.value ? Number(e.target.value) : null })}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>خاصیت و خاستگاه</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2">
              <Input value={form.property} onChange={(e) => setForm({ ...form, property: e.target.value })} placeholder="خاصیت" />
              <Input value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} placeholder="خاستگاه" />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
