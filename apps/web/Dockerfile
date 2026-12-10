# Build from repository root:
#   docker build -f apps/web/Dockerfile -t magic-cottage-web .
# Deploy target (optional): --target runner

FROM node:22-bookworm-slim AS base
WORKDIR /app
ENV npm_config_registry=https://npm.magiccotage.ir

# --- Install all dependencies (compile + tooling) ---
FROM base AS deps
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci

# --- Build workspace packages ---
FROM deps AS build-shared
COPY packages/shared packages/shared
RUN npm run build -w @magic-cottage/shared

FROM build-shared AS build
COPY apps/web apps/web
ARG API_ORIGIN=http://localhost:3000
ENV API_ORIGIN=$API_ORIGIN
RUN npm run build -w @magic-cottage/web

# --- Production node_modules only ---
FROM base AS prod-deps
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
COPY apps/api/package.json apps/api/
RUN npm ci --omit=dev

# --- Minimal runtime image ---
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=5173

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/package.json ./package.json
COPY --from=prod-deps /app/package-lock.json ./package-lock.json
COPY --from=prod-deps /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=prod-deps /app/apps/web/package.json ./apps/web/package.json
COPY --from=prod-deps /app/apps/api/package.json ./apps/api/package.json

COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/apps/web/.next ./apps/web/.next
COPY --from=build /app/apps/web/public ./apps/web/public

WORKDIR /app/apps/web
EXPOSE 5173
CMD ["npm", "run", "start"]