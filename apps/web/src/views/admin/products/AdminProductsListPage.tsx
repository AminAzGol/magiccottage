"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ADMIN_PRODUCT_SORTS,
  ADMIN_PRODUCT_STOCK_FILTERS,
  PRODUCT_STATUSES,
  formatNumberFa,
  formatToman,
  type AdminProductSort,
  type AdminProductStockFilter,
  type ProductStatus,
} from "@magic-cottage/shared";
import { api } from "@/lib/api";
import type { AdminProductRow, Paginated } from "@/lib/types";
import { Button } from "@/components/admin-ui/button";
import { Input } from "@/components/admin-ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/admin-ui/card";
import { Badge } from "@/components/admin-ui/badge";
import { Checkbox } from "@/components/admin-ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/admin-ui/dropdown-menu";
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/admin-ui/pagination";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/admin-ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/admin-ui/table";
import { ProductStatusBadge } from "@/components/admin-products/ProductStatusBadge";
import { StockPill } from "@/components/admin-products/StockPill";
import { VariantSwatch } from "@/components/admin-products/VariantSwatch";

type Stats = { total: number; active: number; lowStock: number; outOfStock: number };
type Category = { id: string; name: string };

const sortLabels: Record<AdminProductSort, string> = {
  newest: "جدیدترین",
  oldest: "قدیمی‌ترین",
  "best-selling": "پرفروش‌ترین",
  "most-expensive": "گران‌ترین",
};

const stockLabels: Record<AdminProductStockFilter, string> = {
  all: "موجودی: همه",
  in: "موجود",
  low: "موجودی کم",
  out: "ناموجود",
};

function buildQuery(search: URLSearchParams) {
  const params = new URLSearchParams();
  const q = search.get("q");
  const shelfId = search.get("shelfId");
  const stock = search.get("stock") ?? "all";
  const status = search.get("status");
  const sort = search.get("sort") ?? "newest";
  const page = search.get("page") ?? "1";
  if (q) params.set("q", q);
  if (shelfId) params.set("shelfId", shelfId);
  if (stock !== "all") params.set("stock", stock);
  if (status) params.set("status", status);
  if (sort !== "newest") params.set("sort", sort);
  if (page !== "1") params.set("page", page);
  return params.toString();
}

