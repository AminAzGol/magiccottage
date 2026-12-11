# OAuth 2.0

Magic Cottage is an OAuth 2.0 authorization server so an external assistant can manage the shop with least privilege. The resource owner is a shop admin.

## Endpoints

| Purpose | Method and path |
| --- | --- |
| Authorization and consent | `GET` and `POST /oauth/authorize` |
| Token exchange and refresh | `POST /oauth/token` |
| Revocation | `POST /oauth/revoke` |
| Metadata | `GET /.well-known/oauth-authorization-server` |
| Client registration | `POST /api/admin/oauth/clients` (admin session) |

The API prefix `/api` does not apply to the protocol routes. Set `OAUTH_ISSUER` to the public origin of this server (for local development, `http://localhost:3000`). The shop also proxies `/oauth/*` and the metadata path to the API.

## Migrate and register

```bash
cd apps/api
npx prisma migrate deploy
npx prisma generate
```

Register a client in دفتر کلبه under «برنامه‌های متصل», or:

```bash
npx tsx scripts/register-oauth-client.ts \
  --name "Trello Guy" \
  --redirect "https://assistant.example/oauth/callback" \
  --scope articles:read --scope articles:write \
  --scope products:read --scope products:write \
  --scope orders:read --scope orders:write \
  --scope store:manage
```

`--public` creates a client with no secret. Confidential clients receive a `client_secret` once. Add `--revoke <client_id>` to disconnect a client and its tokens. The same revoke actions are on the admin page.

Redirect URIs are exact strings. `https` is required. `http` is accepted only for `localhost`, `127.0.0.1`, and `::1`. Wildcards, fragments, and userinfo are rejected.

## Authorization code + PKCE

1. Send the admin's browser to `/oauth/authorize` with `response_type=code`, `client_id`, `redirect_uri`, `scope`, `state`, `code_challenge`, and `code_challenge_method=S256`.
2. The admin signs in and approves the scopes shown on the consent screen.
3. The browser returns to the redirect URI with `code` and the same `state`.
4. `POST /oauth/token` as `application/x-www-form-urlencoded`:

```
grant_type=authorization_code
code=...
redirect_uri=...
client_id=...
client_secret=...
code_verifier=...
```

Public clients omit the secret. Confidential clients may also use HTTP Basic (`client_id:client_secret`).

The access token lives 30 minutes. Send it as `Authorization: Bearer <token>`. The refresh token lives 30 days. Refresh with `grant_type=refresh_token`. Each refresh rotates the refresh token. Presenting an old refresh token revokes that token family, including access tokens already issued from it.

`POST /oauth/revoke` with `token` and client authentication. Revoking a refresh token revokes the family. Revoking an access token leaves refresh intact. Unknown tokens still return 200.

## Scopes

`articles:read`, `articles:write`, `products:read`, `products:write`, `orders:read`, `orders:write`, `store:manage`.

Write does not include read. Request both when the assistant must list and change the same resource. A client can only be granted scopes that were registered for it, and only the scopes the admin approved.

Protected routes are the existing admin APIs:

- `/api/admin/articles` — articles
- `/api/admin/products` — products
- `/api/admin/orders` and `/api/admin/payment-audits` — orders
- `/api/admin/media` and `/api/admin/uploads` — media for a write scope the token already has
- `/api/admin/categories`, collections, tags, origins — read with `products:read` or `products:write`; changes need `store:manage`
- settings, shipping, promotions, notifications — `store:manage`

The public catalog (`/api/products`, `/api/articles`) stays open and does not accept a bearer token as extra authority. Client registration and revocation stay on the admin session only.

OAuth write requests are stored in `OauthAuditLog` (product uploads, article writes, order and store updates, plus token issue, refresh, and revoke). The admin page lists recent entries. Token and authorize endpoints are rate limited per IP.

## Tests

```bash
npm test -w @magic-cottage/api
```

The suite covers the code + PKCE exchange, refresh rotation and reuse detection, revocation, and scope checks on the admin APIs. It needs `apps/api/.env` with `DATABASE_URL` and `JWT_SECRET`, and a migrated database.
