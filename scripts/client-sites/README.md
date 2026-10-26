# 客户站生命周期脚本

本目录管理同一 VPS 上彼此隔离的 B2C Store 实例。它不是多租户系统，不会让多个站点共享数据库、`.env`、uploads 或 private files。

第一次部署请先阅读：

- [全新 VPS 安装空白站](../../docs/zh/install-new-vps.md)
- [中文文档首页](../../docs/zh/README.md)

本文只说明脚本职责、参数边界和运维入口。

## 术语

- `<site>`：1–23 位小写字母、数字和内部短横线组成的站点代号，不是域名；
- app：某个站点的独立代码目录；
- data：uploads、private、backups、logs、temp 和 PM2 配置目录；
- Registry：供生命周期脚本定位站点的非敏感元数据；
- role：`test`、`production` 或 `client`。

## 推荐入口

```bash
# 安装一个新站
scripts/client-sites/install.sh

# 查看所有站点状态
scripts/client-sites/sitectl.sh status

# 更新一个站点
scripts/client-sites/sitectl.sh update <site>

# 审计一个站点
scripts/client-sites/sitectl.sh audit <site>

# 查看更新和审计日志
scripts/client-sites/sitectl.sh logs <site>
```

日常运维不要手工拼接 checkout、依赖安装、Migration、Build 和 PM2 重启。

## Registry

成功安装后写入：

```text
$HOME/b2c-client-envs/sites/<site>.site.env
```

目录权限为 0700，文件权限为 0600。Registry 只包含：

- site、role 和 domain；
- app/data 路径；
- PM2 名称和端口；
- Git ref。

不得包含 `DATABASE_URL`、密码、Token、管理员凭据或加密密钥。Registry 不是应用 `.env`。

标准客户站：

```text
App:      /opt/b2c-sites/<site>/app
Data:     /var/lib/b2c-sites/<site>
PM2:      b2c-<site>
Env:      $HOME/b2c-client-envs/<site>.env
Registry: $HOME/b2c-client-envs/sites/<site>.site.env
```

## `install.sh`：稳定安装入口

```bash
cd /opt/b2c-store
scripts/client-sites/install.sh
```

它把参数交给 `client-site-wizard.sh`，不重复实现安装逻辑。

查看真实参数：

```bash
scripts/client-sites/install.sh --help
scripts/client-sites/client-site-wizard.sh --help
```

安装向导：

1. 检查 Git、Node、pnpm、PM2、MySQL Client、OpenSSL 和 `ss`；
2. 收集 site、role、domain、www、品牌和联系方式；
3. 从 3001 开始选择空闲端口；
4. 收集 Git ref/repo 与 app/data roots；
5. 使用三种数据库模式之一；
6. 选择是否创建初始管理员；
7. 显示完整非敏感计划；
8. 隐藏读取数据库与管理员密码；
9. 生成独立 Secret 和 `.env`；
10. 调用 `install-client-site.sh`；
11. 初始化品牌、首页与 SEO 默认设置；
12. 创建可选 `super_admin`；
13. 写 Registry。

### Dry Run

```bash
scripts/client-sites/client-site-wizard.sh \
  --site demo-store \
  --domain shop.example.com \
  --role client \
  --manual-db \
  --db-host 127.0.0.1 \
  --db-port 3306 \
  --db-name b2c_demo_store \
  --db-user b2c_demo_store_user \
  --dry-run
```

Dry-run 不连接数据库，不写 env/Registry，不创建目录，不 Clone、Install、Migrate、Build、启动 PM2 或创建管理员。

### 数据库模式

```text
--manual-db
--auto-create-db
--database-url URL
```

- `--manual-db`：默认，适合 aaPanel 或已经人工创建数据库的场景；
- `--auto-create-db`：需要 MySQL 管理员权限，隐藏读取管理员密码；
- `--database-url`：支持但可能泄漏 shell history，生产环境优先使用交互式隐藏输入。

数据库和管理员密码没有普通 CLI 参数。`--admin-password` 会被拒绝。

### 购物车与价格

```text
--enable-cart
--show-prices
```

只有两个开关同时启用时才打开完整购买路径。默认空白站关闭购物车与价格。

### 底层安装脚本

`install-client-site.sh` 是高级底层入口，真实安装必须提供预先创建的安全 env：

```text
--site
--domain
--port
--env-file
```

它会拒绝覆盖已有 app/data/`.env` 或同名 PM2，验证 env 的数据库、域名和数据路径隔离，然后 Clone、安装依赖、生成 Prisma Client、执行 Migration、Build 并启动：

```text
node_modules/next/dist/bin/next start -H 127.0.0.1 -p <port>
```

客户站不能依赖仓库默认 `pnpm start`，因为该命令固定使用 3000。

### PM2 systemd 开机自启

安装脚本会执行 `pm2 start` 和 `pm2 save`，但不会自动创建 systemd 开机自启服务。

