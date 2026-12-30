FROM node:22-alpine AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && apk add --no-cache openssl

WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/admin/package.json apps/admin/package.json
COPY apps/client/package.json apps/client/package.json
COPY apps/server/package.json apps/server/package.json
COPY packages/contracts/package.json packages/contracts/package.json

RUN pnpm install --frozen-lockfile

COPY packages/contracts packages/contracts
COPY apps/server apps/server

RUN pnpm --filter @insurance/contracts build \
  && pnpm --filter @insurance/server prisma:generate \
  && pnpm --filter @insurance/server build

FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app/apps/server

RUN apk add --no-cache openssl

# Preserve the workspace layout so pnpm symlinks resolve at runtime.
COPY --from=base /app/node_modules /app/node_modules
COPY --from=base /app/packages/contracts /app/packages/contracts
COPY --from=base /app/apps/server/node_modules ./node_modules
COPY --from=base /app/apps/server/dist ./dist
COPY --from=base /app/apps/server/package.json ./package.json
COPY --from=base /app/apps/server/prisma ./prisma

EXPOSE 4000

CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy && node dist/main.js"]
