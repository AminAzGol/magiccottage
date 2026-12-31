# Voice training and game version one

Two separate applications live in this repository. They are independent apps that share matching and trained variants.

| App | Folder | Port | Start |
| --- | --- | --- | --- |
| Voice training | `voice-training/` | 8787 | `cd voice-training && npm install && npm start` |
| Game version one | `game-version-one/` | 8788 | `cd game-version-one && npm install && npm start` |

- Voice training: [http://localhost:8787](http://localhost:8787) — spell selection, batch variant capture, review and remove, Save to the variant index. No game scene.
- Game version one: [http://localhost:8788](http://localhost:8788) — full-screen mobile third-person view of Mira Vale's storeroom, one puzzle using Lumos, Wingardium Leviosa, and Alohomora, right-side joystick and left-side hold-to-cast. No training UI.

Shared matching library: `spell-matching/`  
Shared trained variants: `data/trained-variants.json`

Both servers read `DEEPGRAM_API_KEY` on the server only. Do not commit `.env`.

The old combined page in `spell-voice-v1/` is retired. Use the two apps above.

# کلبه جادویی

فروشگاه فارسی راست‌به‌چپ برای کالاهای جادویی کلبه: هری‌ پاتر، هالویین، کریسمس، اکسوری و سرامیک. هر کالا روی کارت پوستی تزئینی نمایش داده می‌شود. سفارش با پرداخت آنلاین ثبت می‌شود.

## پیش‌نیاز

- Node **22.23.2** (در `.nvmrc`)
- Docker و `docker-compose` 1.x برای Postgres 17

```bash
export NVM_DIR="$HOME/.nvm"
. "$NVM_DIR/nvm.sh"
nvm use
```

## راه‌اندازی

```bash
npm install
npm run db:up
npm run build -w @magic-cottage/shared
cd apps/api && npx prisma migrate dev --name init && npx prisma generate && npm run prisma:seed
```

در دو ترمینال:

```bash
npm run dev:api
npm run dev:web
```

- فروشگاه: http://localhost:5173
- API: http://localhost:3000/api
- ورود مدیر: http://localhost:5173/admin/login  
  نام کاربری `admin` / گذرواژه `cottage123`

## OAuth برای دستیار خارجی

سرور مجوز روی همان API است: `/oauth/authorize`، `/oauth/token`، `/oauth/revoke`، ثبت پویای کلاینت `POST /oauth/register`، فرادادهٔ `/.well-known/oauth-authorization-server` و `/.well-known/oauth-protected-resource`. جریان، Authorization Code با PKCE اجباری (`S256`) و پارامتر `state` است. توکن دسترسی ۳۰ دقیقه و توکن تازه‌سازی ۳۰ روز است؛ با هر تازه‌سازی توکن قبلی می‌چرخد و استفادهٔ دوباره کل خانواده را باطل می‌کند.

اتصال MCP از راه Streamable HTTP روی `<OAUTH_ISSUER>/mcp` است و همان توکن دسترسی را با دامنهٔ هر ابزار می‌سنجد. جزئیات در `docs/oauth.md`.

```bash
cd apps/api && npx prisma migrate deploy && npx prisma generate
```

ثبت برنامه از دفتر کلبه، مسیر «برنامه‌های متصل»، یا از خط فرمان:

```bash
cd apps/api && npx tsx scripts/register-oauth-client.ts \
  --name "Trello Guy" \
  --redirect "http://127.0.0.1:8787/oauth/callback" \
  --scope articles:write --scope products:read --scope products:write
```

نشانی بازگشت باید دقیقاً همان رشتهٔ ثبت‌شده باشد: `https`، و `http` فقط برای `localhost` و `127.0.0.1`. جزئیات دامنه و آزمایش در `docs/oauth.md`.

```bash
npm test -w @magic-cottage/api
```

## ساختار

- `apps/web` — Next.js (App Router)
- `apps/api` — NestJS + Prisma + Postgres
- `packages/shared` — طرح‌های Zod، قالب تومان و فهرست استان‌ها
- `design-reference/` — کارت پوستی اصلی
