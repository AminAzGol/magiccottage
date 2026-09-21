---
name: admin-browser
description: >-
  Drive Magic Cottage admin in the Cursor browser: login, JWT sessionStorage
  bypass, desk routes, and common waits. Use when verifying admin UI, opening
  /admin pages, testing دفتر کلبه, product/collection editors, or when login
  redirects, empty lists, or 401s block browser checks.
---

# Admin browser

Use `cursor-ide-browser` for Magic Cottage admin. Load this skill before navigating `/admin`.

Local shop: `http://localhost:5173`  
Admin login: `http://localhost:5173/admin/login`  
API via Next: `http://localhost:5173/api/...` (proxied to Nest)

## Browser tool order

1. `browser_tabs` list. If a tab exists, `browser_lock` `{ action: "lock" }` first.
2. Else `browser_navigate` → then lock.
3. `browser_snapshot` for refs. Click/fill by **exact accessible name**.
4. Unlock only when **all** browser work for the turn is done.

Do not use CDP `Input.*` or cookie/storage CDP methods. `Runtime.evaluate` is allowed.

## Auth

Desk routes (`/admin` except `/admin/login`) render nothing until `sessionStorage["cottage-admin-token"]` is set. Then `AdminLayout` / `AdminUiGate` allow the page. `/api/admin/*` still needs a **valid JWT** (`Authorization: Bearer`). A fake token passes the blank-gate but every admin fetch 401s.

Token is **sessionStorage**, not cookies. A new browser tab starts logged out.

### Credentials

Read `ADMIN_USERNAME` and `ADMIN_PASSWORD` from `apps/api/.env`. Do not paste secrets into chat, commits, or this file.

Seed defaults (only if `.env` has no overrides): username `admin`, password from `apps/api/.env.example`.

### Path A — form (real user)

1. Navigate to `/admin/login`.
2. Username field is prefilled `admin`. Fill password (`گذرواژه`). Snapshot does not show password values.
3. Click `ورود`. Wait ~2s and snapshot.
4. Success URL is `/admin` (heading `آمار کلبه`). Failure text: `ورود ناموفق بود`.

### Path B — inject a real token (preferred for verification)

Skips the form. Still authenticates against the API.

Via `browser_cdp` `Runtime.evaluate` `returnByValue: true`:

```js
(async () => {
  const username = /* from apps/api/.env */;
  const password = /* from apps/api/.env */;
  const res = await fetch("/api/admin/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok || !data.token) throw new Error(data.message || "login failed");
  sessionStorage.setItem("cottage-admin-token", data.token);
  return { ok: true };
})()
```

Then `browser_navigate` to the desk URL you need (e.g. `/admin/products`).

If already on a desk URL that flashed login, inject then navigate again (or `location.reload()`).

### Logout

UI `خروج` clears the token and goes to `/admin/login`.

## Navigate the desk

Do **not** open the hamburger unless you need the drawer. Prefer `browser_navigate`:

| Area | URL |
|------|-----|
| Stats | `/admin` |
| Products list | `/admin/products` |
| New product | `/admin/products/new` |
| Edit product | `/admin/products/{id}` |
| Duplicate product | `/admin/products/new?from={id}` |
| Shelves | `/admin/categories` |
| Collections | `/admin/collections` |
| Articles | `/admin/articles`, `/admin/articles/new`, `/admin/articles/{id}` |
| Media, promos, tags, shipping, orders, payments, SMS, notifications | `/admin/media` … `/admin/notifications` |
| Shop (public) | `/` |

Drawer labels if needed: منو → کالاها, قفسه‌ها, مجموعه‌ها, مقالات, …

`/admin/ui` is a separate gated gallery, not the desk.

## Waits and traps

- **React Query**: lists often snapshot as `کالایی پیدا نشد` / empty filters before data arrives. Wait 2s and snapshot again.
- **Comboboxes** (shelf, collection, labels): options exist only while the field is focused (`aria-expanded`). Click or type in `انتخاب قفسه` / `انتخاب مجموعه`; do not expect an always-visible second list.
- **Product save** uses form id + header `ذخیره` / `افزودن`.
- After `کالای تازه`, URL should be `/admin/products/new`. If the list is still showing, navigate directly.

## After login checklist

- [ ] URL under `/admin` and not `/admin/login`
- [ ] Top bar shows `دفتر کلبه` and `خروج`
- [ ] Target page has real data (not a flash empty state)
- [ ] API mutations did not leave a `notice` / `ورود ناموفق بود`
