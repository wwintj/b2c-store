# Backup and restore

This project keeps backups outside the Git repository. The standard server backup directories are:

- `/var/backups/b2c-store/database`
- `/var/backups/b2c-store/uploads`
- `/var/backups/b2c-store/full`
- `/var/backups/b2c-store/logs`

Do not commit backup files to GitHub. Keep database passwords, app secrets, payment keys, Gmail App Passwords, and `APP_ENCRYPTION_KEY` only in server environment configuration.

Database backups may contain encrypted notification and payment secrets from `system_settings`. Protect backup files as sensitive data. When restoring to a new server, copy the same `APP_ENCRYPTION_KEY`; otherwise encrypted settings cannot be decrypted. See [`security-secrets.md`](security-secrets.md).

## Manual database backup

```bash
cd /opt/b2c-store
bash deploy/backup-database.sh
```

The script reads `DATABASE_URL` from `/opt/b2c-store/.env`, runs `mysqldump`, compresses the SQL dump, validates the backup, and writes a file like:

```text
/var/backups/b2c-store/database/b2c-store-db-20260617-030000.sql.gz
```

The script does not print the database password. It passes credentials through a temporary MySQL defaults file with `600` permissions and removes that file when it exits.

MySQL 8 can require the `PROCESS` privilege when dumping tablespaces. The backup script uses `--no-tablespaces` so normal application database users do not need `PROCESS` just to create a backup. Do not grant `PROCESS` as the first solution for this error; first confirm the latest script is deployed.

The database backup is only considered successful after all checks pass:

1. `mysqldump` and `gzip` exit successfully.
2. `mysqldump` stderr does not contain fatal errors such as `Error:`, `ERROR`, `Access denied`, `Unknown option`, or `Got error`.
3. `gzip -t` confirms the archive is valid.
4. The dump contains `CREATE TABLE` statements.
5. If the `mysql` client can query `information_schema`, the dump table count is compared with the live database table count.

If validation fails, the temporary backup file is deleted and the script exits non-zero. Deployments must stop before `pnpm prisma migrate deploy` when this happens.

If you still see permission errors, check that the database account has the basic privileges needed for backup, such as `SELECT` and access to the application's schema. Depending on your MySQL setup and table types, `LOCK TABLES` may also be required. Avoid broad privileges unless truly necessary.

## Manual uploads backup

```bash
cd /opt/b2c-store
bash deploy/backup-uploads.sh
```

The script checks the configured upload base directory first, then falls back to:

- `/var/lib/b2c-store/uploads`
- `/var/lib/b2c-store`

It writes a file like:

```text
/var/backups/b2c-store/uploads/b2c-store-uploads-20260617-030000.tar.gz
```

The archive stores absolute server paths relative to `/`, for example `var/lib/b2c-store/uploads`, so it can be restored with `tar -C /`.

## Manual full backup

```bash
cd /opt/b2c-store
bash deploy/backup-all.sh
```

This runs the database backup, runs the uploads backup, and creates a manifest like:

```text
/var/backups/b2c-store/full/b2c-store-backup-20260617-030000.manifest.txt
```

The manifest records backup time, Git commit, database backup file, uploads backup file, app directory, PM2 app, Node version, pnpm version, and PM2 status. It does not record database passwords.

## Prune old backups

```bash
cd /opt/b2c-store
bash deploy/prune-backups.sh
```

Default retention:

- Keep latest 14 database `.sql.gz` backups.
- Keep latest 7 uploads `.tar.gz` backups.
- Keep latest 14 full backup manifests.

You can override retention for one run:

```bash
DB_KEEP=30 UPLOADS_KEEP=14 FULL_KEEP=30 bash deploy/prune-backups.sh
```

The script only deletes files matching this project's backup naming patterns.

## Restore database

Important: before restoring a database, create a backup of the current database.

