# syntax=docker/dockerfile:1

# Override to pull from a mirror, e.g. public.ecr.aws/docker/library/node:22-alpine
ARG NODE_IMAGE=node:22-alpine

# ---- Build: install everything, test-free build of web app and server ----
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY packages/scrapers/package.json packages/scrapers/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci --no-audit --no-fund
COPY . .
ARG RATECALL_VERSION
ARG RATECALL_BUILD_NUMBER=docker
ARG RATECALL_COMMIT=unknown
ENV RATECALL_VERSION=${RATECALL_VERSION} \
    RATECALL_BUILD_NUMBER=${RATECALL_BUILD_NUMBER} \
    RATECALL_COMMIT=${RATECALL_COMMIT}
RUN if [ -z "$RATECALL_VERSION" ]; then unset RATECALL_VERSION; fi && npm run build

# ---- Production dependencies of the server only ----
FROM ${NODE_IMAGE} AS deps
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/
COPY packages/scrapers/package.json packages/scrapers/
COPY apps/server/package.json apps/server/
COPY apps/web/package.json apps/web/
RUN npm ci --omit=dev --workspace @ratecall/server --include-workspace-root=false --no-audit --no-fund \
 && rm -rf node_modules/@ratecall \
 && mkdir -p apps/server/node_modules

# ---- Runtime ----
FROM ${NODE_IMAGE}
ARG RATECALL_VERSION
ARG RATECALL_COMMIT=unknown
LABEL org.opencontainers.image.title="Ratecall" \
      org.opencontainers.image.description="Helps households take part in utility rate cases" \
      org.opencontainers.image.source="https://github.com/lobojoel2003/Ratecall" \
      org.opencontainers.image.licenses="AGPL-3.0-or-later AND Apache-2.0" \
      org.opencontainers.image.version="${RATECALL_VERSION}" \
      org.opencontainers.image.revision="${RATECALL_COMMIT}"
ENV NODE_ENV=production \
    PORT=8787 \
    HOST=0.0.0.0
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY --from=deps /app/apps/server/node_modules ./apps/server/node_modules
COPY --from=build /app/build-info.json ./build-info.json
COPY --from=build /app/apps/server/dist ./apps/server/dist
COPY --from=build /app/apps/server/package.json ./apps/server/package.json
COPY --from=build /app/apps/web/dist ./apps/web/dist
COPY db/migrations ./db/migrations
COPY package.json LICENSE ./
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT}/api/health" > /dev/null || exit 1
ENTRYPOINT ["node", "apps/server/dist/main.js"]
CMD ["serve"]
