# OAuth 2.0

Magic Cottage is an OAuth 2.0 authorization server so an external assistant can manage the shop with least privilege. The resource owner is a shop admin.

## Endpoints

| Purpose | Method and path |
| --- | --- |
| Authorization and consent | `GET` and `POST /oauth/authorize` |
| Token exchange and refresh | `POST /oauth/token` |
| Revocation | `POST /oauth/revoke` |
| Metadata | `GET /.well-known/oauth-authorization-server` |
| Protected resource metadata | `GET /.well-known/oauth-protected-resource` and `GET /.well-known/oauth-protected-resource/mcp` |
| Dynamic client registration | `POST /oauth/register` |
| Remote MCP | `POST /mcp` (stateless Streamable HTTP) |
| Client registration | `POST /api/admin/oauth/clients` (admin session) |

The API prefix `/api` does not apply to the protocol routes. Set `OAUTH_ISSUER` to the public origin of this server (for local development, `http://localhost:3000`). The shop proxies `/oauth/*`, `/.well-known/oauth-authorization-server`, `/.well-known/oauth-protected-resource` (including the `/mcp` suffix), and `/mcp` to the API.

No extra database migration is required. Dynamic clients use the existing `OauthClient` model (`secretHash` empty and `isConfidential` false for public PKCE clients).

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

The public catalog (`/api/products`, `/api/articles`) stays open and does not accept a bearer token as extra authority. Admin registration and revocation stay on the admin session. `POST /oauth/register` is the public Dynamic Client Registration endpoint (RFC 7591) used by remote MCP clients.

## Dynamic client registration

`POST /oauth/register` with `Content-Type: application/json`. The authorization server metadata advertises `registration_endpoint`.

Public PKCE clients send `token_endpoint_auth_method: "none"` (this is also the default when the field is omitted). Confidential clients send `client_secret_basic` or `client_secret_post` and receive `client_secret` once. Redirect URIs follow the same rules as admin registration: `https`, or `http` only for `localhost`, `127.0.0.1`, and `::1`. When `scope` is omitted the client may later request any shop scope; the admin still approves the scopes on the consent screen. Unknown scopes, unsupported grants, and non-`code` response types are rejected. Registration is rate limited per IP.

Dynamically registered clients use the same login and consent pages as admin-registered clients. The page shows the `client_name` and the Persian label for each requested scope.

## Protected resource and the resource parameter

`GET /.well-known/oauth-protected-resource` and `GET /.well-known/oauth-protected-resource/mcp` return:

```json
{
  "resource": "<issuer>/mcp",
  "authorization_servers": ["<issuer>"],
  "scopes_supported": ["articles:read", "articles:write", "products:read", "products:write", "orders:read", "orders:write", "store:manage"],
  "bearer_methods_supported": ["header"]
}
```

`/oauth/authorize` and `/oauth/token` accept an optional RFC 8707 `resource`. When it is present it must be the issuer or `<issuer>/mcp`. A mismatch returns `invalid_target` and does not consume an authorization code. Omitting `resource` keeps the previous behavior.

## Remote MCP

`POST <issuer>/mcp` is a stateless Streamable HTTP endpoint (JSON-RPC 2.0). `GET` and `DELETE` answer `405` once the caller has a valid access token; there is no server-side session. A missing or invalid bearer token on any of these methods returns `401` with:

```
WWW-Authenticate: Bearer resource_metadata="<issuer>/.well-known/oauth-protected-resource"
```

Tool calls without the tool's scope return `403` with `WWW-Authenticate: Bearer error="insufficient_scope", scope="<scope>", resource_metadata="<issuer>/.well-known/oauth-protected-resource"`. The tools call the same article, product, order, and settings operations as the admin API:

| Scope | Tools |
| --- | --- |
| `articles:read` | `list_articles`, `get_article` |
| `articles:write` | `create_article`, `update_article`, `delete_article` |
| `products:read` | `list_products`, `get_product`, `list_categories` |
| `products:write` | `create_product`, `update_product`, `delete_product` |
| `orders:read` | `list_orders`, `get_order` |
| `orders:write` | `update_order_status` |
| `store:manage` | `get_store_summary` |

`initialize`, `ping`, and `tools/list` need a valid token and do not require a particular scope. `tools/list` advertises every tool; calling one the token cannot use is what returns `403`. CORS on `/mcp` and `/.well-known/*` allows any origin and exposes `WWW-Authenticate`. The storefront origins keep credentialed CORS on the rest of the API.

OAuth write requests are stored in `OauthAuditLog` (product uploads, article writes, order and store updates, plus token issue, refresh, and revoke). The admin page lists recent entries. Token and authorize endpoints are rate limited per IP.

## Tests

```bash
npm test -w @magic-cottage/api
```

The suite covers the code + PKCE exchange, refresh rotation and reuse detection, revocation, scope checks on the admin APIs, dynamic client registration, protected-resource metadata, the `resource` parameter, and MCP `initialize` / `tools/list` / `tools/call` with scope checks. It needs `apps/api/.env` with `DATABASE_URL` and `JWT_SECRET`, and a migrated database.
