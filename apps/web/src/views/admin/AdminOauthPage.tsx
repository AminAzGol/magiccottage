"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { OAUTH_SCOPES } from "@magic-cottage/shared";
import { api, formatApiError } from "../../lib/api";

type OauthClient = {
  id: string;
  clientId: string;
  name: string;
  redirectUris: string[];
  grantTypes: string[];
  scopes: string[];
  isConfidential: boolean;
  revokedAt: string | null;
  createdAt: string;
  clientSecret?: string | null;
};

type OauthGrant = {
  familyId: string;
  clientId: string;
  clientName: string;
  username: string;
  scopes: string[];
  createdAt: string;
  accessExpiresAt: string;
  refreshExpiresAt: string | null;
};

type OauthAudit = {
  id: string;
  clientId: string | null;
  action: string;
  method: string;
  path: string;
  statusCode: number | null;
  createdAt: string;
};

function formatWhen(value: string) {
  return new Intl.DateTimeFormat("fa-IR", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(value));
}

function scopeTitle(id: string) {
  return OAUTH_SCOPES.find((scope) => scope.id === id)?.title ?? id;
}

export function AdminOauthPage() {
  const queryClient = useQueryClient();
  const clients = useQuery({ queryKey: ["admin", "oauth", "clients"], queryFn: () => api<OauthClient[]>("/admin/oauth/clients") });
  const grants = useQuery({ queryKey: ["admin", "oauth", "grants"], queryFn: () => api<OauthGrant[]>("/admin/oauth/grants") });
  const audits = useQuery({ queryKey: ["admin", "oauth", "audits"], queryFn: () => api<OauthAudit[]>("/admin/oauth/audits?limit=20") });
  const [name, setName] = useState("");
  const [redirects, setRedirects] = useState("");
  const [scopes, setScopes] = useState<string[]>([]);
  const [isConfidential, setIsConfidential] = useState(true);
  const [created, setCreated] = useState<OauthClient | null>(null);
  const [copied, setCopied] = useState("");

  const save = useMutation({
    mutationFn: () =>
      api<OauthClient>("/admin/oauth/clients", {
        method: "POST",
        body: JSON.stringify({
          name,
          redirectUris: redirects.split(/\n+/).map((item) => item.trim()).filter(Boolean),
          scopes,
          grantTypes: ["authorization_code", "refresh_token"],
          isConfidential,
        }),
      }),
    onSuccess: (client) => {
      setCreated(client);
      setName("");
      setRedirects("");
      setScopes([]);
      queryClient.invalidateQueries({ queryKey: ["admin", "oauth", "clients"] });
    },
  });

  const revokeClient = useMutation({
    mutationFn: (id: string) => api(`/admin/oauth/clients/${id}/revoke`, { method: "POST" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["admin", "oauth"] });
    },
  });

  const revokeGrant = useMutation({
    mutationFn: (familyId: string) => api(`/admin/oauth/grants/${familyId}/revoke`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "oauth", "grants"] }),
  });

  async function copy(label: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      setCopied("");
    }
  }

  return (
    <section className="admin-page">
      <h1>برنامه‌های متصل</h1>
      <p>
        یک برنامه مثل دستیار خارجی با OAuth وصل می‌شود. رمز فقط همین‌جا و یک‌بار نشان داده می‌شود. دسترسی‌ها را همان موقع محدود کنید.
      </p>

      {created ? (
        <article className="admin-card panel">
          <div className="admin-card-body admin-oauth-secret">
            <h2 className="admin-card-title">رمز {created.name} را ذخیره کنید</h2>
            <p>این رمز دوباره نشان داده نمی‌شود.</p>
            <p>شناسه <code className="admin-mono" dir="ltr">{created.clientId}</code></p>
            {created.clientSecret ? (
              <p>رمز <code className="admin-mono" dir="ltr">{created.clientSecret}</code></p>
            ) : (
              <p>این برنامه عمومی است و رمز ندارد. فقط PKCE کافی است.</p>
            )}
            <div className="admin-card-actions">
              <button type="button" onClick={() => copy("id", created.clientId)}>{copied === "id" ? "کپی شد" : "کپی شناسه"}</button>
              {created.clientSecret ? (
                <button type="button" onClick={() => copy("secret", created.clientSecret ?? "")}>{copied === "secret" ? "کپی شد" : "کپی رمز"}</button>
              ) : null}
            </div>
          </div>
        </article>
      ) : null}

      <form
        className="admin-form panel"
        onSubmit={(event) => {
          event.preventDefault();
          save.mutate();
        }}
      >
        <label className="form-row">
          نام برنامه
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <label className="form-row form-row--wide">
          نشانی‌های بازگشت
          <textarea
            dir="ltr"
            rows={3}
            value={redirects}
            placeholder={"https://assistant.example/oauth/callback\nhttp://127.0.0.1:8787/oauth/callback"}
            onChange={(event) => setRedirects(event.target.value)}
            required
          />
        </label>
        <div className="admin-scope-grid">
          {OAUTH_SCOPES.map((scope) => (
            <label key={scope.id} className="admin-scope-option">
              <input
                type="checkbox"
                checked={scopes.includes(scope.id)}
                onChange={(event) => {
                  setScopes((current) =>
                    event.target.checked ? [...current, scope.id] : current.filter((item) => item !== scope.id),
                  );
                }}
              />
              <span>{scope.title}</span>
              <small>{scope.description}</small>
            </label>
          ))}
        </div>
        <label className="admin-check">
          <input type="checkbox" checked={isConfidential} onChange={(event) => setIsConfidential(event.target.checked)} />
          برنامه محرمانه با رمز (برای سرور). اگر بردارید، فقط PKCE و بدون رمز است.
        </label>
        {save.isError ? <p className="admin-error">{formatApiError(save.error, "ثبت برنامه نشد.")}</p> : null}
        <button className="wax-seal" type="submit" disabled={save.isPending || scopes.length === 0}>
          ثبت برنامه
        </button>
      </form>

      <h2 className="admin-section-title">برنامه‌ها</h2>
      {(clients.data ?? []).length === 0 ? <p className="admin-empty panel">هنوز برنامه‌ای وصل نشده است.</p> : null}
      <div className="admin-cards admin-cards--rows">
        {(clients.data ?? []).map((client) => (
          <article key={client.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-row">
              <h2 className="admin-card-title">{client.name}</h2>
              <span className={`admin-badge${client.revokedAt ? " is-off" : " is-on"}`}>{client.revokedAt ? "قطع‌شده" : "فعال"}</span>
            </div>
            <div className="admin-card-body">
              <code className="admin-mono" dir="ltr">{client.clientId}</code>
              <div className="admin-card-meta">
                {client.scopes.map((scope) => (
                  <span key={scope} className="admin-badge">{scopeTitle(scope)}</span>
                ))}
              </div>
              {client.redirectUris.map((uri) => (
                <span key={uri} className="admin-mono" dir="ltr">{uri}</span>
              ))}
              {!client.revokedAt ? (
                <div className="admin-card-actions">
                  <button
                    type="button"
                    className="is-danger"
                    onClick={() => {
                      if (!confirm(`«${client.name}» قطع شود؟ توکن‌هایش هم باطل می‌شوند.`)) return;
                      revokeClient.mutate(client.id);
                    }}
                  >
                    قطع دسترسی
                  </button>
                </div>
              ) : null}
            </div>
          </article>
        ))}
      </div>

      <h2 className="admin-section-title">دسترسی‌های فعال</h2>
      {(grants.data ?? []).length === 0 ? <p className="admin-empty panel">دسترسی فعالی نیست.</p> : null}
      <div className="admin-cards admin-cards--rows">
        {(grants.data ?? []).map((grant) => (
          <article key={grant.familyId} className="admin-card admin-card--plain panel">
            <div className="admin-card-row">
              <h2 className="admin-card-title">{grant.clientName}</h2>
              <span className="admin-badge">{grant.username}</span>
            </div>
            <div className="admin-card-body">
              <p>{formatWhen(grant.createdAt)}</p>
              <div className="admin-card-meta">
                {grant.scopes.map((scope) => (
                  <span key={scope} className="admin-badge">{scopeTitle(scope)}</span>
                ))}
              </div>
              <div className="admin-card-actions">
                <button
                  type="button"
                  className="is-danger"
                  onClick={() => {
                    if (!confirm("این دسترسی باطل شود؟")) return;
                    revokeGrant.mutate(grant.familyId);
                  }}
                >
                  باطل کردن
                </button>
              </div>
            </div>
          </article>
        ))}
      </div>

      <h2 className="admin-section-title">گزارش کارها</h2>
      {(audits.data ?? []).length === 0 ? <p className="admin-empty panel">هنوز گزارشی ثبت نشده است.</p> : null}
      <div className="admin-cards admin-cards--rows">
        {(audits.data ?? []).map((audit) => (
          <article key={audit.id} className="admin-card admin-card--plain panel">
            <div className="admin-card-row">
              <h2 className="admin-card-title">{audit.action}</h2>
              <span className="admin-badge" dir="ltr">{audit.method}</span>
            </div>
            <div className="admin-card-body">
              <span className="admin-mono" dir="ltr">{audit.path}</span>
              <p>{formatWhen(audit.createdAt)}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
