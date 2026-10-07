"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatJalali, formatNumberFa, formatToman, isPromotionLive } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import { matchesQuery } from "../../lib/admin-search";
import { AdminListBar } from "../../components/admin/AdminListBar";
import { AdminSheet } from "../../components/admin/AdminSheet";
import { MoneyField } from "../../components/admin/MoneyField";

type AdminDiscountCode = {
  id: string;
  code: string;
  percent: number | null;
  amountToman: number | null;
  maxDiscountToman: number | null;
  minSubtotalToman: number;
  startsAt: string | null;
  endsAt: string | null;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
};

const empty = {
  code: "",
  mode: "percent" as "percent" | "amount",
  percent: 10 as number | "",
  amountToman: 0,
  maxDiscountToman: 0,
  minSubtotalToman: 0,
  usageLimit: "" as number | "",
  startsAt: "",
  endsAt: "",
  isActive: true,
};

function toDatetimeLocal(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function fromDatetimeLocal(value: string) {
  if (!value) return null;
  return new Date(value).toISOString();
}

function discountLabel(item: AdminDiscountCode) {
  if (item.percent) {
    const cap = item.maxDiscountToman ? ` (تا ${formatToman(item.maxDiscountToman)})` : "";
    return `${formatNumberFa(item.percent)}٪${cap}`;
  }
  return item.amountToman ? formatToman(item.amountToman) : "—";
}

export function AdminDiscountCodesPage() {
  const client = useQueryClient();
  const [form, setForm] = useState(empty);
  const [editing, setEditing] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const list = useQuery({
    queryKey: ["admin", "discount-codes"],
    queryFn: () => api<AdminDiscountCode[]>("/admin/discount-codes"),
  });

  const filtered = (list.data ?? []).filter((item) => {
    if (statusFilter === "active" && !item.isActive) return false;
    if (statusFilter === "inactive" && item.isActive) return false;
    return matchesQuery(query, item.code);
  });

  function closeSheet() {
    setSheetOpen(false);
    setEditing(null);
    setForm(empty);
  }

  const save = useMutation({
    mutationFn: () =>
      api(editing ? `/admin/discount-codes/${editing}` : "/admin/discount-codes", {
        method: editing ? "PATCH" : "POST",
        body: JSON.stringify({
          code: form.code,
          percent: form.mode === "percent" ? Number(form.percent) : null,
          amountToman: form.mode === "amount" ? Number(form.amountToman) : null,
          maxDiscountToman: form.mode === "percent" && form.maxDiscountToman > 0 ? form.maxDiscountToman : null,
          minSubtotalToman: form.minSubtotalToman,
          usageLimit: form.usageLimit === "" ? null : Number(form.usageLimit),
          startsAt: fromDatetimeLocal(form.startsAt),
          endsAt: fromDatetimeLocal(form.endsAt),
          isActive: form.isActive,
        }),
      }),
    onSuccess: () => {
      client.invalidateQueries({ queryKey: ["admin", "discount-codes"] });
      closeSheet();
    },
  });

  return (
    <section className="admin-page">
      <AdminListBar
        title="کدهای تخفیف"
        query={query}
        onQuery={setQuery}
        addLabel="کد تازه"
        onAdd={() => {
          setEditing(null);
          setForm(empty);
          setSheetOpen(true);
        }}
      >
        <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="all">همه وضعیت‌ها</option>
          <option value="active">فعال</option>
          <option value="inactive">غیرفعال</option>
        </select>
      </AdminListBar>
      {filtered.length === 0 ? <p className="admin-empty panel">کد تخفیفی پیدا نشد.</p> : null}
      <div className="admin-cards admin-cards--rows">
        {filtered.map((item) => {
          const live = isPromotionLive(item) && (item.usageLimit === null || item.usedCount < item.usageLimit);
          return (
            <article key={item.id} className="admin-card admin-card--plain panel">
              <div className="admin-card-row">
                <h2 className="admin-card-title" dir="ltr">{item.code}</h2>
                <span className={`admin-badge${live ? " is-on" : " is-off"}`}>
                  {live ? "قابل استفاده" : item.isActive ? "خارج از بازه یا ظرفیت" : "غیرفعال"}
                </span>
              </div>
              <p className="admin-card-row">
                <strong>{discountLabel(item)}</strong>
                <span>
                  {item.minSubtotalToman ? `حداقل خرید ${formatToman(item.minSubtotalToman)}` : "بدون حداقل خرید"}
                </span>
              </p>
              <p className="admin-card-row">
                <span>
                  استفاده: {formatNumberFa(item.usedCount)}
                  {item.usageLimit !== null ? ` از ${formatNumberFa(item.usageLimit)}` : " (بی‌سقف)"}
                </span>
                <span>
                  {item.startsAt ? formatJalali(item.startsAt) : "بدون شروع"}
                  {" تا "}
                  {item.endsAt ? formatJalali(item.endsAt) : "باز"}
                </span>
              </p>
              <div className="admin-card-actions">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(item.id);
                    setForm({
                      code: item.code,
                      mode: item.percent ? "percent" : "amount",
                      percent: item.percent ?? 10,
                      amountToman: item.amountToman ?? 0,
                      maxDiscountToman: item.maxDiscountToman ?? 0,
                      minSubtotalToman: item.minSubtotalToman,
                      usageLimit: item.usageLimit ?? "",
                      startsAt: toDatetimeLocal(item.startsAt),
                      endsAt: toDatetimeLocal(item.endsAt),
                      isActive: item.isActive,
                    });
                    setSheetOpen(true);
                  }}
                >
                  ویرایش
                </button>
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => {
                    if (!confirm("این کد تخفیف حذف شود؟ سفارش‌های ثبت‌شده تخفیفشان را نگه می‌دارند.")) return;
                    api(`/admin/discount-codes/${item.id}`, { method: "DELETE" }).then(() =>
                      client.invalidateQueries({ queryKey: ["admin", "discount-codes"] }),
                    );
                  }}
                >
                  حذف
                </button>
              </div>
            </article>
          );
        })}
      </div>
      <AdminSheet
        open={sheetOpen}
        title={editing ? "ویرایش کد تخفیف" : "کد تخفیف تازه"}
        onClose={closeSheet}
        footer={
          <>
            <button type="button" className="wax-seal wax-seal--ghost" onClick={closeSheet}>انصراف</button>
            <button className="wax-seal" form="discount-code-form" type="submit" disabled={save.isPending}>
              {editing ? "ذخیره" : "افزودن"}
            </button>
          </>
        }
      >
        <form
          id="discount-code-form"
          className="admin-form"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate();
          }}
        >
          <label className="form-row form-row--wide">
            کد
            <input
              dir="ltr"
              maxLength={32}
              placeholder="YALDA1405"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            />
            <small className="field-hint">حروف لاتین، عدد، خط تیره یا زیرخط. خریدار بزرگ و کوچکی حروف را لازم ندارد.</small>
          </label>
          <div className="admin-kind-block form-row--wide">
            <span className="admin-field">نوع تخفیف</span>
            <div className="admin-kind-tabs admin-kind-tabs--2">
              <button type="button" className={form.mode === "percent" ? "is-on" : ""} onClick={() => setForm({ ...form, mode: "percent" })}>
                درصد
              </button>
              <button type="button" className={form.mode === "amount" ? "is-on" : ""} onClick={() => setForm({ ...form, mode: "amount" })}>
                مبلغ
              </button>
            </div>
          </div>
          {form.mode === "percent" ? (
            <>
              <label className="form-row">
                درصد
                <input type="number" min={1} max={90} value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value === "" ? "" : Number(e.target.value) })} />
              </label>
              <MoneyField label="سقف تخفیف" hint="۰ یعنی بی‌سقف" value={form.maxDiscountToman} onChange={(maxDiscountToman) => setForm({ ...form, maxDiscountToman })} />
            </>
          ) : (
            <MoneyField label="مبلغ تخفیف" value={form.amountToman} onChange={(amountToman) => setForm({ ...form, amountToman })} />
          )}
          <MoneyField label="حداقل جمع کالاها" value={form.minSubtotalToman} onChange={(minSubtotalToman) => setForm({ ...form, minSubtotalToman })} />
          <label className="form-row">
            سقف تعداد استفاده (خالی = بی‌سقف)
            <input type="number" min={1} value={form.usageLimit} onChange={(e) => setForm({ ...form, usageLimit: e.target.value === "" ? "" : Number(e.target.value) })} />
          </label>
          <label className="form-row">شروع<input type="datetime-local" value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} /></label>
          <label className="form-row">پایان<input type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} /></label>
          <label className="admin-check">
            <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} />
            فعال
          </label>
          {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد. دوباره تلاش کنید.")}</p> : null}
        </form>
      </AdminSheet>
    </section>
  );
}
