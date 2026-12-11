# syntax=docker/dockerfile:1.7
# Build from repository root:
#   docker build -f apps/web/Dockerfile -t magic-cottage-web .
# Deploy target (optional): --target runner

FROM node:22-bookworm-slim AS base
WORKDIR /app

# --- Install all dependencies (compile + tooling) ---
FROM base AS deps
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
# Scoped install omits the api workspace. mkdir keeps nested node_modules
# copyable into later stages when npm does not hoist a package.
RUN --mount=type=cache,target=/root/.npm \
    npm ci -w @magic-cottage/web -w @magic-cottage/shared --include-workspace-root --ignore-scripts --prefer-offline \
    && mkdir -p apps/web/node_modules packages/shared/node_modules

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
# Manifests for every installed workspace must be present so
# `npm prune --omit=dev` can tell production deps from devDeps.
FROM base AS prod-deps
COPY package.json package-lock.json .npmrc ./
COPY packages/shared/package.json packages/shared/
COPY apps/web/package.json apps/web/
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/web/node_modules ./apps/web/node_modules
COPY --from=deps /app/packages/shared/node_modules ./packages/shared/node_modules
RUN npm prune --omit=dev

# --- Minimal runtime image ---
FROM base AS runner
ENV NODE_ENV=production
ENV PORT=5173

COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=prod-deps /app/package.json ./package.json
COPY --from=prod-deps /app/package-lock.json ./package-lock.json
COPY --from=prod-deps /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=prod-deps /app/packages/shared/node_modules ./packages/shared/node_modules
COPY --from=prod-deps /app/apps/web/package.json ./apps/web/package.json
COPY --from=prod-deps /app/apps/web/node_modules ./apps/web/node_modules

COPY --from=build /app/packages/shared/dist ./packages/shared/dist
COPY --from=build /app/apps/web/.next ./apps/web/.next
COPY --from=build /app/apps/web/public ./apps/web/public

WORKDIR /app/apps/web
EXPOSE 5173
CMD ["npm", "run", "start"]
