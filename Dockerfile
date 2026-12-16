# syntax=docker/dockerfile:1
FROM node:24-trixie-slim AS build
WORKDIR /app
COPY package*.json ./
COPY infra/package*.json ./infra/
RUN npm ci --no-audit --no-fund && npm --prefix infra ci --omit=dev --no-audit --no-fund
COPY public/ ./public/
COPY src/ ./src/
COPY index.html vite.config.js receipt-*.js ./
COPY infra/ ./infra/
RUN --mount=type=secret,id=profile,required=true BP_CONFIG=/run/secrets/profile npm run build

FROM node:24-trixie-slim AS runtime
RUN apt-get update && apt-get install --no-install-recommends -y ca-certificates curl xz-utils postgresql-client-17 && rm -rf /var/lib/apt/lists/* && mkdir -p /var/lib/budget-panda/files /var/backups/budget-panda /opt/bp && chown -R node:node /var/lib/budget-panda /var/backups/budget-panda /opt/bp
WORKDIR /app
COPY --from=build /app/infra ./infra
COPY --from=build /app/public/setup.sql ./public/setup.sql
COPY --from=build /app/src/project-auth.js ./src/project-auth.js
COPY --from=build /app/package.json ./
COPY --from=build /app/dist ./dist
USER node
RUN bash infra/ops/get-services.sh /opt/bp/services
ENV BP_DIST=/app/dist BP_AUTH_BIN=/opt/bp/services/auth BP_REST_BIN=/opt/bp/services/postgrest BP_AUTH_DIR=/opt/bp/services BP_CONFIG=/run/bp/config.json
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD curl -fsS http://127.0.0.1:8787/readyz || exit 1
CMD ["node","infra/gateway.mjs"]
