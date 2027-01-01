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
run_opennext() {
  if command -v opennextjs-cloudflare >/dev/null 2>&1; then opennextjs-cloudflare "$@"; else npx --yes @opennextjs/cloudflare@1.21.2 "$@"; fi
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

echo "Building customer app with OpenNext for Workers..."
(cd "${ROOT_DIR}/apps/client" && \
  NEXT_PUBLIC_API_URL="${PUBLIC_API_URL}" \
  NEXT_PUBLIC_SOCKET_URL="${PUBLIC_API_URL}" \
  NEXT_PUBLIC_BACKEND_URL="${PUBLIC_API_URL}" \
  BACKEND_ORIGIN="${PUBLIC_API_URL}" \
  run_opennext build --skipWranglerConfigCheck)
(cd "${ROOT_DIR}/apps/client" && run_wrangler deploy --config wrangler.jsonc \
  --var "BACKEND_ORIGIN:${PUBLIC_API_URL}" \
  --var "BACKEND_URL:${PUBLIC_API_URL}" \
  --var "NEXT_PUBLIC_API_URL:${PUBLIC_API_URL}" \
  --var "NEXT_PUBLIC_SOCKET_URL:${PUBLIC_API_URL}" \
  --var "NEXT_PUBLIC_BACKEND_URL:${PUBLIC_API_URL}")

echo "Admin Worker:  https://bonsar.cc (workers.dev fallback: https://insurance-tameni-admin.tegaraowner.workers.dev)"
echo "Client Worker: https://insurance-tameni-client.tegaraowner.workers.dev"
echo "Backend Proxy Worker: ${PUBLIC_API_URL}"
echo "Backend URL: ${BACKEND_URL}"