export function AdminProductsListPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const client = useQueryClient();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkAction, setBulkAction] = useState<"DELETE" | "ACTIVATE" | "DEACTIVATE">("ACTIVATE");

  const queryString = useMemo(() => buildQuery(searchParams), [searchParams]);
  const page = Number(searchParams.get("page") ?? "1");

  const stats = useQuery({ queryKey: ["admin", "products", "stats"], queryFn: () => api<Stats>("/admin/products/stats") });
  const shelves = useQuery({ queryKey: ["admin", "categories"], queryFn: () => api<Category[]>("/admin/categories") });
  const list = useQuery({
    queryKey: ["admin", "products", queryString],
    queryFn: () => api<Paginated<AdminProductRow>>(`/admin/products?${queryString || "page=1"}`),
    placeholderData: (prev) => prev,
  });

  const bulk = useMutation({
    mutationFn: (body: { action: "DELETE" | "ACTIVATE" | "DEACTIVATE"; ids: string[] }) =>
      api("/admin/products/bulk", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      setSelected(new Set());
      void client.invalidateQueries({ queryKey: ["admin", "products"] });
    },
  });

  const duplicate = useMutation({
    mutationFn: (id: string) => api<AdminProductRow>(`/admin/products/${id}/duplicate`, { method: "POST" }),
    onSuccess: (row) => router.push(`/admin/products/${row.id}`),
  });

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;
  const pageCount = list.data?.pageCount ?? 1;
  const from = total === 0 ? 0 : (page - 1) * (list.data?.pageSize ?? 10) + 1;
  const to = Math.min(total, from + items.length - 1);

  function patchSearch(patch: Record<string, string | undefined>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value || (key === "stock" && value === "all") || (key === "sort" && value === "newest")) {
        next.delete(key);
      } else {
        next.set(key, value);
      }
    }
    if (!patch.page) next.delete("page");
    router.replace(`/admin/products?${next.toString()}`);
  }

  const allSelected = items.length > 0 && items.every((row) => selected.has(row.id));

  return (
    <div className="space-y-6 p-1">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="text-end">
          <h1 className="text-2xl font-semibold">محصولات</h1>
          <p className="text-sm text-muted-foreground">مدیریت لیست محصولات فروشگاه</p>
        </div>
        <Link href="/admin/products/new" className="inline-flex h-8 items-center rounded-lg bg-primary px-3 text-sm text-primary-foreground">
          + افزودن محصول جدید
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "کل محصولات", value: stats.data?.total ?? 0, hint: "۱۰۰٪ از کل محصولات" },
          {
            label: "محصولات فعال",
            value: stats.data?.active ?? 0,
            hint: stats.data?.total
              ? `${formatNumberFa(Math.round((stats.data.active / stats.data.total) * 100))}٪ از کل محصولات`
              : "",
          },
          {
            label: "موجودی کم",
            value: stats.data?.lowStock ?? 0,
            hint: stats.data?.total
              ? `${formatNumberFa(Math.round((stats.data.lowStock / stats.data.total) * 100))}٪ از کل محصولات`
              : "",
          },
          {
            label: "محصولات ناموجود",
            value: stats.data?.outOfStock ?? 0,
            hint: stats.data?.total
              ? `${formatNumberFa(Math.round((stats.data.outOfStock / stats.data.total) * 100))}٪ از کل محصولات`
              : "",
          },
        ].map((card) => (
          <Card key={card.label}>
            <CardHeader>
              <CardDescription>{card.label}</CardDescription>
              <CardTitle className="text-2xl">{formatNumberFa(card.value)}</CardTitle>
            </CardHeader>
            {card.hint ? <CardContent className="text-xs text-muted-foreground">{card.hint}</CardContent> : null}
          </Card>
        ))}
      </div>

      <Card>
        <CardContent className="grid gap-3 pt-6 md:grid-cols-2 xl:grid-cols-5">
          <Input
            placeholder="جستجو در نام محصول، SKU و ..."
            defaultValue={searchParams.get("q") ?? ""}
            onKeyDown={(e) => {
              if (e.key === "Enter") patchSearch({ q: (e.target as HTMLInputElement).value, page: "1" });
            }}
          />
          <Select
            value={searchParams.get("shelfId") ?? "all"}
            onValueChange={(value) => {
              if (value == null) return;
              patchSearch({ shelfId: value === "all" ? undefined : value, page: "1" });
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="همه دسته‌ها" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه دسته‌ها</SelectItem>
              {(shelves.data ?? []).map((shelf) => (
                <SelectItem key={shelf.id} value={shelf.id}>
                  {shelf.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={searchParams.get("stock") ?? "all"}
            onValueChange={(value) => {
              if (value == null) return;
              patchSearch({ stock: value === "all" ? undefined : value, page: "1" });
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ADMIN_PRODUCT_STOCK_FILTERS.map((value) => (
                <SelectItem key={value} value={value}>
                  {stockLabels[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={searchParams.get("status") ?? "all"}
            onValueChange={(value) => {
              if (value == null) return;
              patchSearch({ status: value === "all" ? undefined : value, page: "1" });
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="همه وضعیت‌ها" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">همه وضعیت‌ها</SelectItem>
              {PRODUCT_STATUSES.map((value) => (
                <SelectItem key={value} value={value}>
                  {value === "DRAFT" ? "پیش‌نویس" : value === "ACTIVE" ? "فعال" : "غیرفعال"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={searchParams.get("sort") ?? "newest"}
            onValueChange={(value) => {
              if (value == null) return;
              patchSearch({ sort: value, page: "1" });
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ADMIN_PRODUCT_SORTS.map((value) => (
                <SelectItem key={value} value={value}>
                  {sortLabels[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="ghost" className="xl:col-span-5 justify-end" onClick={() => router.replace("/admin/products")}>
            پاک کردن فیلترها
          </Button>
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Select value={bulkAction} onValueChange={(v) => setBulkAction(v as typeof bulkAction)}>
            <SelectTrigger className="w-40">
              <SelectValue placeholder="عملیات گروهی" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="DELETE">حذف انتخاب‌شده‌ها</SelectItem>
              <SelectItem value="ACTIVATE">فعال‌سازی</SelectItem>
              <SelectItem value="DEACTIVATE">غیرفعال‌سازی</SelectItem>
            </SelectContent>
          </Select>
          <Button
            disabled={!selected.size || bulk.isPending}
            onClick={() => bulk.mutate({ action: bulkAction, ids: [...selected] })}
          >
            اجرا
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          نمایش {formatNumberFa(from)} تا {formatNumberFa(to)} از {formatNumberFa(total)} محصول
        </p>
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-10">
                <Checkbox
                  checked={allSelected}
                  onCheckedChange={(checked) => setSelected(checked ? new Set(items.map((r) => r.id)) : new Set())}
                />
              </TableHead>
              <TableHead>محصول</TableHead>
              <TableHead>دسته‌بندی</TableHead>
              <TableHead>تنوع / رنگ</TableHead>
              <TableHead>قیمت</TableHead>
              <TableHead>موجودی</TableHead>
              <TableHead>فروش</TableHead>
              <TableHead>وضعیت</TableHead>
              <TableHead>عملیات</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {items.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Checkbox
                    checked={selected.has(row.id)}
                    onCheckedChange={(checked) => {
                      const next = new Set(selected);
                      if (checked) next.add(row.id);
                      else next.delete(row.id);
                      setSelected(next);
                    }}
                  />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-3">
                    {row.imageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={row.imageUrl} alt="" className="size-10 rounded-md object-cover" />
                    ) : (
                      <span className="flex size-10 items-center justify-center rounded-md bg-muted text-xs">—</span>
                    )}
                    <div>
                      <Link href={`/admin/products/${row.id}`} className="font-medium hover:underline">
                        {row.name}
                      </Link>
                      {row.skuCode ? <p className="text-xs text-muted-foreground">{row.skuCode}</p> : null}
                    </div>
                  </div>
                </TableCell>
                <TableCell>{row.shelf.name}</TableCell>
                <TableCell>
                  <VariantSwatch summary={row.variantSummary} />
                </TableCell>
                <TableCell>{formatToman(row.priceToman)}</TableCell>
                <TableCell>
                  <StockPill stock={row.listedStock} threshold={row.lowStockThreshold} />
                </TableCell>
                <TableCell>{formatNumberFa(row.salesCount ?? 0)}</TableCell>
                <TableCell>
                  <ProductStatusBadge status={row.status ?? "DRAFT"} stock={row.listedStock} threshold={row.lowStockThreshold} />
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1">
                    <Link href={`/admin/products/${row.id}`} className="inline-flex size-7 items-center justify-center rounded-lg hover:bg-muted">
                      ✎
                    </Link>
                    <Button variant="ghost" size="icon-sm" onClick={() => duplicate.mutate(row.id)}>
                      ⧉
                    </Button>
                    <DropdownMenu>
                      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />}>
                        ⋮
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => router.push(`/admin/products/${row.id}`)}>
                          ویرایش
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-destructive"
                          onClick={() => {
                            if (confirm("حذف شود؟")) {
                              void api(`/admin/products/${row.id}`, { method: "DELETE" }).then(() =>
                                client.invalidateQueries({ queryKey: ["admin", "products"] }),
                              );
                            }
                          }}
                        >
                          حذف
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between border-t border-border px-3 py-3">
          <span className="text-sm text-muted-foreground">
            صفحه {formatNumberFa(page)} از {formatNumberFa(pageCount)}
          </span>
          <Pagination>
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (page > 1) patchSearch({ page: String(page - 1) });
                  }}
                />
              </PaginationItem>
              {Array.from({ length: Math.min(pageCount, 5) }, (_, i) => i + 1).map((n) => (
                <PaginationItem key={n}>
                  <PaginationLink
                    href="#"
                    isActive={n === page}
                    onClick={(e) => {
                      e.preventDefault();
                      patchSearch({ page: String(n) });
                    }}
                  >
                    {formatNumberFa(n)}
                  </PaginationLink>
                </PaginationItem>
              ))}
              <PaginationItem>
                <PaginationNext
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    if (page < pageCount) patchSearch({ page: String(page + 1) });
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      </div>
    </div>
  );
}
