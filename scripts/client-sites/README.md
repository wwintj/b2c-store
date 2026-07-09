# Client Site Lifecycle Scripts

These scripts manage independent B2C instances on one VPS. They do not create a
multi-tenant application and never share a database, `.env`, uploads, or private files.

## Start here

Most operators only need two entry points:

```bash
# Create a new isolated customer site
scripts/client-sites/install.sh

# Operate existing sites
scripts/client-sites/sitectl.sh --help
```

Do not manually chain Git checkout, dependency installation, migration, build, and PM2
commands for routine updates. `sitectl.sh update <site>` delegates to the guarded updater,
which performs backup and reports the exact failed step if anything stops.

Terminology:

- **site**: the short registry name, such as `coldshrink`; it is not the domain.
- **app directory**: the checked-out application code for one site.
- **data directory**: uploads, private files, backups, logs, and PM2 config for one site.
- **registry**: non-secret metadata that lets lifecycle commands find the correct instance.

## Site registry

Non-secret metadata is stored in:

```text
$HOME/b2c-client-envs/sites/<site>.site.env
```

The directory is mode `0700` and files are mode `0600`. Registry files contain only the
site slug, role, domain, app/data paths, PM2 name, port, and ref. They must never contain
`DATABASE_URL`, passwords, tokens, administrator credentials, or encryption keys.

Built-in fallback defaults:

| Site | Role | Domain | App | Data | PM2 | Port |
|---|---|---|---|---|---|---|
| `ssrchina` | `test` | `ssrchina.com` | `/opt/b2c-store` | `/var/lib/b2c-store` | `b2c-store` | `3000` |
| `coldshrink` | `production` | `coldshrink.xyz` | `/opt/b2c-sites/coldshrink/app` | `/var/lib/b2c-sites/coldshrink` | `b2c-coldshrink` | `3001` |

Register these known defaults on an existing VPS:

```bash
scripts/client-sites/list-sites.sh --register-known
```

Future sites default to role `client`, `/opt/b2c-sites/<site>/app`,
`/var/lib/b2c-sites/<site>`, and PM2 name `b2c-<site>`. A successful wizard install writes
the registry automatically.

## Install

```bash
cd /opt/b2c-store
git pull origin main
scripts/client-sites/install.sh
```

`install.sh` delegates to the existing validated wizard and accepts all of its options:

```bash
scripts/client-sites/install.sh --site demo --domain demo.example --role client
```

The wizard installs one isolated instance, optionally creates its first administrator,
initializes missing site-name/home-SEO/SEO settings from the customer domain and site slug,
and only then writes the registry. Existing settings are never overwritten. DNS,
aaPanel/Nginx reverse proxy, and SSL remain manual.

Before starting, prepare the customer domain and an isolated MySQL database/user. During an
interactive install, pressing Enter accepts displayed defaults; optional contact fields may
be left empty. The final report prints the public/admin URL, PM2 name, port, data directory,
brand summary, audit command, update command, and log command.

After Nginx, DNS, and SSL are configured, verify the result:

```bash
scripts/client-sites/sitectl.sh status
scripts/client-sites/sitectl.sh audit <site>
```

Every customer env must define its own `APP_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXTAUTH_URL`,
`SITE_NAME`, and `NEXT_PUBLIC_SITE_NAME`. Runtime source must never use `ssrchina.com` as a
fallback; that domain is only the registered test site and may appear in operational docs.

Interactive installs also collect a friendly site/brand name, SEO and homepage copy,
Footer company name, optional email/phone/WhatsApp, and the initial commerce state. Phone,
WhatsApp, and WeChat floating actions are not rendered when their corresponding contact
value is empty. The default onboarding state keeps cart/account purchasing and prices hidden.

### Initialize or repair an existing site's brand

The initializer is idempotent: it creates missing settings and skips existing administrator
configuration. Use `CLIENT_SITE_INIT_FORCE=true` or `--force` only when deliberately replacing
the listed brand/content settings. It never touches products, orders, users, administrators,
or payment settings.

