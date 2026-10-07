"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { formatJalali, formatNumberFa, formatToman } from "@magic-cottage/shared";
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
  minSubtotalToman: number | null;
  maxUses: number | null;
  usedCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
};

const empty = {
  code: "",
  mode: "percent" as "percent" | "amount",
  percent: 10 as number | "",
  amountToman: 0,
  minSubtotalToman: 0,
  maxUses: "" as number | "",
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

function codeState(item: AdminDiscountCode, now = Date.now()) {
  if (!item.isActive) return { label: "غیرفعال", on: false };
  if (item.endsAt && new Date(item.endsAt).getTime() < now) return { label: "منقضی", on: false };
  if (item.maxUses != null && item.usedCount >= item.maxUses) return { label: "تمام‌شده", on: false };
  if (item.startsAt && new Date(item.startsAt).getTime() > now) return { label: "زمان‌بندی‌شده", on: false };
  return { label: "فعال", on: true };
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
    const usable = codeState(item).on;
    if (statusFilter === "active" && !usable) return false;
    if (statusFilter === "inactive" && usable) return false;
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
          minSubtotalToman: form.minSubtotalToman ? Number(form.minSubtotalToman) : null,
          maxUses: form.maxUses === "" ? null : Number(form.maxUses),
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
          <option value="active">قابل استفاده</option>
          <option value="inactive">غیرقابل استفاده</option>
        </select>
      </AdminListBar>
      {list.isError ? <p className="admin-error">{formatApiError(list.error, "فهرست خوانده نشد.")}</p> : null}
      {list.data && filtered.length === 0 ? <p className="admin-empty panel">کد تخفیفی پیدا نشد.</p> : null}
      <div className="admin-cards admin-cards--rows">
        {filtered.map((item) => {
          const state = codeState(item);
          return (
            <article key={item.id} className="admin-card admin-card--plain panel">
              <div className="admin-card-row">
                <h2 className="admin-card-title">
                  <bdi dir="ltr">{item.code}</bdi>
                </h2>
                <span className={`admin-badge${state.on ? " is-on" : " is-off"}`}>{state.label}</span>
              </div>
              <p className="admin-card-row">
                <strong>
                  {item.percent ? `${formatNumberFa(item.percent)}٪` : item.amountToman ? formatToman(item.amountToman) : "—"}
                </strong>
                <span>
                  {item.minSubtotalToman ? `خرید از ${formatToman(item.minSubtotalToman)}` : "بدون حداقل خرید"}
                </span>
              </p>
              <p className="admin-card-row">
                <span>
                  استفاده: {formatNumberFa(item.usedCount)}
                  {item.maxUses != null ? ` از ${formatNumberFa(item.maxUses)}` : " (بی‌سقف)"}
                </span>
              </p>
              <p className="admin-card-row">
                {item.startsAt ? formatJalali(item.startsAt) : "بدون شروع"}
                {" تا "}
                {item.endsAt ? formatJalali(item.endsAt) : "باز"}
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
                      minSubtotalToman: item.minSubtotalToman ?? 0,
                      maxUses: item.maxUses ?? "",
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
                    if (!confirm("این کد تخفیف حذف شود؟ سفارش‌های قبلی مبلغ تخفیفشان را نگه می‌دارند.")) return;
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
              autoComplete="off"
              spellCheck={false}
              placeholder="YALDA1405"
              value={form.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            />
            <small className="field-hint">حروف لاتین، عدد، خط تیره و زیرخط؛ بزرگ و کوچک یکی است.</small>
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
            <label className="form-row">
              درصد
              <input type="number" min={1} max={90} value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value === "" ? "" : Number(e.target.value) })} />
            </label>
          ) : (
            <MoneyField label="مبلغ تخفیف" value={form.amountToman} onChange={(amountToman) => setForm({ ...form, amountToman })} />
          )}
          <MoneyField
            label="حداقل خرید (اختیاری)"
            value={form.minSubtotalToman}
            onChange={(minSubtotalToman) => setForm({ ...form, minSubtotalToman })}
          />
          <label className="form-row">
            سقف استفاده (اختیاری)
            <input
              type="number"
              min={1}
              placeholder="بی‌سقف"
              value={form.maxUses}
              onChange={(e) => setForm({ ...form, maxUses: e.target.value === "" ? "" : Number(e.target.value) })}
            />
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
