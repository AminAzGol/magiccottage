# کلبه جادویی

فروشگاه فارسی راست‌به‌چپ برای کالاهای گرم و جادویی کلبه: چای، کاکائو، ماگ، شمع، مربا و گیاهان خشک. هر کالا روی کارت پوستی تزئینی نمایش داده می‌شود. پرداخت آنلاین نیست؛ سفارش ثبت می‌شود و فروشگاه برای هماهنگی تماس می‌گیرد.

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

## ساختار

- `apps/web` — Next.js (App Router)
- `apps/api` — NestJS + Prisma + Postgres
- `packages/shared` — طرح‌های Zod، قالب تومان و فهرست استان‌ها
- `design-reference/` — کارت پوستی اصلی