```bash
cd /opt/b2c-sites/coldshrink/app

CLIENT_SITE_SLUG=coldshrink \
CLIENT_SITE_DOMAIN=coldshrink.xyz \
CLIENT_SITE_URL=https://coldshrink.xyz \
CLIENT_SITE_NAME=Coldshrink \
CLIENT_BRAND_NAME=Coldshrink \
CLIENT_SEO_TITLE='Coldshrink | Official Store' \
CLIENT_SEO_DESCRIPTION='Official online store for Coldshrink.' \
CLIENT_HOME_TITLE=Coldshrink \
CLIENT_HOME_DESCRIPTION='Official online store for Coldshrink.' \
CLIENT_FOOTER_COMPANY_NAME=Coldshrink \
CLIENT_ENABLE_CART=false \
CLIENT_SHOW_PRICES=false \
CLIENT_SITE_INIT_FORCE=true \
pnpm exec tsx scripts/client-sites/initialize-site-settings.ts
```

Preview the same operation without a database connection by adding `--dry-run`. Contact
email, phone, and WhatsApp are optional `CLIENT_CONTACT_*` values and should be omitted or
left empty until real customer details are available.

## One-command lifecycle control

```bash
scripts/client-sites/sitectl.sh status
scripts/client-sites/sitectl.sh update coldshrink
scripts/client-sites/sitectl.sh audit coldshrink
scripts/client-sites/sitectl.sh init-brand coldshrink
scripts/client-sites/sitectl.sh logs coldshrink
```

`status` combines registry entries, built-in sites, and discoverable app directories and
shows role, domain, commit, PM2 name, port, and localhost health. `update` runs the safe
updater plus strict brand/domain audit. The audit already infers every other registered
domain as forbidden, so customer-specific domains are not hard-coded in the wrapper.

`init-brand` is idempotent by default. Add `--force` only when intentionally replacing the
listed brand/content settings. `logs` prints `update-current.record` and tails the newest
update and audit logs without reading or printing secrets.

### `status`: find the right instance first

```bash
scripts/client-sites/sitectl.sh status
```

Use this before maintenance to confirm the site name, role, domain, deployed commit, PM2
name, local port, and health. `health=failed` means the registered localhost endpoint did
not answer; it does not reveal any environment values.

### `update`: routine safe release

```bash
scripts/client-sites/sitectl.sh update <site>
```

The default wrapper enables strict audit and automatically treats other registered site
domains as forbidden. Production/client updates require typing `UPDATE <site>`. The flow is:

1. validate registry, env, PM2, port, Git worktree, and commands;
2. create database/uploads/private/env backup;
3. fetch and resolve the target ref;
4. checkout, install, generate Prisma Client, and deploy migrations;
5. build successfully before touching PM2;
6. restart/save PM2 and run localhost health check;
7. write registry state and run strict audit.

For routine work, call `sitectl.sh`; `update-site.sh` is the lower-level command used for
advanced flags and diagnostics. Preview an advanced update without changes:

```bash
scripts/client-sites/update-site.sh --site <site> --audit --strict-brand --dry-run
```

### `audit`: release gate

```bash
scripts/client-sites/sitectl.sh audit <site>
```

Production/client roles automatically use strict brand checks. Audit verifies public URL
settings, cross-site domain isolation, database text/JSON, robots, sitemap, canonical,
Open Graph, visible generic branding, invalid empty contact links, PM2, and localhost health.
`FAIL` returns exit code 1; `WARN` is reported for review but does not fail by itself.

### `logs`: first response to update failure

```bash
scripts/client-sites/sitectl.sh logs <site>
scripts/client-sites/sitectl.sh logs <site> --lines 250
```

The command prints the latest paths and tails the update/audit output. Check these fields in
`update-current.record`: `failed_step`, `failed_command`, `exit_code`,
`migrations_started`, and `pm2_restarted`. If migrations started, do not automatically roll
back the database; inspect the validated backup first.

## Interactive test deploy with optional client update

For frequent small releases, the repository includes a wrapper that deploys the test site
first and only updates the `coldshrink` client site after an explicit confirmation:

