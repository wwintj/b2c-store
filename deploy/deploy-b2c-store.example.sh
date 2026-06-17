#!/usr/bin/env bash
set -Eeuo pipefail

APP_DIR="${APP_DIR:-/opt/b2c-store}"
PM2_APP="${PM2_APP:-b2c-store}"
NODE_BUILD_OPTIONS="${NODE_BUILD_OPTIONS:---max-old-space-size=6144}"

fail() {
  echo "ERROR: $*" >&2
  exit 1
}

cd "$APP_DIR"

echo "Current git status:"
git status --short

echo "Pulling latest code..."
git pull origin main

echo "Installing dependencies..."
pnpm install --frozen-lockfile

echo "Generating Prisma client..."
pnpm prisma generate

echo "Creating validated database backup before migrations..."
bash deploy/backup-database.sh || fail "Database backup validation failed. Deployment stopped before migrations."

echo "Applying database migrations..."
pnpm prisma migrate deploy
pnpm prisma migrate status

echo "Building application with increased memory limit..."
NODE_OPTIONS="$NODE_BUILD_OPTIONS" pnpm build

echo "Build succeeded. Restarting PM2 app..."
pm2 restart "$PM2_APP" --update-env
pm2 save
pm2 status

echo "Pruning old backups..."
bash deploy/prune-backups.sh

echo "Deployment completed safely."
