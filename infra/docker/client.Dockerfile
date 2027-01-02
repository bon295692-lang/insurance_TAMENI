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

FROM nginx:1.27-alpine AS runtime

COPY --from=base /app/apps/client/dist /usr/share/nginx/html
COPY infra/nginx/client.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
