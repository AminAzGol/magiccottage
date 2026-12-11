# syntax=docker/dockerfile:1.7
# Build from repository root:
#   docker build -f apps/web/Dockerfile -t magic-cottage-web .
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
# Next.js inlines NEXT_PUBLIC_* and reads API_ORIGIN while compiling rewrites.
ARG API_ORIGIN=http://localhost:3000
ARG NEXT_PUBLIC_SITE_URL
ARG NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
ARG NEXT_PUBLIC_POSTHOG_HOST
ENV API_ORIGIN=$API_ORIGIN
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL
ENV NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN=$NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
ENV NEXT_PUBLIC_POSTHOG_HOST=$NEXT_PUBLIC_POSTHOG_HOST
RUN --mount=type=cache,target=/app/apps/web/.next/cache \
    npm run build -w @magic-cottage/web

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
# next start loads images.remotePatterns from this file. Redirects and rewrites
# are baked into .next at build time, but the image optimizer is not. Without
# the config, /_next/image answers 400 "url" parameter is not allowed.
COPY --from=build /app/apps/web/next.config.ts ./apps/web/next.config.ts

WORKDIR /app/apps/web
EXPOSE 5173
CMD ["npm", "run", "start"]
