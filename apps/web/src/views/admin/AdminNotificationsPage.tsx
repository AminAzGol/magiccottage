"use client";

import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ADMIN_NOTIFICATION_KIND_LABELS,
  ADMIN_NOTIFICATION_MAX_PHONES,
  formatIranianMobile,
  formatJalali,
  formatNumberFa,
  normalizeIranianMobile,
  sanitizePhoneInput,
} from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";
import type { AdminNotification } from "../../lib/types";

function formatRunAt(value: string) {
  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

export function AdminNotificationsPage() {
  const client = useQueryClient();
  const list = useQuery({
    queryKey: ["admin", "notifications"],
    queryFn: () => api<AdminNotification[]>("/admin/notifications"),
  });
  const digest = list.data?.find((row) => row.kind === "ORDER_DIGEST");

  const [intervalHours, setIntervalHours] = useState(12);
  const [isActive, setIsActive] = useState(true);
  const [phones, setPhones] = useState<string[]>([]);
  const [draftPhone, setDraftPhone] = useState("");
  const [phoneError, setPhoneError] = useState("");

  useEffect(() => {
    if (!digest) return;
    setIntervalHours(digest.intervalHours);
    setIsActive(digest.isActive);
    setPhones(digest.phones.map((item) => item.phone));
  }, [digest]);

  const save = useMutation({
    mutationFn: () =>
      api<AdminNotification>("/admin/notifications/ORDER_DIGEST", {
        method: "PATCH",
        body: JSON.stringify({ intervalHours: Number(intervalHours), isActive, phones }),
      }),
    onSuccess: (saved) => {
      client.setQueryData<AdminNotification[]>(["admin", "notifications"], (prev) => {
        const rows = prev ?? [];
        return [...rows.filter((row) => row.kind !== saved.kind), saved];
      });
    },
  });

  function addPhone() {
    setPhoneError("");
    const phone = normalizeIranianMobile(draftPhone);
    if (!phone) {
      setPhoneError("شماره موبایل را با ۰۹ وارد کنید");
      return;
    }
    if (phones.includes(phone)) {
      setPhoneError("این شماره از قبل در فهرست است");
      return;
    }
    if (phones.length >= ADMIN_NOTIFICATION_MAX_PHONES) {
      setPhoneError(`حداکثر ${formatNumberFa(ADMIN_NOTIFICATION_MAX_PHONES)} شماره`);
      return;
    }
    setPhones((current) => [...current, phone]);
    setDraftPhone("");
  }

  return (
    <section className="admin-page">
      <h1>اعلان‌ها</h1>
      {list.isLoading ? <p className="admin-empty panel">در حال خواندن اعلان‌ها…</p> : null}
      {list.isError ? <p className="admin-empty panel">خواندن اعلان‌ها ممکن نشد.</p> : null}
      {digest ? (
        <article className="admin-card admin-card--plain panel">
          <div className="admin-card-row">
            <h2 className="admin-card-title">{ADMIN_NOTIFICATION_KIND_LABELS.ORDER_DIGEST}</h2>
            <span className={`admin-badge${isActive ? " is-on" : " is-off"}`}>{isActive ? "فعال" : "غیرفعال"}</span>
          </div>
          <p className="field-hint">
            اگر در بازه انتخابی سفارش تازه‌ای ثبت شود یا سفارشی لغو شود، به این شماره‌ها پیامک می‌رود. سفارش‌هایی که
            یک‌بار در این اعلان آمده‌اند دوباره شمرده نمی‌شوند. بدون سفارش تازه یا لغو، پیامک فرستاده نمی‌شود.
          </p>
          <p className="field-hint">
            آخرین اجرا: {digest.lastRunAt ? formatRunAt(digest.lastRunAt) : "هنوز اجرا نشده"}
            {digest.updatedAt ? ` · به‌روزرسانی ${formatJalali(digest.updatedAt)}` : null}
          </p>
          <form
            className="admin-form"
            onSubmit={(event) => {
              event.preventDefault();
              save.mutate();
            }}
          >
            <label className="admin-check">
              <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} />
              ارسال این اعلان
            </label>
            <label className="admin-field">
              بازه به ساعت
              <input
                type="number"
                min={1}
                max={720}
                value={intervalHours}
                onChange={(event) => setIntervalHours(Number(event.target.value))}
              />
            </label>
            <div className="admin-field">
              شماره‌های مدیر
              <div className="admin-notify-phones">
                {phones.length === 0 ? <p className="field-hint">هنوز شماره‌ای ثبت نشده.</p> : null}
                {phones.map((phone) => (
                  <div key={phone} className="admin-notify-phone">
                    <span dir="ltr">{formatIranianMobile(phone)}</span>
                    <button
                      type="button"
                      className="is-danger"
                      onClick={() => setPhones((current) => current.filter((item) => item !== phone))}
                    >
                      حذف
                    </button>
                  </div>
                ))}
              </div>
              {phones.length < ADMIN_NOTIFICATION_MAX_PHONES ? (
                <div className="admin-notify-add">
                  <input
                    dir="ltr"
                    inputMode="tel"
                    placeholder="0912…"
                    value={draftPhone}
                    onChange={(event) => {
                      setDraftPhone(sanitizePhoneInput(event.target.value));
                      setPhoneError("");
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addPhone();
                      }
                    }}
                  />
                  <button type="button" onClick={addPhone}>
                    افزودن شماره
                  </button>
                </div>
              ) : (
                <p className="field-hint">حداکثر {formatNumberFa(ADMIN_NOTIFICATION_MAX_PHONES)} شماره.</p>
              )}
              {phoneError ? <p className="admin-error">{phoneError}</p> : null}
            </div>
            {save.isError ? <p className="admin-error">{formatApiError(save.error, "ذخیره نشد. دوباره تلاش کنید.")}</p> : null}
            <div className="admin-card-actions">
              <button type="submit" disabled={save.isPending}>
                {save.isPending ? "در حال ذخیره…" : "ذخیره اعلان"}
              </button>
            </div>
          </form>
        </article>
      ) : null}
    </section>
  );
}
