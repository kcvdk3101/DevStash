FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.8.1 --activate
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/api/package.json ./apps/api/
RUN pnpm install --filter @devstash/api --frozen-lockfile || pnpm install --filter @devstash/api

COPY apps/api ./apps/api
RUN pnpm --filter @devstash/api db:generate
RUN pnpm --filter @devstash/api build

ENV NODE_ENV=production
EXPOSE 4000
CMD ["node", "apps/api/dist/index.js"]
