FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@12.8.1 --activate
WORKDIR /app

COPY pnpm-workspace.yaml package.json pnpm-lock.yaml* ./
COPY apps/web/package.json ./apps/web/
RUN pnpm install --filter @devstash/web --frozen-lockfile || pnpm install --filter @devstash/web

COPY apps/web ./apps/web
RUN pnpm --filter @devstash/web build

ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "--filter", "@devstash/web", "start"]
