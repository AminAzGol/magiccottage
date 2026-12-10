# Build from repository root:
#   docker build -f apps/web/Dockerfile -t magic-cottage-web .
FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV npm_config_registry=https://npm.magiccotage.ir

FROM base AS deps
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci

FROM deps AS build
COPY packages/shared packages/shared
COPY apps/web apps/web
ARG API_ORIGIN=http://localhost:3000
ENV API_ORIGIN=$API_ORIGIN
RUN npm run build:web

FROM base AS runner
ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci --omit=dev

COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/web/.next apps/web/.next
COPY --from=build /app/apps/web/public apps/web/public

WORKDIR /app/apps/web
EXPOSE 5173
ENV PORT=5173
CMD ["npm", "run", "start"]