```bash
cd /opt/b2c-store
bash scripts/deploy/deploy-with-client-prompt.sh
```

The wrapper runs `git pull origin main`, prints the current commit, calls the existing
`deploy-b2c-store` command, and then asks `Update client site coldshrink now? [y/N]:`.
Pressing Enter or typing `n` skips the client site. Typing `y` or `yes` runs:

```bash
scripts/client-sites/sitectl.sh update coldshrink
scripts/client-sites/sitectl.sh audit coldshrink
```

The default is always No. If `git pull` or `deploy-b2c-store` fails, the wrapper exits
before asking about the client site. If the client update fails, audit is not run.

Optional VPS shortcut:

```bash
chmod +x /opt/b2c-store/scripts/deploy/deploy-with-client-prompt.sh
sudo ln -sf /opt/b2c-store/scripts/deploy/deploy-with-client-prompt.sh /usr/local/bin/deploy-b2c-store-interactive
```

After that, use:

```bash
deploy-b2c-store-interactive
```

## Interactive client site updates

Recommended daily workflow keeps the test site and client sites separate:

```bash
# Test site only
deploy-b2c-store

# Client sites only, selected interactively
client-sites-update
```

Install the client-site update shortcut on the VPS. A direct symlink is supported; the
script resolves its real repository path before calling `sitectl.sh`:

```bash
cd /opt/b2c-store
git pull origin main
chmod +x scripts/client-sites/update-client-sites-interactive.sh
sudo ln -sf /opt/b2c-store/scripts/client-sites/update-client-sites-interactive.sh /usr/local/bin/client-sites-update
```

If you prefer an explicit wrapper, use this instead:

```bash
sudo tee /usr/local/bin/client-sites-update >/dev/null <<'EOF'
#!/usr/bin/env bash
set -euo pipefail

cd /opt/b2c-store
exec bash scripts/client-sites/update-client-sites-interactive.sh "$@"
EOF
sudo chmod +x /usr/local/bin/client-sites-update
```

Then run:

```bash
client-sites-update
```

The command discovers registered production/client sites through `sitectl.sh list`, shows a
menu, and lets you update one site or all sites. After you confirm in this wrapper, a
single-site update runs:

```bash
scripts/client-sites/sitectl.sh update <site> --yes
scripts/client-sites/sitectl.sh audit <site>
```

Updating all sites requires typing the full word `yes`. Pressing Enter or choosing Quit
does nothing. `deploy-with-client-prompt.sh` remains available, but the cleaner routine flow
is `deploy-b2c-store` first and `client-sites-update` only when client sites should be
synchronized.

Direct manual production updates keep the stronger typed confirmation:

```bash
scripts/client-sites/sitectl.sh update coldshrink
# Production site. Type 'UPDATE coldshrink' to continue:
```

`--yes` can be used explicitly when another trusted wrapper has already confirmed intent,
but it should be used carefully:

```bash
scripts/client-sites/sitectl.sh update coldshrink --yes
```

## Update: test first, production second

Always update one site at a time:

```bash
cd /opt/b2c-store
git pull origin main

scripts/client-sites/sitectl.sh update ssrchina

# Verify storefront, admin, checkout, uploads, and logs. Only then continue:
scripts/client-sites/sitectl.sh update coldshrink
```

Use `--ref main`, a tag, or a commit when needed. The default is `origin/main`.

```bash
scripts/client-sites/update-site.sh --site coldshrink --ref v1.2.0 --dry-run
```

The updater prints and logs every named step: backup, fetch, target resolution, checkout,
locked install, Prisma generate/migrate, build, PM2 restart/save, health, registry, optional
brand initialization, and audit. A build failure never restarts PM2. Failures print the exact
step, sanitized command, exit code, previous commit, migration/restart state, and log path.
`logs/<update timestamp>.log` and `logs/update-current.record` retain the same details; if
migrations began, database rollback must be reviewed and restored manually from backup.

