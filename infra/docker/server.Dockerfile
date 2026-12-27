FROM node:22-alpine AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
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
WORKDIR /app

COPY --from=base /app/apps/server/dist ./dist
COPY --from=base /app/apps/server/node_modules ./node_modules
COPY --from=base /app/apps/server/package.json ./package.json
COPY --from=base /app/apps/server/prisma ./prisma

EXPOSE 4000

CMD ["node", "dist/main.js"]
