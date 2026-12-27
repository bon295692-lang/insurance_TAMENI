FROM node:22-alpine AS base

ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/client/package.json apps/client/package.json
COPY packages/contracts/package.json packages/contracts/package.json

RUN pnpm install --frozen-lockfile

COPY packages/contracts packages/contracts
COPY apps/client apps/client

RUN pnpm --filter @insurance/contracts build \
  && pnpm --filter @insurance/client build

FROM node:22-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /app

COPY --from=base /app/apps/client/.next/standalone ./
COPY --from=base /app/apps/client/.next/static ./apps/client/.next/static
COPY --from=base /app/apps/client/public ./apps/client/public

EXPOSE 3000

CMD ["node", "apps/client/server.js"]
