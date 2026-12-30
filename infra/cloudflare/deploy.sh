#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
BACKEND_ORIGIN="${BACKEND_ORIGIN:-https://153.79.230.3.sslip.io}"

: "${CLOUDFLARE_API_TOKEN:?CLOUDFLARE_API_TOKEN is required}"
: "${CLOUDFLARE_ACCOUNT_ID:?CLOUDFLARE_ACCOUNT_ID is required}"
export CLOUDFLARE_API_TOKEN CLOUDFLARE_ACCOUNT_ID

run_wrangler() {
  if command -v wrangler >/dev/null 2>&1; then wrangler "$@"; else npx --yes wrangler@4 "$@"; fi
}
run_opennext() {
  if command -v opennextjs-cloudflare >/dev/null 2>&1; then opennextjs-cloudflare "$@"; else npx --yes @opennextjs/cloudflare@1.0.0 "$@"; fi
}

echo "Building admin dashboard for same-origin Worker API proxy..."
(cd "${ROOT_DIR}" && VITE_API_URL="" pnpm --filter @insurance/admin build)
run_wrangler deploy \
  --config "${ROOT_DIR}/infra/cloudflare/admin.wrangler.jsonc" \
  --var "BACKEND_ORIGIN:${BACKEND_ORIGIN}"

echo "Building customer app with OpenNext for Workers..."
(cd "${ROOT_DIR}/apps/client" && export SKIP_WRANGLER_CONFIG_CHECK=1 && run_opennext build)
(cd "${ROOT_DIR}/apps/client" && run_wrangler deploy --config wrangler.jsonc --var "BACKEND_ORIGIN:${BACKEND_ORIGIN}")

echo "Admin Worker:  https://insurance-tameni-admin.tegaraowner.workers.dev"
echo "Client Worker: https://insurance-tameni-client.tegaraowner.workers.dev"
echo "Backend origin: ${BACKEND_ORIGIN}"
