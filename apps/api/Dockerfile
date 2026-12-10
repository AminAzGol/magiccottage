# Build from repository root:
#   docker build -f apps/api/Dockerfile -t magic-cottage-api .
FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV npm_config_registry=https://npm.magiccotage.ir

FROM base AS deps
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci

FROM deps AS build
COPY packages/shared packages/shared
COPY apps/api apps/api
# Prisma generate only; migrate runs at container start via DATABASE_URL.
ENV DATABASE_URL="postgresql://cottage:cottage@localhost:5432/magic_cottage"
RUN npm run build:api

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev && npm install --no-save prisma@7.10.0

COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
COPY --from=build /app/apps/api/prisma apps/api/prisma
COPY --from=build /app/apps/api/prisma.config.ts apps/api/prisma.config.ts
COPY --from=build /app/apps/api/src/generated apps/api/src/generated

WORKDIR /app/apps/api
EXPOSE 3000
CMD ["npm", "run", "start"]