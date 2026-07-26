# 日常更新、状态、日志与审计

本文适用于已经通过安装向导注册的站点。所有命令在主控仓库 `/opt/b2c-store` 执行。

## 1. 唯一推荐的日常更新入口

```bash
cd /opt/b2c-store
scripts/client-sites/sitectl.sh update <site>
```

`<site>` 是站点代号，不是域名。不要把 `shop.example.com` 当作 site。

日常发布不建议手工依次执行：

```text
git pull
pnpm install
pnpm prisma migrate deploy
pnpm build
pm2 restart
```

这些底层命令不是永远禁止，而是 `sitectl` 已提供备份、顺序控制、失败记录、健康检查和审计，日常更新应使用受保护流程。

## 2. 标准更新流程

先更新主控仓库的远程引用：

```bash
cd /opt/b2c-store
git fetch origin main
```

检查当前注册站点：

```bash
scripts/client-sites/sitectl.sh status
```

更新一个站点：

```bash
scripts/client-sites/sitectl.sh update <site>
```

`production` 和 `client` 角色默认要求输入：

```text
UPDATE <site>
```

更新成功后再次审计：

```bash
scripts/client-sites/sitectl.sh audit <site>
```

## 3. Ref、分支和 Commit

默认目标是：

```text
origin/main
```

显式部署 `origin/main`：

```bash
scripts/client-sites/sitectl.sh update <site> --ref origin/main
```

部署指定 Commit：

```bash
scripts/client-sites/sitectl.sh update <site> --ref <commit>
```

`<commit>` 应是已经推送到远程且该站点仓库可以解析的完整 SHA。

预览更新计划：

```bash
scripts/client-sites/update-site.sh \
  --site <site> \
  --ref origin/main \
  --audit \
  --strict-brand \
  --dry-run
```

`update-site.sh` 是底层高级入口；普通运维使用 `sitectl.sh update`。

## 4. `--yes` 的风险

```bash
scripts/client-sites/sitectl.sh update <site> --yes
```

`--yes` 会跳过 production/client 的文字确认，只适合已经在可信自动化流程中明确确认目标站点的情况。人工操作正式站不要为了省一步而默认使用。

## 5. 更新脚本实际执行内容

标准更新按顺序：

1. 读取 Registry，检查站点路径、端口、PM2、命令和 Git 工作区；
2. 创建数据库、uploads、private 和 env 的更新前备份；
3. Git fetch 并解析目标 ref；
4. 以 detached HEAD 检出精确 Commit；
5. `pnpm install --frozen-lockfile`；
6. `pnpm exec prisma generate`；
7. `pnpm exec prisma migrate deploy`；
8. `pnpm build`；
9. Build 成功后先验证 Next.js 启动文件，再删除并干净重建指定 PM2；
10. `pm2 save`；
11. 检查 `http://127.0.0.1:<port>`；
12. 写回 Registry 并执行严格品牌/域名审计。

更新不会自动回滚数据库，也不承诺零停机。

更新流程不会继续使用：

```bash
pm2 restart <name> --update-env
```

已有 PM2 进程可能保存早期注入的业务环境变量；如果新 Shell 没有显式清除这些变量，`--update-env` 不能保证它们从进程定义中消失，旧值可能覆盖 Next.js 从站点 `.env` 读取的新值。当前流程只删除 Registry 指定的 PM2 名称，并在最小化进程环境中使用当前站点的 Next.js、cwd、`127.0.0.1` 和 Registry 端口重新创建。它不会删除、重启或更改其它客户站进程。

如果创建新进程失败，更新日志会记录：

```text
failed_step=pm2 clean rebuild
pm2_restarted=false
```

此时不会自动回滚数据库。先读取日志并检查 Next.js 构建产物、PM2 用户、站点 `.env` 和端口，不要手工启动一个名称或端口不同的进程掩盖问题。

## 6. 配置 Google OAuth

已注册站点使用：

```bash
scripts/client-sites/sitectl.sh configure-google <site>
```

命令会根据 Registry 域名显示：

```text
https://<domain>
https://<domain>/api/auth/callback/google
```