```bash
cd /opt/b2c-store

# Back up the current database first.
bash deploy/backup-database.sh

# Stop the app while restoring.
pm2 stop b2c-store

# Restore the selected backup.
# Read USER and DATABASE_NAME from .env DATABASE_URL.
gunzip -c /var/backups/b2c-store/database/xxx.sql.gz | mysql -u USER -p DATABASE_NAME

# Regenerate Prisma client and restart.
pnpm prisma generate
pm2 restart b2c-store --update-env
pm2 status
```

Do not write the database password into shell history or this document. Use the password from the server `.env` / protected environment configuration when MySQL prompts for it.

## Restore uploads

Important: before restoring uploads, create a backup of the current uploads directory.

```bash
cd /opt/b2c-store

# Back up current uploads first.
bash deploy/backup-uploads.sh

# Restore the selected uploads archive.
sudo tar -xzf /var/backups/b2c-store/uploads/xxx.tar.gz -C /

# Ensure the PM2 user can read/write uploads.
sudo chown -R "$(whoami)":"$(whoami)" /var/lib/b2c-store
```

Adjust ownership if PM2 runs as a dedicated deploy user.

## Safer deploy flow

Use `deploy/deploy-b2c-store.example.sh` as the template for `/usr/local/bin/deploy-b2c-store`.

The safe deploy flow is:

1. Check current Git status.
2. Pull latest `main`.
3. Install dependencies with `pnpm install --frozen-lockfile`.
4. Run `pnpm prisma generate`.
5. Back up the database before migrations.
6. Run `pnpm prisma migrate deploy`.
7. Run `pnpm prisma migrate status`.
8. Build with `NODE_OPTIONS=--max-old-space-size=6144 pnpm build`.
9. Restart PM2 only after build succeeds.
10. Save PM2 status and prune old backups.

If the database backup fails, deployment stops before migration. If build fails, PM2 is not restarted, so the old service keeps running.

The deploy template relies on `deploy/backup-database.sh` to fail fast. A backup that fails gzip validation, table validation, or `mysqldump` error scanning is not treated as successful and will block migrations.

To install the template:

```bash
cd /opt/b2c-store
sudo cp deploy/deploy-b2c-store.example.sh /usr/local/bin/deploy-b2c-store
sudo chmod +x /usr/local/bin/deploy-b2c-store
```

Review paths and app name before using it in production.

## Deployment failure handling

If build fails:

1. The old PM2 service should still be running.
2. Check build output and fix the code/config issue.
3. Re-run `deploy-b2c-store`.

If migrations succeeded but build failed:

1. Check migration status:

   ```bash
   cd /opt/b2c-store
   pnpm prisma migrate status
   ```

2. Check app logs:

   ```bash
   pm2 logs b2c-store --lines 100 --nostream
   ```

3. Decide whether to fix forward or restore from the pre-migration database backup.

## PM2 log rotation

PM2 logs can eventually fill the disk if they are never rotated. Production servers should enable PM2 log rotation:

```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 20M
pm2 set pm2-logrotate:retain 14
pm2 set pm2-logrotate:compress true
pm2 save
```

This is an operational step. The application does not install PM2 plugins automatically.

## New server migration checklist

1. Clone the GitHub repository to `/opt/b2c-store`.
2. Install Node.js 20 LTS, pnpm, MySQL client tools, PM2, and Nginx.
3. Configure `/opt/b2c-store/.env` with production secrets and `DATABASE_URL`.
4. Restore the database backup.
5. Restore the uploads backup.
6. Run `pnpm install --frozen-lockfile`.
7. Run `pnpm prisma generate`.
8. Run `NODE_OPTIONS=--max-old-space-size=6144 pnpm build`.
9. Start PM2 with the production app name.
10. Configure Nginx to reverse proxy to `127.0.0.1:3000`.
11. Verify `/var/lib/b2c-store/private/digital-files` is not publicly exposed.
12. Check `/admin/seo` and confirm Site URL / SEO settings match the new domain.
