# syntax=docker/dockerfile:1
# One image recipe for every NestJS app in the monorepo: pass the folder name
# under apps/ as the APP build arg (api-gateway, auth-service, ...).

# ---- build: install everything, compile the shared lib and the chosen app ----
FROM node:24-alpine AS build
WORKDIR /repo

# Manifests first so the dependency layer is cached until a package.json changes.
COPY package.json package-lock.json ./
COPY libs/shared/package.json libs/shared/
COPY apps/api-gateway/package.json apps/api-gateway/
COPY apps/auth-service/package.json apps/auth-service/
COPY apps/employee-service/package.json apps/employee-service/
COPY apps/attendance-service/package.json apps/attendance-service/
COPY apps/web/package.json apps/web/
RUN npm ci --ignore-scripts

ARG APP
COPY tsconfig.base.json ./
COPY libs/shared libs/shared
COPY apps/${APP} apps/${APP}
RUN npm run build -w @dexa/shared && npm run build -w @dexa/${APP}

# ---- runtime: production dependencies of this app only + compiled output ----
FROM node:24-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /repo

COPY --from=build /repo/package.json /repo/package-lock.json ./
COPY --from=build /repo/libs/shared/package.json libs/shared/
COPY --from=build /repo/apps/api-gateway/package.json apps/api-gateway/
COPY --from=build /repo/apps/auth-service/package.json apps/auth-service/
COPY --from=build /repo/apps/employee-service/package.json apps/employee-service/
COPY --from=build /repo/apps/attendance-service/package.json apps/attendance-service/
COPY --from=build /repo/apps/web/package.json apps/web/

ARG APP
RUN npm ci --omit=dev --ignore-scripts -w @dexa/shared -w @dexa/${APP} && npm cache clean --force

COPY --from=build /repo/libs/shared/dist libs/shared/dist
COPY --from=build /repo/apps/${APP}/dist apps/${APP}/dist

# Mount point for the gateway's photo volume; owned by the unprivileged user so a fresh
# named volume inherits writable permissions. Unused by the other services.
RUN mkdir -p /data/uploads && chown node:node /data/uploads

WORKDIR /repo/apps/${APP}
USER node
CMD ["node", "dist/main.js"]