把第一行配置为 Google Cloud 的 Authorized JavaScript origin，把第二行配置为 Authorized redirect URI。每个站点必须使用自己的 OAuth Client，不要在客户站之间共用 Client Secret。

启用时输入：

- Google Client ID；
- 隐藏输入的 Google Client Secret。

禁用时选择 `n`，命令只将 `ENABLE_GOOGLE_LOGIN` 设为 `false`，默认保留现有凭据。配置不执行依赖安装、Build 或 Prisma Migration，只备份并原子更新 `.env`，然后干净重建目标 PM2，执行本机、公开首页和 Audit 检查。

回退规则：

- PM2 创建失败或本机端口健康失败：恢复本次 `.env` 备份，以最小环境重新创建旧配置的目标进程，执行 `pm2 save` 和本机健康检查；
- 公开首页或 Audit 失败：新配置已经通过本机健康，不自动回退；命令返回非零并保留日志，避免 DNS、TLS 或既有 Audit FAIL 导致错误回退；
- 任何情况都不回滚代码、数据库或 Migration。

以该站点实际 PM2 用户运行命令。干净创建会显式保留 `HOME`、`USER`、`LOGNAME`、`SHELL`、`PATH`、`PM2_HOME` 和 `NODE_ENV=production`，支持 NVM 中的 Node/PM2，同时不继承旧业务环境变量。

不要：

- 把 Secret 写进命令参数或 Shell history；
- `source .env`；
- 把完整 `.env` 或配置日志粘贴到公开渠道；
- 在后台页面寻找 Secret，后台只提供只读状态。

## 7. Build 或 Migration 失败

第一步：

```bash
scripts/client-sites/sitectl.sh logs <site>
```

该命令显示：

- 最新 update log；
- `update-current.record`；
- 最新 audit log；
- `failed_step`；
- `failed_command`；
- `exit_code`；
- `migrations_started`；
- `pm2_restarted`；
- log 文件路径。

标准位置：

```text
/var/lib/b2c-sites/<site>/logs/update-*.log
/var/lib/b2c-sites/<site>/logs/update-current.record
/var/lib/b2c-sites/<site>/logs/audit-*.log
/var/lib/b2c-sites/<site>/backups/<UTC timestamp>/
```

### Build 失败

Build 成功前脚本不会重启 PM2，旧进程通常继续使用上一次成功构建。不要为了“试一下”手工重启失败构建。

### Migration 已开始

如果记录显示：

```text
migrations_started=true
```

不要只回退 Git，也不要盲目重跑。先检查：

1. 失败的具体 Migration；
2. `pnpm prisma migrate status`；
3. 更新前备份；
4. 数据库是否已发生部分结构变化；
5. 应修复向前还是从验证过的备份恢复。

数据库回滚永不自动执行。恢复前必须再次备份当前状态，详见[备份与恢复](../backup-and-restore.md)。

## 8. 状态和日志

```bash
scripts/client-sites/sitectl.sh status
```

输出站点角色、域名、Commit、PM2、端口和本机健康状态。

```bash
scripts/client-sites/sitectl.sh logs <site>
scripts/client-sites/sitectl.sh logs <site> --lines 250
```

不要把完整日志粘贴到公开渠道；先确认其中没有域名以外的客户信息。

## 9. 站点审计

```bash
scripts/client-sites/sitectl.sh audit <site>
```

production/client 会自动使用 strict-brand。审计检查：

- Registry 与公开 URL；
- 其它站点域名残留；
- 数据库文本/JSON 中的品牌和域名；
- Robots、Sitemap、Canonical 和 Open Graph；
- Header、Footer、Organization 与空联系方式链接；
- PM2 和本机端口。

`FAIL` 返回非零退出码，不能上线。`WARN` 不一定阻塞，但必须理解原因。

## 10. 更新后人工验证

至少检查：

- `git rev-parse HEAD` 是否为目标 Commit；
- PM2 是否 online；
- 本机端口是否返回；
- HTTPS 首页与后台；
- 登录、语言、产品、上传和 Contact；
- Sitemap、Robots、Canonical 与 hreflang；
- `sitectl.sh audit <site>` 无 FAIL。

完整清单见[新站上线检查](launch-checklist.md)。
