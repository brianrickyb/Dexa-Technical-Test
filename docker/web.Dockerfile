# syntax=docker/dockerfile:1
# Builds the React app with Vite and serves the static files with nginx, which
# also reverse-proxies /api to the gateway (same origin, so no CORS in Docker).

FROM node:24-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json ./
COPY libs/shared/package.json libs/shared/
COPY apps/api-gateway/package.json apps/api-gateway/
COPY apps/auth-service/package.json apps/auth-service/
COPY apps/employee-service/package.json apps/employee-service/
COPY apps/attendance-service/package.json apps/attendance-service/
COPY apps/web/package.json apps/web/
RUN npm ci --ignore-scripts
COPY apps/web apps/web
RUN npm run build -w @dexa/web

FROM nginx:1.29-alpine
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