安装站点并确认实际 PM2 运行用户后，在该用户会话中执行：

```bash
pm2 startup
```

PM2 会输出一条包含当前用户、Node 路径与 HOME 的命令。阅读并执行 PM2 自己生成的命令，不要写死用户名、HOME 或 `pm2-*.service` 名称。完成后再次执行：

```bash
pm2 save
```

检查：

```bash
systemctl list-unit-files | grep -E '^pm2-'
systemctl list-units --type=service | grep pm2
pm2 status
```

首次正式上线前应在计划维护窗口执行重启恢复测试，确认 PM2、Nginx、本机 MySQL（如有）、本机端口和 HTTPS 自动恢复。完整步骤见[全新 VPS 安装](../../docs/zh/install-new-vps.md)和[上线检查](../../docs/zh/launch-checklist.md)。

## `sitectl.sh`：统一生命周期入口

```bash
scripts/client-sites/sitectl.sh --help
```

支持：

```text
status
list
update SITE
configure-google SITE
audit SITE
init-brand SITE
logs SITE
```

### Status

```bash
scripts/client-sites/sitectl.sh status
```

显示 role、domain、Commit、PM2、port 和 localhost health，不读取或打印 Secret。

### Update

```bash
scripts/client-sites/sitectl.sh update <site>
```

默认启用严格品牌审计，默认目标为 `origin/main`。production/client 要求输入 `UPDATE <site>`。

指定 ref：

```bash
scripts/client-sites/sitectl.sh update <site> --ref origin/main
scripts/client-sites/sitectl.sh update <site> --ref <commit>
```

`--yes` 会跳过文字确认，只用于已经由可信上层流程确认过的操作。

底层流程见[更新文档](../../docs/zh/update-site.md)。`update-site.sh` 支持：

```text
--ref
--skip-backup
--audit
--strict-brand
--forbidden-domain
--init-brand
--force-init-brand
--yes
--dry-run
```

`--skip-backup` 不推荐。Migration 不自动回滚，Build 成功前不操作 PM2。Build 成功后，更新流程会验证 Next.js 启动文件，删除并重新创建**当前站点 Registry 指定的 PM2 进程**，而不是使用可能保留旧业务环境变量的 `pm2 restart --update-env`。新进程在最小化环境中启动，由 Next.js 从当前站点目录的 `.env` 重新加载配置；其它站点 PM2 不受影响。

### Configure Google OAuth

```bash
scripts/client-sites/sitectl.sh configure-google <site>
```

每个客户站必须使用独立的 Google OAuth Client。命令会显示 Registry 域名和以下 Google Cloud 配置：

```text
Authorized JavaScript origin:
https://<domain>

Authorized redirect URI:
https://<domain>/api/auth/callback/google
```

启用时，Client Secret 通过隐藏终端输入读取，不作为命令行参数，也不打印到配置日志。命令会：

1. 在 `/var/lib/b2c-sites/<site>/backups/<UTC timestamp>-google-oauth.<random>/site.env` 创建 0600 的 `.env` 备份；
2. 原子更新目标站点 `.env`，保留其它变量、owner/group，并确保三个 Google Key 各只有一条；
3. 干净重建且只重建该站点的 PM2 进程；
4. 执行 `pm2 save`、本机端口检查、公开首页检查和站点 Audit；
5. PM2 创建或本机健康失败时恢复刚创建的 `.env` 备份，再干净重建旧配置的目标进程；
6. 公开首页或 Audit 失败时保留本机已验证的新配置、返回非零并要求人工处理，避免因无关 DNS、TLS 或既有审计问题错误回退 OAuth。

应以该站点实际 PM2 用户运行 `sitectl`。干净启动会保留该用户的 `HOME`、`USER`、`LOGNAME`、`SHELL`、`PATH` 和 `PM2_HOME`，因此兼容 NVM 安装的 Node/PM2，但不会继承 Google、支付、SMTP 等业务变量。

选择禁用时只写入：

```text
ENABLE_GOOGLE_LOGIN=false
```

已有 Client ID 和 Client Secret 默认保留，方便以后重新启用。凭据只存在站点服务器 `.env`，不存数据库；后台“登录与注册”页面只显示掩码和配置状态。

### Audit

```bash
scripts/client-sites/sitectl.sh audit <site>
```

审计 Registry、公开 env、跨站域名、数据库文本/JSON、Robots、Sitemap、Canonical、Open Graph、可见品牌、空联系方式、PM2 和本机健康。

`FAIL` 返回 1；只有 WARN 时返回 0，但仍需人工阅读。

### Logs

```bash
scripts/client-sites/sitectl.sh logs <site>
scripts/client-sites/sitectl.sh logs <site> --lines 250
```

输出最新 update/audit 日志及 `update-current.record`。重点看：

```text
failed_step
failed_command
exit_code
migrations_started
pm2_restarted
```

标准路径：

