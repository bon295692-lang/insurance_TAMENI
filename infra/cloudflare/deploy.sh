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

verify_asset() {
  local file="$1"
  local expected_sha="$2"
  local actual_sha
  if [ ! -f "${file}" ]; then
    echo "Missing deployment asset: ${file}" >&2
    exit 1
  fi
  actual_sha="$(sha256sum "${file}" | awk '{print $1}')"
  if [ "${actual_sha}" != "${expected_sha}" ]; then
    echo "Unexpected deployment asset hash for ${file}: ${actual_sha} (expected ${expected_sha})" >&2
    exit 1
  fi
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
verify_asset "${ROOT_DIR}/apps/admin/dist/index.html" "1a9f7a8bd54e6cb00db099aa46643df15c7c694f693923aab4f56f4275141507"
verify_asset "${ROOT_DIR}/apps/admin/dist/assets/index-B4oqRzqd.js" "cf76c33107c97d3bb490b6bc53c077f31fbfab5ab2dd22a1b544a0cb2b50ae96"
verify_asset "${ROOT_DIR}/apps/admin/dist/assets/index-BnZPYbDX.css" "0d9ed8d335e8f1ecdb327de3b4476292671dd56d87516223a74435d2147a8a72"
run_wrangler deploy \
  --config "${ROOT_DIR}/infra/cloudflare/admin.wrangler.jsonc" \
  --var "BACKEND_URL:${BACKEND_URL}"

echo "Building customer reference SPA for Workers..."
(cd "${ROOT_DIR}" && PUBLIC_API_URL="${PUBLIC_API_URL}" pnpm --filter @insurance/client build)
verify_asset "${ROOT_DIR}/apps/client/dist/index.html" "b3578afd892225fee3e180a2fe26271577fb637e5ccbc742c2350bd40aeb5de0"
verify_asset "${ROOT_DIR}/apps/client/dist/assets/index-22_yRkXo.css" "e8c40cf280ef3f1d78ae47872241b00d13c63113a04433184875895f979bea21"
verify_asset "${ROOT_DIR}/apps/client/dist/favicon.svg" "61bc9a161de58248288e6905425d7180f0624c2865007b97d763fdac12043a66"
verify_asset "${ROOT_DIR}/apps/client/dist/robots.txt" "83fb7cee1443035ebf0cdd7e9cdc0646207c9834e70d34f36640783eb626cb47"
run_wrangler deploy \
  --config "${ROOT_DIR}/apps/client/wrangler.jsonc"

echo "Admin Worker:  https://bonsar.cc (workers.dev fallback: https://insurance-tameni-admin.tegaraowner.workers.dev)"
echo "Client Worker: https://insurance-tameni-client.tegaraowner.workers.dev"
echo "Backend Proxy Worker: ${PUBLIC_API_URL}"
echo "Backend URL: ${BACKEND_URL}"