Production and client-site updates require typing `UPDATE <site>`. `--yes` can bypass
confirmations for controlled automation, but is not recommended for interactive production maintenance.
Logs are stored under the registered data directory without secrets. Use
`scripts/client-sites/sitectl.sh logs <site>` instead of manually searching paths.

Standard locations for site `<site>`:

| Item | Location |
|---|---|
| Update logs | `/var/lib/b2c-sites/<site>/logs/update-*.log` |
| Current update record | `/var/lib/b2c-sites/<site>/logs/update-current.record` |
| Audit logs created by sitectl | `/var/lib/b2c-sites/<site>/logs/audit-*.log` |
| Backups | `/var/lib/b2c-sites/<site>/backups/<UTC timestamp>/` |

Each backup contains the validated database dump, uploads, private files, protected site
env copy, and a non-secret manifest. Backup contents must never be committed to Git.

After the update and browser checks, run the brand/domain audit before releasing production:

```bash
scripts/client-sites/audit-site.sh --site coldshrink --forbidden-domain ssrchina.com
scripts/client-sites/audit-site.sh --site coldshrink --forbidden-domain ssrchina.com --strict-brand
scripts/client-sites/update-site.sh --site coldshrink --audit --strict-brand --forbidden-domain ssrchina.com
```

Any audit `FAIL` blocks release. The audit validates public env keys, runtime source,
database text/JSON columns, robots, sitemap, homepage canonical/Open Graph metadata,
generic Header/Footer/structured-data branding, invalid empty contact links, PM2,
and localhost health. It never prints `DATABASE_URL`, passwords, tokens, secrets, or matched
database values. Documentation is deliberately excluded from runtime source scanning.

`deploy-client-site.sh` remains as a compatibility wrapper and delegates to
`update-site.sh`.

## Safe uninstall

Always inspect first:

```bash
scripts/client-sites/uninstall-client-site.sh --site demo --dry-run
scripts/client-sites/uninstall-client-site.sh --site demo
```

The safe default stops/deletes only the named PM2 process, saves PM2 state, and moves the
app directory to `/opt/b2c-sites/.trash/<site>-<UTC timestamp>`. It preserves data,
uploads, private files, backups, database, external env, and administrator credentials.
The registry is archived rather than destroyed.

Production requires `--allow-production` plus typed confirmation. Dangerous
`--remove-data`, `--remove-env`, and `--drop-database` options require the stronger typed
confirmation. `--drop-database` deliberately prints a manual review checklist and never
executes `DROP DATABASE` or `DROP USER`.

`ssrchina` has a hard safety rule: the script may stop its PM2 process after confirmation,
but never moves or deletes `/opt/b2c-store` and refuses removal of its data/env.

After uninstalling, manually remove the matching aaPanel/Nginx site only after reviewing
the archived app and retained data. Cloudflare DNS records are also removed manually.

## aaPanel checklist

Installation scripts do not automate aaPanel, DNS, or certificates. For each new site:

1. Create an aaPanel website for the domain and optional `www` hostname.
2. Reverse proxy to `http://127.0.0.1:<registered-port>`.
3. Issue and verify the site's SSL certificate.
4. Add the intended Cloudflare/DNS records.
5. Verify localhost, public HTTPS, PM2 logs, admin login, uploads, and backups.

Uninstalling a site does not remove any of those external settings automatically.

## Validation

```bash
bash -n scripts/client-sites/*.sh
scripts/client-sites/install.sh --help
scripts/client-sites/sitectl.sh --help
scripts/client-sites/sitectl.sh status
scripts/client-sites/update-site.sh --help
scripts/client-sites/uninstall-client-site.sh --help
scripts/client-sites/list-sites.sh --help
scripts/client-sites/audit-site.sh --help
scripts/client-sites/update-site.sh --site ssrchina --dry-run
scripts/client-sites/update-site.sh --site coldshrink --dry-run
scripts/client-sites/uninstall-client-site.sh --site coldshrink --dry-run
scripts/client-sites/list-sites.sh
scripts/client-sites/audit-site.sh --site coldshrink --forbidden-domain ssrchina.com
```
