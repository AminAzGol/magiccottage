"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  PAYMENT_AUDIT_STATUSES,
  PAYMENT_AUDIT_STATUS_LABELS,
  PAYMENT_PROVIDER_LABELS,
  formatJalali,
  formatNumberFa,
  formatToman,
  type PaymentAuditStatus,
} from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { AdminListBar } from "../../components/admin/AdminListBar";
import type { Paginated, PaymentAudit } from "../../lib/types";

export function AdminPaymentsPage() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ["admin", "payment-audits", page, status, query],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (status !== "all") params.set("status", status);
      if (query.trim()) params.set("q", query.trim());
      return api<Paginated<PaymentAudit>>(`/admin/payment-audits?${params}`);
    },
  });

  const pageCount = list.data?.pageCount ?? 1;

  return (
    <section className="admin-page admin-page--payments">
      <AdminListBar
        title="پرداخت‌ها"
        query={query}
        onQuery={(value) => {
          setQuery(value);
          setPage(1);
        }}
        searchPlaceholder="کد سفارش، موبایل، پیگیری یا خطا"
      >
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="all">همه وضعیت‌ها</option>
          {PAYMENT_AUDIT_STATUSES.map((item) => (
            <option key={item} value={item}>
              {PAYMENT_AUDIT_STATUS_LABELS[item]}
            </option>
          ))}
        </select>
      </AdminListBar>
      {list.isLoading ? <p className="admin-empty panel">در حال خواندن پرداخت‌ها…</p> : null}
      {list.isError ? <p className="admin-empty panel">خواندن پرداخت‌ها ممکن نشد.</p> : null}
      {!list.isLoading && (list.data?.items.length ?? 0) === 0 ? (
        <p className="admin-empty panel">پرداختی پیدا نشد.</p>
      ) : null}
      <div className="admin-cards admin-cards--rows">
        {(list.data?.items ?? []).map((row) => {
          const rowStatus = row.status as PaymentAuditStatus;
          return (
            <article key={row.id} className="admin-pay panel">
              <div className="admin-pay-head">
                <h2 className="admin-pay-code" dir="ltr">
                  {row.orderCode}
                </h2>
                <span
                  className={`admin-badge${row.status === "FAILED" || row.status === "CANCELLED" ? " is-off" : row.status === "PAID" ? " is-on" : ""}`}
                >
                  {PAYMENT_AUDIT_STATUS_LABELS[rowStatus] ?? row.status}
                </span>
                <span className="admin-pay-date">{formatJalali(row.createdAt)}</span>
                <span className="admin-pay-amount">{formatToman(row.amountToman)}</span>
              </div>
              <p className="admin-pay-meta">
                <span>{PAYMENT_PROVIDER_LABELS[row.provider] ?? row.provider}</span>
                <span dir="ltr">{row.phone}</span>
                {row.trackId ? (
                  <span>
                    پیگیری <span dir="ltr">{row.trackId}</span>
                  </span>
                ) : null}
                {row.providerResult != null ? <span>کد درگاه {formatNumberFa(row.providerResult)}</span> : null}
                {row.providerStatus != null ? <span>وضعیت {formatNumberFa(row.providerStatus)}</span> : null}
              </p>
              {row.error ? <p className="admin-pay-error">{row.error}</p> : null}
            </article>
          );
        })}
      </div>
      {pageCount > 1 ? (
        <nav className="pager" aria-label="صفحه‌بندی">
          <button type="button" className="pager-step" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>
            پیشین
          </button>
          <span className="pager-page is-current">
            {formatNumberFa(page)} / {formatNumberFa(pageCount)}
          </span>
          <button
            type="button"
            className="pager-step"
            disabled={page >= pageCount}
            onClick={() => setPage((current) => current + 1)}
          >
            بعدی
          </button>
        </nav>
      ) : null}
    </section>
  );
}
