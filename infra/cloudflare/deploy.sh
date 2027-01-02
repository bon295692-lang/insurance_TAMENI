#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKEND_URL="${BACKEND_URL:-https://bondata.cc}"
PUBLIC_API_URL="${PUBLIC_API_URL:-https://bondata-gateway.tegaraowner.workers.dev}"

: "${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN is required}"
: "${CLOUDFLARE_ACCOUNT_ID:?CLOUDFLARE_ACCOUNT_ID is required}"
export CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID

run_wrangler() {
  if command -v wrangler >/dev/null 2>&1; then wrangler "$@"; else npx --yes wrangler@4 "$@"; fi
}

echo "Deploying bondata.cc backend proxy Worker (workers.dev only)..."
run_wrangler deploy \
  --config "${ROOT_DIR}/infra/cloudflare/wrangler.toml" \
  --var "UPSTREAM_ORIGIN:${BACKEND_URL}" \
  --var "CANONICAL_ORIGIN:${BACKEND_URL}" \
  --var "SETTINGS_URL:${BACKEND_URL}/api/v1/public/settings"

echo "Building admin dashboard for same-origin bonsar.cc API/Socket proxy..."
# Build same-origin so the HttpOnly admin_session cookie remains first-party;
# the admin Worker proxies /api/* and /socket.io/* to the apex backend.
(cd "${ROOT_DIR}" && VITE_API_URL="" pnpm --filter @insurance/admin build)
run_wrangler deploy \
  --config "${ROOT_DIR}/infra/cloudflare/admin.wrangler.jsonc" \
  --var "BACKEND_URL:${BACKEND_URL}"

echo "Building customer reference SPA for Workers..."
(cd "${ROOT_DIR}" && PUBLIC_API_URL="${PUBLIC_API_URL}" pnpm --filter @insurance/client build)
run_wrangler deploy \
  --config "${ROOT_DIR}/apps/client/wrangler.jsonc"

echo "Admin Worker:  https://bonsar.cc (workers.dev fallback: https://insurance-tameni-admin.tegaraowner.workers.dev)"
echo "Client Worker: https://insurance-tameni-client.tegaraowner.workers.dev"
echo "Backend Proxy Worker: ${PUBLIC_API_URL}"
echo "Backend URL: ${BACKEND_URL}"
