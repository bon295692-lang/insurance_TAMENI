#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
PROD_DIR="${PROD_DIR:-/opt/insurance-tameni}"
ENV_FILE="${PROD_DIR}/.env.production"

if [ "$(id -u)" -ne 0 ]; then
  echo "Run as root" >&2
  exit 1
fi

install_docker() {
  if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
    return
  fi
  dnf -y install dnf-plugins-core curl openssl
  if [ ! -f /etc/yum.repos.d/docker-ce.repo ]; then
    curl -fsSL https://download.docker.com/linux/centos/docker-ce.repo -o /etc/yum.repos.d/docker-ce.repo
  fi
  dnf -y install docker-ce docker-ce-cli containerd.io docker-compose-plugin
  systemctl enable --now docker
}

install_docker

mkdir -p "${PROD_DIR}"

if [ ! -f "${ENV_FILE}" ]; then
  BACKEND_DOMAIN="${BACKEND_DOMAIN:-153.79.230.3.sslip.io}"
  CLIENT_URL="${CLIENT_URL:-https://insurance-tameni-client.tegaraowner.workers.dev}"
  ADMIN_URL="${ADMIN_URL:-https://bonsar.cc}"
  POSTGRES_PASSWORD="$(openssl rand -hex 24)"
  REDIS_PASSWORD="$(openssl rand -hex 24)"
  COOKIE_SECRET="$(openssl rand -hex 32)"
  CSRF_SECRET="$(openssl rand -hex 32)"
  RECAPTCHA_SECRET_KEY="${RECAPTCHA_SECRET_KEY:-}"
  cat > "${ENV_FILE}" <<EOF
BACKEND_DOMAIN=${BACKEND_DOMAIN}
CLIENT_URL=${CLIENT_URL}
ADMIN_URL=${ADMIN_URL}
POSTGRES_USER=insurance
POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
POSTGRES_DB=insurance
REDIS_PASSWORD=${REDIS_PASSWORD}
COOKIE_SECRET=${COOKIE_SECRET}
CSRF_SECRET=${CSRF_SECRET}
RECAPTCHA_SECRET_KEY=${RECAPTCHA_SECRET_KEY}
EOF
  chmod 600 "${ENV_FILE}"
fi

set -a
# shellcheck disable=SC1090
. "${ENV_FILE}"
set +a

if command -v firewall-cmd >/dev/null 2>&1 && systemctl is-active --quiet firewalld; then
  firewall-cmd --permanent --add-service=http >/dev/null
  firewall-cmd --permanent --add-service=https >/dev/null
  firewall-cmd --reload >/dev/null
fi

docker compose -f "${ROOT_DIR}/infra/production/docker-compose.yml" --env-file "${ENV_FILE}" up -d --build

echo "Waiting for backend health at https://${BACKEND_DOMAIN}/api/v1/health ..."
for _ in $(seq 1 60); do
  if curl -fsS --max-time 5 "https://${BACKEND_DOMAIN}/api/v1/health" >/dev/null 2>&1; then
    break
  fi
  sleep 2
done
curl -fsS --max-time 10 "https://${BACKEND_DOMAIN}/api/v1/health" >/dev/null

CREDS_FILE="${PROD_DIR}/admin-credentials.txt"
if [ ! -f "${CREDS_FILE}" ]; then
  ADMIN_USERNAME="admin"
  ADMIN_PASSWORD="$(openssl rand -base64 24 | tr -d '/+=' | head -c 24)"
  OUTPUT="$(docker compose -f "${ROOT_DIR}/infra/production/docker-compose.yml" --env-file "${ENV_FILE}" exec -T server node dist/scripts/create-admin.js "${ADMIN_USERNAME}" "${ADMIN_PASSWORD}")"
  umask 077
  {
    echo "username: ${ADMIN_USERNAME}"
    echo "password: ${ADMIN_PASSWORD}"
    echo "${OUTPUT}"
  } > "${CREDS_FILE}"
  chmod 600 "${CREDS_FILE}"
fi

echo "Backend deployed: https://${BACKEND_DOMAIN}"
echo "Admin credentials stored at ${CREDS_FILE}"
