# syntax=docker/dockerfile:1.7
# Build from repository root:
#   docker build -f apps/api/Dockerfile -t magic-cottage-api .
# Deploy target (optional): --target runner

FROM node:22-bookworm-slim AS base
WORKDIR /app
# Default matches the root .npmrc mirror so local and Dokploy builds stay unchanged.
# CI passes --build-arg NPM_CONFIG_REGISTRY=https://registry.npmjs.org.
ARG NPM_CONFIG_REGISTRY=https://npm.magiccotage.ir
ENV npm_config_registry=${NPM_CONFIG_REGISTRY}

# --- Install all dependencies (compile + tooling) ---
FROM base AS deps
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
# Scoped install omits the web workspace. mkdir keeps nested node_modules
# (sharp, and anything npm does not hoist) copyable into later stages.
RUN --mount=type=cache,target=/root/.npm \
    npm ci -w @magic-cottage/api -w @magic-cottage/shared --include-workspace-root --ignore-scripts --prefer-offline \
    && mkdir -p apps/api/node_modules packages/shared/node_modules

# --- Build workspace packages ---
FROM deps AS build-shared
COPY packages/shared packages/shared
RUN npm run build -w @magic-cottage/shared

FROM build-shared AS build
COPY apps/api apps/api
# Prisma generate only; migrate runs at container start via DATABASE_URL.
ENV DATABASE_URL="postgresql://cottage:cottage@localhost:5432/magic_cottage"
RUN npm run build -w @magic-cottage/api

# --- Production node_modules only (no Nest/tsc dev stack) ---
# Manifests for every installed workspace must be present so
# `npm prune --omit=dev` can tell production deps from devDeps.
FROM base AS prod-deps
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
RUN npm prune --omit=dev

# --- Minimal runtime image ---
FROM base AS runner
ENV NODE_ENV=production

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/package.json ./package.json
COPY --from=prod-deps /app/package-lock.json ./package-lock.json
COPY --from=prod-deps /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=prod-deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=prod-deps /app/apps/api/package.json ./apps/api/package.json
COPY --from=prod-deps /app/apps/api/node_modules ./apps/api/node_modules

COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma
COPY --from=build /app/apps/api/prisma.config.ts ./apps/api/prisma.config.ts
COPY --from=build /app/apps/api/src/generated ./apps/api/src/generated

WORKDIR /app/apps/api
EXPOSE 3000
CMD ["npm", "run", "start"]