| 内容 | 路径 |
|---|---|
| 更新日志 | `/var/lib/b2c-sites/<site>/logs/update-*.log` |
| 当前记录 | `/var/lib/b2c-sites/<site>/logs/update-current.record` |
| 审计日志 | `/var/lib/b2c-sites/<site>/logs/audit-*.log` |
| 备份 | `/var/lib/b2c-sites/<site>/backups/<UTC timestamp>/` |
| Google 配置备份 | `/var/lib/b2c-sites/<site>/backups/<UTC timestamp>-google-oauth.<random>/site.env` |
| Google 配置日志 | `/var/lib/b2c-sites/<site>/logs/google-oauth-config-*.log` |

### Init Brand

```bash
scripts/client-sites/sitectl.sh init-brand <site>
scripts/client-sites/sitectl.sh init-brand <site> --dry-run
```

默认只补齐缺失设置。只有明确需要覆盖所列品牌内容时使用：

```bash
scripts/client-sites/sitectl.sh init-brand <site> --force
```

它不修改产品、订单、用户、管理员或支付设置。

## 迁移到另一台服务器

```bash
# 旧服务器
scripts/client-sites/sitectl.sh export --site <site> [--stop-site]
# 新服务器
scripts/client-sites/sitectl.sh import --package ~/<site>-migration-<时间>.tar [--replace]
```

`export-site.sh` 复用 `backup-client-site.sh`，再加上站点元数据（代号、域名、端口、目录、commit）打成一个带 `.sha256` 的迁移包。`import-site.sh` 先完成全部检查（命令、端口、PM2、目录权限、空数据库），确认后检出相同 commit、恢复文件、写 `.env`、导入数据库、构建、用 `pm2-site-runtime.sh` 启动并做本机健康检查。`--replace` 用于最终同步，覆盖前把现有内容导出到 `$HOME/b2c-replaced-sites/`。完整流程见[迁移文档](../../docs/zh/migrate-site.md)。

## 安全卸载

不记得站点代号、或想一次清理多个站点时，用扫描删除入口：

```bash
scripts/client-sites/sitectl.sh remove --scan     # 只列出本机真实存在的站点
scripts/client-sites/sitectl.sh remove --dry-run  # 走完选择流程，只打印计划
scripts/client-sites/sitectl.sh remove            # 按编号选择并删除
```

它扫描 Registry、`/opt/b2c-sites/*/app`、旧版 `/opt/b2c-store` 和 `b2c-*` PM2 进程，按编号选择站点和删除级别（1 停用归档 / 2 彻底删除），再逐个调用 `uninstall-client-site.sh`，每个站点仍需输入确认文字。彻底删除前可先做最终备份，备份移到 `$HOME/b2c-removed-site-backups`，不会随数据目录一起删除。数据库永不自动删除，脚本只打印库名和 `DROP DATABASE` 指南。

已知站点代号时，也可以直接调用单站卸载脚本。始终先预览：

```bash
scripts/client-sites/uninstall-client-site.sh --site <site> --dry-run
```

默认正式卸载：

```bash
scripts/client-sites/uninstall-client-site.sh --site <site>
```

默认停止并删除指定 PM2，将 app 移到：

```text
/opt/b2c-sites/.trash/<site>-<UTC timestamp>
```

并归档 Registry。数据库、data、uploads、private、backups、logs、外部 env 和管理员凭据全部保留。

危险参数：

```text
--allow-production
--remove-data
--remove-env
--drop-database
```

`--drop-database` 只打印人工删除指南，永不执行 `DROP DATABASE` 或 `DROP USER`。完整边界见[安全卸载](../../docs/zh/uninstall-site.md)。

## Nginx、DNS 和 SSL

生命周期脚本不会创建 aaPanel 网站、Nginx server block、DNS、Cloudflare 或证书。反向代理必须指向安装报告中的：

```text
http://127.0.0.1:<port>
```

不要向公网开放该端口，不要直接公开 private 目录。配置步骤见[全新 VPS 安装](../../docs/zh/install-new-vps.md)。

## 交互式多站更新工具

仓库还保留：

```text
scripts/deploy/deploy-with-client-prompt.sh
scripts/client-sites/update-client-sites-interactive.sh
```

它们适用于已经建立测试站/客户站运维约定的 VPS。全新单客户站首次部署不需要安装这些快捷命令。

## 只读与语法检查

```bash
bash -n scripts/client-sites/*.sh
scripts/client-sites/install.sh --help
scripts/client-sites/client-site-wizard.sh --help
scripts/client-sites/install-client-site.sh --help
scripts/client-sites/sitectl.sh --help
scripts/client-sites/update-site.sh --help
scripts/client-sites/uninstall-client-site.sh --help
scripts/client-sites/audit-site.sh --help
scripts/client-sites/list-sites.sh --help
```

不要在文档验证时运行真实 install、update、uninstall 或 audit。
