"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  SMS_AUDIT_STATUSES,
  SMS_AUDIT_STATUS_LABELS,
  formatJalali,
  formatNumberFa,
  type SmsAuditStatus,
} from "@magic-cottage/shared";
import { api } from "../../lib/api";
import { AdminListBar } from "../../components/admin/AdminListBar";
import type { Paginated, SmsAudit } from "../../lib/types";

export function AdminSmsPage() {
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const list = useQuery({
    queryKey: ["admin", "sms-audits", page, status, query],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: "20" });
      if (status !== "all") params.set("status", status);
      if (query.trim()) params.set("q", query.trim());
      return api<Paginated<SmsAudit>>(`/admin/sms-audits?${params}`);
    },
  });

  const pageCount = list.data?.pageCount ?? 1;

  return (
    <section className="admin-page">
      <AdminListBar
        title="پیامک‌ها"
        query={query}
        onQuery={(value) => {
          setQuery(value);
          setPage(1);
        }}
        searchPlaceholder="شماره، خطا یا کلید"
      >
        <select
          value={status}
          onChange={(event) => {
            setStatus(event.target.value);
            setPage(1);
          }}
        >
          <option value="all">همه وضعیت‌ها</option>
          {SMS_AUDIT_STATUSES.map((item) => (
            <option key={item} value={item}>
              {SMS_AUDIT_STATUS_LABELS[item]}
            </option>
          ))}
        </select>
      </AdminListBar>
      {list.isLoading ? <p className="admin-empty panel">در حال خواندن پیامک‌ها…</p> : null}
      {list.isError ? <p className="admin-empty panel">خواندن پیامک‌ها ممکن نشد.</p> : null}
      {!list.isLoading && (list.data?.items.length ?? 0) === 0 ? (
        <p className="admin-empty panel">پیامکی پیدا نشد.</p>
      ) : null}
      <div className="admin-cards admin-cards--sms">
        {(list.data?.items ?? []).map((row) => {
          const rowStatus = row.status as SmsAuditStatus;
          return (
            <article key={row.id} className="admin-sms panel">
              <h2 className="admin-sms-phone" dir="ltr">
                {row.receptor}
              </h2>
              <span className={`admin-badge${row.status === "FAILED" ? " is-off" : row.status === "SENT" ? " is-on" : ""}`}>
                {SMS_AUDIT_STATUS_LABELS[rowStatus] ?? row.status}
              </span>
              <span className="admin-sms-date">{formatJalali(row.createdAt)}</span>
              <span className="admin-sms-tries">تلاش {formatNumberFa(row.retryCount)}</span>
              {row.error ? (
                <p className="admin-sms-error">{row.error}</p>
              ) : (
                <p className="admin-sms-message">{row.message}</p>
              )}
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
