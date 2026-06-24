# 客户独立实例部署标准（Phase 1）

本文面向需要管理目录、MySQL、PM2、Nginx、备份和迁移的部署人员。第一次使用时，先阅读根目录 [`README.md`](../README.md)；日常操作命令请看 [`scripts/client-sites/README.md`](../scripts/client-sites/README.md)。本文件保留高级实现细节和故障恢复边界。

快速导航：

- 新站安装：第 4 节；
- Nginx / DNS / SSL：第 6 节；
- PM2 与端口：第 7 节；
- 更新、日志与审计：第 8 节；
- 备份：第 9 节；
- 跨 VPS 恢复：第 10 节；
- 回滚原则：第 13 节。

## 1. 定位与原则

本项目的商业交付模式是**单商户、独立部署版**，不是 SaaS，也不是数据库层或应用层多租户。无论客户先托管在共享服务器，还是直接购买自己的 VPS，都必须从第一天遵守：

- 一个客户一个代码实例；
- 一个客户一个 MySQL 数据库和数据库用户；
- 一个客户一个 uploads、private、backups、logs 目录；
- 一个客户一个 PM2 进程和本机端口；
- 一个客户一个域名、Nginx server block 和 SSL 证书；
- 支付、邮件、通知、OAuth 和加密密钥全部客户独立。

严禁多个客户共享数据库、`.env`、uploads 或 private files。`ssrchina.com` 继续使用现有 `/opt/b2c-store`、`/var/lib/b2c-store` 和 3000 端口；生命周期脚本只把它作为受保护的测试站进行更新/状态管理，绝不通过卸载流程移动或删除主控仓库。

## 2. 标准命名与目录

以 `client-a` 为例：

| 资源 | 标准值 |
|---|---|
| Site slug | `client-a` |
| 应用目录 | `/opt/b2c-sites/client-a/app` |
| 数据根目录 | `/var/lib/b2c-sites/client-a` |
| 上传目录 | `/var/lib/b2c-sites/client-a/uploads` |
| 私有文件 | `/var/lib/b2c-sites/client-a/private` |
| 备份目录 | `/var/lib/b2c-sites/client-a/backups` |
| 日志目录 | `/var/lib/b2c-sites/client-a/logs` |
| 临时上传 | `/var/lib/b2c-sites/client-a/temp/uploads` |
| 数据库 | `b2c_client_a` |
| 数据库用户 | 建议 `b2c_client_a_user` |
| PM2 名称 | `b2c-client-a` |
| 端口 | `3001` |

生命周期相关文件位置：

| 内容 | 标准位置 | 是否包含敏感信息 |
|---|---|---|
| 站点 registry | `$HOME/b2c-client-envs/sites/client-a.site.env` | 否，仅路径、域名、PM2、端口、ref |
| 安装源 env | `$HOME/b2c-client-envs/client-a.env` | 是，必须 0600 |
| 应用 env | `/opt/b2c-sites/client-a/app/.env` | 是，必须保护 |
| 更新日志 | `/var/lib/b2c-sites/client-a/logs/update-*.log` | 不应包含 secret |
| 更新状态记录 | `/var/lib/b2c-sites/client-a/logs/update-current.record` | 否 |
| sitectl 审计日志 | `/var/lib/b2c-sites/client-a/logs/audit-*.log` | 不应包含 secret |
| 版本化备份 | `/var/lib/b2c-sites/client-a/backups/<UTC timestamp>/` | 是，包含受保护 env 副本 |

registry 不是 `.env` 的替代品。它只帮助脚本找到正确的站点，绝不能加入数据库密码、管理员密码、OAuth token、支付密钥或加密密钥。

Site slug 只允许 1–23 位小写字母、数字和内部短横线（兼容自动生成的 MySQL 用户名长度）；数据库名将短横线转换为下划线。端口需要人工确认未被占用：当前主站 3000，第一个客户可从 3001 开始，之后 3002、3003 递增。端口不是租户标识，不要在公网安全组开放，只监听 `127.0.0.1`。

同一台 VPS 的端口规划示例：

| 站点 | 本机监听地址 |
|---|---|
| `ssrchina.com` | `127.0.0.1:3000` |
| `coldshrink.xyz` | `127.0.0.1:3001` |
| `next-client.com` | `127.0.0.1:3002` |
| 另一个客户站 | `127.0.0.1:3003` |

部署新客户时推荐省略 `--port`，由向导通过 `ss -lntH` 从 3001 起选择第一个空闲端口。手动指定端口时，向导和底层安装脚本都会在创建目录、env 或数据库前拒绝已占用端口。aaPanel/Nginx 始终反向代理到该客户独立的 `http://127.0.0.1:<PORT>`。

共享服务器临时托管时也不得简化上述隔离。服务器 root、aaPanel 管理员、MySQL root 和其它客户目录只由运维方管理。

## 3. 环境配置标准

先为每个客户创建一个安全的本地 env 文件，再通过安装脚本的 `--env-file` 传入。安装脚本会以 0600 权限复制为客户应用的 `.env`，并额外生成不含真实密钥的 `.env.client.generated` 供核对。已有 `.env` 永不覆盖。

项目实际使用的核心变量包括：

```dotenv
NODE_ENV=production
APP_URL=https://clientdomain.com
NEXT_PUBLIC_SITE_URL=https://clientdomain.com
NEXTAUTH_URL=https://clientdomain.com
AUTH_SECRET=unique_customer_secret
NEXTAUTH_SECRET=unique_customer_secret
APP_ENCRYPTION_KEY=unique_customer_32_byte_base64_key
DATABASE_URL=<customer-specific-mysql-connection-url>

UPLOAD_BASE_DIR=/var/lib/b2c-sites/client-a
PRODUCT_IMAGE_DIR=/var/lib/b2c-sites/client-a/uploads/products/images
DIGITAL_FILE_DIR=/var/lib/b2c-sites/client-a/private/digital-files
TEMP_UPLOAD_DIR=/var/lib/b2c-sites/client-a/temp/uploads
```

支付、邮件和 OAuth 变量沿用仓库 `.env.example`。每个客户必须使用自己的 `DATABASE_URL`、`AUTH_SECRET`、`APP_ENCRYPTION_KEY`、支付账号、Webhook、Gmail App Password 和通知配置。绝不复制 `ssrchina.com` 或其他客户的 secrets。后台保存的支付/通知配置也属于该实例，不跨站共享。

MySQL 数据库与最小权限用户建议先在 aaPanel 创建；脚本不假设拥有 MySQL root 权限。数据库使用 `utf8mb4` 字符集和排序规则，数据库用户只授权自己的数据库。

## 4. 推荐：客户站点安装向导

新客户优先使用交互式向导。向导只负责收集和校验配置、创建独立数据库与 env，然后调用现有 `install-client-site.sh`；clone、依赖安装、migration、build 和 PM2 启动仍由底层脚本统一维护。

```bash
cd /opt/b2c-store
scripts/client-sites/install.sh
```

`install.sh` 是稳定的一键入口，参数会原样交给 `client-site-wizard.sh`，不会重复实现安装逻辑。安装、migration、构建、PM2 启动和可选初始管理员全部成功后，向导会把非敏感站点信息写入 `$HOME/b2c-client-envs/sites/<site>.site.env`；目录权限为 0700，文件权限为 0600，不含数据库 URL、密码、token 或管理员凭据。

向导依次执行环境检查，再询问 site slug、主域名、www、空闲端口、Git ref/repo、应用与数据根目录以及数据库模式。默认 repo 适配服务器 SSH alias：`github-b2c-store:wwintj/b2c-store`。正式客户建议把 ref 固定到已验证 tag，而不是长期跟随 `main`。

启动时会检查 `git`、`node`、`pnpm`、`pm2`、`mysql`、`openssl` 和 `ss`，并提示是否检测到常见 aaPanel 目录及 `/opt/b2c-store`。正式安装缺少依赖时会在任何服务器变更前停止；dry-run 只显示缺失项，方便先审阅计划。

### 4.1 先执行 dry-run

dry-run 会打印应用目录、数据目录、数据库、数据库用户、PM2、端口及 Nginx 反代计划，但不会创建数据库、目录或 env，也不会 clone、install、migrate、build 或启动 PM2。参数齐全时不会询问 MySQL 管理员密码：

```bash
scripts/client-sites/client-site-wizard.sh \
  --site test-client \
  --domain example.com \
  --port 3001 \
  --ref main \
  --repo github-b2c-store:wwintj/b2c-store \
  --auto-create-db \
  --dry-run
```

### 4.2 三种数据库模式

向导提供明确菜单，默认推荐第一种：

1. **aaPanel / 手动数据库**：数据库、独立用户和密码已经由 aaPanel 或 MySQL 管理员创建；
2. **自动创建数据库**：服务器已有 MySQL，由向导使用管理员凭据创建数据库和独立用户；
3. **直接输入 DATABASE_URL**：适合远程数据库、高级用户和迁移场景。

#### aaPanel / 手动数据库（推荐）

先在 aaPanel 创建数据库及仅授权该数据库的用户，再运行向导并选择模式 1。输入数据库 host（默认 `127.0.0.1`）、port（默认 `3306`）、数据库名、用户名和隐藏密码。向导使用 0600 临时 MySQL defaults file 执行连接测试；连接失败不会生成 env，并会提示检查数据库名、用户、密码、主机、端口和授权。

非交互参数示例（密码仍会隐藏询问，不能放在参数中）：

```bash
scripts/client-sites/client-site-wizard.sh \
  --site client-a \
  --domain clientdomain.com \
  --port 3001 \
  --manual-db \
  --db-host 127.0.0.1 \
  --db-port 3306 \
  --db-name b2c_client_a \
  --db-user b2c_client_a_user
```

#### 自动创建数据库

没有 aaPanel但已有 MySQL 时可选择模式 2 或 `--auto-create-db`。向导隐藏读取 MySQL 管理员密码，通过 0600 临时 defaults file 连接 MySQL，并自动生成 URL-safe 客户数据库密码、独立 `AUTH_SECRET` 和 `APP_ENCRYPTION_KEY`。管理员密码不会作为命令参数、不会写入客户 env，也不会出现在安装报告中。

向导优先使用 `utf8mb4_0900_ai_ci`；服务器不支持时回退 `utf8mb4_unicode_ci`。数据库和用户已存在时必须明确确认才会继续；创建及授权完成后还会使用新客户用户测试连接，通过后才生成 env。不要对共享用户或未知旧站使用该确认。

#### 直接输入 DATABASE_URL

模式 3 接受完整的 `mysql://user:password@host:port/database`，适合远程数据库或迁移。交互输入会隐藏，完整 URL 不会出现在计划或报告中；向导解析非敏感的 host、port、database、user 并测试连接。

虽然支持 `--database-url`，但生产环境不建议把真实 URL 放在命令行，因为 shell history 和进程信息可能泄漏凭据。优先使用交互式隐藏输入。

### 4.3 env 与安装输出

客户 env 保存到 `$HOME/b2c-client-envs/<site>.env`，目录权限为 0700，文件权限为 0600。已有文件不会静默覆盖。env 只作为安全安装源，不放进仓库；底层安装脚本会复制到客户应用目录并校验数据库、域名和数据目录隔离。每个实例必须设置自己的 `APP_URL`、`NEXT_PUBLIC_SITE_URL`、`NEXTAUTH_URL`、`SITE_NAME` 与 `NEXT_PUBLIC_SITE_NAME`。向导会收集站点/品牌名、SEO、首页、Footer、可选联系方式和 commerce 初始状态，并在新库中幂等创建缺失的基础设置；已经存在的管理员配置不会被覆盖。联系方式留空时，不渲染电话、WhatsApp 或微信浮动按钮，也不会生成 `tel:+86` / `wa.me/86`。

#### 初始管理员

向导默认询问是否创建初始后台管理员，并收集管理员邮箱、显示姓名（默认 `Super Admin`）以及两次隐藏输入的密码。管理员使用**邮箱**登录，姓名只是后台显示名；密码至少 12 位，不写入 `.env`，也不会出现在计划或日志中。

数据库 migration 和站点安装完成后，向导调用专用 `scripts/client-sites/create-admin-user.ts`，只 upsert 一个状态为 `active`、邮箱已验证的 `super_admin`。它不会创建示例分类、产品或默认业务数据。向导已经完成安装确认，因此会自动允许更新同邮箱用户，不会再次卡在 `[y/N]`。

脚本随后使用项目现有 `verifyPassword` 回验刚写入的密码，并只清理该邮箱的 `email` 和 `email_ip` 登录锁，不清理其他用户或共享 IP 锁。可以使用 `--skip-admin` 跳过，此时报告会提示尚未创建管理员。

创建成功后，向导将一次性交付凭据保存到 `$HOME/b2c-client-envs/<site>-admin-credentials.txt`。目录权限为 0700，文件权限为 0600；控制台只输出文件路径，不显示密码。凭据文件留在服务器本地，安全交付并确认客户首次登录修改密码后，应按运维策略转移或删除。

不要为了创建管理员运行 `pnpm prisma db seed`，因为完整 seed 还会写入示例分类、示例产品和默认设置。

安装报告会列出非敏感的路径、数据库名/用户、PM2 名称、端口、env 与管理员凭据文件路径，以及 curl、PM2 日志、备份和更新命令。数据库密码与 secrets 永不输出。

向导不会配置 DNS、aaPanel、Nginx 或 SSL。安装后仍需手动完成：

1. 为主域名（以及启用的 www 域名）创建 aaPanel 网站；
2. 反向代理到报告中的 `http://127.0.0.1:<port>`；
3. 配置 DNS A 记录并申请独立 SSL；
4. 用本机 curl、公网 HTTPS 和 PM2 logs 验证；
5. 测试后台登录、上传、下单、通知和客户独立备份。

完整参数可查看：

```bash
scripts/client-sites/install.sh --help
```

### 4.4 全新 VPS 与常见排查

本向导不是 server bootstrap，不会安装 Node.js、pnpm、PM2、MySQL、Git、aaPanel、Nginx 或 SSL。全新 VPS 必须先准备运行环境并 clone 仓库；后续可以单独设计 `server-bootstrap.sh`，但不属于当前向导。

常见问题：

- **数据库连接失败**：核对 host/port、数据库名、用户名、密码及 aaPanel 授权；远程 MySQL 还需检查监听地址和防火墙；
- **缺少 pnpm / PM2 / Node / Git**：先完成 Node 运行环境和全局工具安装，再重启向导；
- **缺少 mysql**：安装 MySQL Client；即使使用远程数据库，向导也需要客户端执行安全连接测试；
- **缺少 ss**：安装 `iproute2`，否则无法可靠检测本机端口；
- **端口被占用**：改用向导从 3001 起检测到的空闲端口；
- **env 已存在**：确认是否为同一客户及正确配置；向导不会静默覆盖；
- **aaPanel 已建库但连接失败**：重点检查绑定用户名、密码和该用户是否拥有目标数据库权限。

### 4.5 已有站点补建管理员

已有客户站不需要运行完整 seed。拉取包含专用脚本的代码后，在客户应用目录使用隐藏输入。不要直接执行 `.ts` 文件；正确方式是 `pnpm exec tsx scripts/client-sites/create-admin-user.ts`：

```bash
cd /opt/b2c-sites/coldshrink/app

read -r -p "Admin email: " SEED_ADMIN_EMAIL
read -r -p "Admin name [Super Admin]: " SEED_ADMIN_NAME
SEED_ADMIN_NAME="${SEED_ADMIN_NAME:-Super Admin}"
read -r -s -p "Admin password: " SEED_ADMIN_PASSWORD
echo

export SEED_ADMIN_EMAIL SEED_ADMIN_NAME SEED_ADMIN_PASSWORD
SEED_ADMIN_ALLOW_EXISTING_UPDATE=true \
  pnpm exec tsx scripts/client-sites/create-admin-user.ts
unset SEED_ADMIN_EMAIL SEED_ADMIN_NAME SEED_ADMIN_PASSWORD
```

手动运行时，若不设置 `SEED_ADMIN_ALLOW_EXISTING_UPDATE=true`，脚本会对已有邮箱进行保护性确认；设置后可免交互更新姓名、密码、角色、状态和邮箱验证时间。脚本还会回验密码并清理该邮箱相关登录锁，成功后通过 `https://客户域名/admin` 登录。邮箱必须完整输入，密码至少 12 位，禁止把密码粘贴到聊天、工单或命令行参数。

若要像向导一样留存一次性交付凭据，应在服务器安全目录创建 0600 文件，绝不能提交到 Git。登录成功后建议立即修改密码。

客户交付清单应记录：

- 初始后台地址：`https://客户域名/admin`；
- 管理员邮箱（登录账号）；
- 初始密码仅通过安全渠道单独交付，不写入部署文档或工单；
- 提醒客户首次登录后立即修改密码。

### 4.6 推荐的新站交付流程

新客户站统一运行 `scripts/client-sites/install.sh`。该入口委托现有向导，依次选择空闲端口、配置并验证数据库、生成隔离 env、执行 migration/build、启动独立 PM2、创建或更新管理员、验证密码、清理该邮箱登录锁，最后输出 `https://客户域名/admin`、0600 凭据文件和站点 registry 路径。无需再手工执行 Prisma seed 或直接运行 TypeScript 文件。

## 5. 手动安装流程

1. 确认域名、site slug、独立端口和数据库名。
2. 在 aaPanel/MySQL 创建 `b2c_client_a` 及独立用户。
3. 准备客户专属 env 文件，并设置 0600 权限。
4. 先执行 dry-run：

```bash
scripts/client-sites/install-client-site.sh \
  --site client-a \
  --domain clientdomain.com \
  --port 3001 \
  --repo https://github.com/wwintj/b2c-store.git \
  --ref v1.0.0 \
  --env-file /root/client-a.env \
  --dry-run
```

5. 检查计划后移除 `--dry-run`。脚本会创建隔离目录、拉取代码、复制 env、安装依赖、生成 Prisma Client、执行 migration、构建并启动独立 PM2 进程。
6. 配置 Nginx、SSL 和 DNS。
7. 验证首页、后台登录、上传、支付沙箱、邮件、备份和 PM2 日志。
8. 安全删除或转移 `/root/client-a.env` 临时源文件。

安装脚本拒绝已有应用或数据目录，不会删除或“接管”旧站。需要恢复/续装时应由运维人员先检查现场，不要通过强制覆盖解决。

## 6. aaPanel、Nginx、DNS 与 SSL

### aaPanel

为 `clientdomain.com`（建议同时加入 `www.clientdomain.com`）新建独立站点：

- 反向代理目标：`http://127.0.0.1:3001`；
- 为两个域名单独申请 SSL；
- DNS A 记录指向服务器公网 IP；
- 不与 `ssrchina.com` 共用站点或反向代理规则。

### 命令行 Nginx 示例

```nginx
server {
    listen 80;
    server_name clientdomain.com www.clientdomain.com;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

启用配置并验证 `nginx -t` 后 reload，再通过 Certbot 或面板申请证书。每个客户使用独立 server block，不能把多个域名指向同一个客户端口。

## 7. PM2 与进程隔离

安装脚本在客户数据目录生成 `/var/lib/b2c-sites/<site>/pm2.config.cjs`，但首次启动会直接调用客户应用内的 Next.js 二进制，等价命令为：

```text
pm2 start node_modules/next/dist/bin/next --name b2c-<site> --cwd /opt/b2c-sites/<site>/app -- start -H 127.0.0.1 -p <port>
```

客户站不得依赖 `pnpm start`，因为仓库默认 start 命令固定使用 3000。显式传入 `-p <port>` 才能保证每个实例监听自己的端口，并且只绑定 `127.0.0.1`。PM2 名称固定为 `b2c-<site>`，例如 `b2c-client-a`；安装时如果同名进程已经存在，脚本会停止而不会替换它。排查时只操作指定进程：

```bash
pm2 status b2c-client-a
pm2 logs b2c-client-a --lines 100
```

### 7.1 首次真实部署故障记录

首个独立客户站部署验证了两项不能依赖本地假设的行为：

- `pnpm --dir <app> prisma generate` 在真实 VPS 上可能被 pnpm 误解析并触发 `EACCES`。安装和更新脚本现在进入客户应用目录后执行 `pnpm exec prisma generate`、`pnpm exec prisma migrate deploy` 与 `pnpm build`；
- `pnpm start` 会执行 package.json 中固定为 3000 的 start 命令，与主站冲突。客户 PM2 现在直接运行 `node_modules/next/dist/bin/next start -H 127.0.0.1 -p <PORT>`。

如果 3000 和 3001 已占用，下一个客户应使用 3002；最稳妥的方式仍是省略 `--port` 让向导自动选择。

## 8. 站点生命周期与更新策略

### 8.1 角色与注册表

统一生命周期脚本识别三类角色：`test`、`production` 和 `client`。当前约定：

- `ssrchina` / `ssrchina.com`：测试站，应用 `/opt/b2c-store`、数据 `/var/lib/b2c-store`、PM2 `b2c-store`、端口 3000；
- `coldshrink` / `coldshrink.xyz`：正式站，应用 `/opt/b2c-sites/coldshrink/app`、数据 `/var/lib/b2c-sites/coldshrink`、PM2 `b2c-coldshrink`、端口 3001；
- 未来客户：默认角色 `client`，使用标准独立 app/data/PM2 路径。

已有 VPS 可补建两个已知站点的 registry，并查看所有站点与 PM2 状态：

```bash
scripts/client-sites/list-sites.sh --register-known
scripts/client-sites/list-sites.sh
```

registry 不存在时，脚本会使用已知站点默认值，或从标准客户目录和非敏感 env 字段推断；不会输出 secrets。

### 8.2 先测试站、后正式站

推荐策略：

- `ssrchina.com` 使用 `main`，作为主站/先行验证环境；
- 客户站固定稳定 tag，例如 `v1.0.0`、`v1.1.0`；
- 新功能先在主站验证，通过后打 tag，再逐个客户更新；
- 2C CPU 或共享服务器一次只 build 一个客户站，禁止并发部署。

标准发布流程：

```bash
cd /opt/b2c-store
git pull origin main

scripts/client-sites/sitectl.sh update ssrchina

# 浏览器检查测试站、后台、下单、上传和日志后再继续
scripts/client-sites/sitectl.sh update coldshrink
```

`sitectl update` 只更新指定 site，默认委托 `update-site.sh` 更新 `origin/main` 并执行 strict brand/domain audit；audit 会从 registry 自动推断其它站点域名。底层也支持 `--ref <tag|branch|commit>`、`--dry-run` 和 `--yes`。正式站默认必须输入 `UPDATE <site>`；`--yes` 只适合受控自动化，人工生产更新不建议使用。脚本记录旧 commit、目标 ref/commit，默认先执行完整备份，然后 fetch、checkout、install、Prisma generate、migrate、build；只有 build 成功后才重启指定 PM2，随后执行 `pm2 save`、本地健康检查、registry 写入和 audit。

每一步均输出 `[step NN]` 并写入 `$DATA_DIR/logs/update-*.log`；成功和失败都会维护 `update-current.record`。失败摘要包含 failed step、sanitized command、exit code、旧 commit、migration/PM2 状态和日志路径。使用 `scripts/client-sites/sitectl.sh logs <site>` 查看最新 update record/log 和 audit 结果。build 失败不会重启 PM2；数据库 migration 不自动回滚，必须通过经过验证的备份人工恢复。`--init-brand` 默认只补缺失设置，只有显式 `--force-init-brand` 才覆盖所列品牌设置。旧 `deploy-client-site.sh` 仅作为兼容 wrapper，统一委托 `update-site.sh`。

常用生命周期命令：

```bash
scripts/client-sites/sitectl.sh status
scripts/client-sites/sitectl.sh audit coldshrink
scripts/client-sites/sitectl.sh init-brand coldshrink
scripts/client-sites/sitectl.sh logs coldshrink
```

### 8.3 品牌初始化与覆盖边界

安装向导会自动创建缺失的站点名、Header、首页、Footer、Contact、SEO 和 commerce 初始设置。已有站点可幂等补齐：

```bash
scripts/client-sites/sitectl.sh init-brand <site>
```

该命令从 registry 和站点 env 读取 site、domain、URL 与显示名称；缺少必要信息时会停止，不会猜测其它客户品牌。只有明确需要替换现有基础品牌设置时才使用：

```bash
scripts/client-sites/sitectl.sh init-brand <site> --force
```

需要覆盖 SEO、首页或联系方式等更完整内容时，可在命令当前环境提供对应的 `CLIENT_SITE_*`、`CLIENT_BRAND_NAME`、`CLIENT_SEO_*`、`CLIENT_HOME_*`、`CLIENT_FOOTER_*`、`CLIENT_CONTACT_*` 变量。不要把这些变量写入仓库；初始化器不修改产品、订单、用户、管理员或支付密钥。

### 8.4 安全卸载

先 dry-run 再执行：

```bash
scripts/client-sites/uninstall-client-site.sh --site demo --dry-run
scripts/client-sites/uninstall-client-site.sh --site demo
```

默认安全卸载只停止并移除该 PM2 进程，将 app 移到 `/opt/b2c-sites/.trash/<site>-<UTC timestamp>`，并保留 data、uploads、private、backups、数据库、外部 env 和管理员凭据。正式站必须增加 `--allow-production` 并输入完整确认。危险参数 `--remove-data`、`--remove-env` 和 `--drop-database` 需要更强确认；数据库始终只输出人工核对指南，脚本不自动执行 DROP。

`ssrchina` 的 `/opt/b2c-store` 是主控仓库，卸载脚本永不移动或删除该目录，也拒绝删除其 data/env；确认后最多停止对应 PM2。卸载后 aaPanel/Nginx 网站、SSL 和 Cloudflare DNS 仍需人工核对并删除，脚本不会自动操作外部控制面。

完整生命周期说明见 `scripts/client-sites/README.md`。

### 8.5 品牌与域名隔离审计

新客户站并非只要独立数据库就完成隔离。sitemap、robots、canonical、Open Graph、支付回调和通知链接也必须来自该实例自己的 URL。`src/` 运行时代码禁止把 `ssrchina.com` 用作 fallback；它只可作为测试站说明出现在运维文档和 registry。生产运行缺少 `NEXT_PUBLIC_SITE_URL` / `APP_URL` / `NEXTAUTH_URL` 时应用会明确报错，不会静默使用其它站点域名。

安装或更新后优先执行：

```bash
scripts/client-sites/sitectl.sh audit coldshrink
scripts/client-sites/audit-site.sh --site client-a
scripts/client-sites/audit-site.sh --site coldshrink --forbidden-domain ssrchina.com
scripts/client-sites/audit-site.sh --site coldshrink --forbidden-domain ssrchina.com --strict-brand
```

审计会核对 registry、公开 env key、runtime source、数据库文本/JSON 列、线上 robots/sitemap、首页 canonical/OG/Twitter metadata、Header/Footer/Organization 通用品牌、无效 `tel:+86` / `wa.me/86`、PM2 与本地健康检查。其它 registry 域名会自动加入 forbidden domains；docs 不属于 runtime source，因此测试站说明不会造成 FAIL。production/client 使用 `--strict-brand` 时，残留 `B2C Store` 会从 WARN 升级为 FAIL。只要出现任何 `FAIL` 就不能上线。

已有 coldshrink 若仍显示通用品牌，可在 `/opt/b2c-sites/coldshrink/app` 使用 `CLIENT_SITE_*` / `CLIENT_BRAND_NAME` / `CLIENT_SEO_*` / `CLIENT_HOME_*` / `CLIENT_FOOTER_*` 环境变量运行 `pnpm exec tsx scripts/client-sites/initialize-site-settings.ts --force`。先加 `--dry-run` 核对摘要；force 只覆盖明确列出的站点基础、Header、首页、SEO、Footer、Contact 和 cart setting，不修改产品、订单、用户、管理员或支付密钥。完整可复制命令见 `scripts/client-sites/README.md`。

审计不会打印 DATABASE_URL、数据库密码、token、secret、管理员凭据或命中的数据库字段内容；`.env` 和数据库凭据也不得粘贴到聊天、工单或 GitHub issue。`coldshrink.xyz` 的 APP/NEXT_PUBLIC/NEXTAUTH URL、sitemap、robots、canonical 和 OG 必须全部指向 `coldshrink.xyz`。

## 9. 备份策略

每次 migration 前必须备份。建议：

- 每日数据库备份；
- 每日或按变更备份 uploads/private；
- 每次部署前完整备份；
- 备份保存在客户独立目录，并额外同步到异机/对象存储；
- 定期执行恢复演练，而不是只检查文件存在。

```bash
scripts/client-sites/backup-client-site.sh \
  --site client-a \
  --database b2c_client_a
```

每次备份生成独立 UTC 时间目录，包含：

- `database.sql.gz`（经 gzip 和表结构验证）；
- `uploads.tar.gz`；
- `private.tar.gz`；
- `site.env`（0600，含敏感信息，必须加密传输和存储）；
- `manifest.txt`（site、数据库、时间、commit、文件清单，不含密钥）。

不要把备份、`.env`、uploads 或 private files 提交到 Git。

## 10. 迁移到客户自己的 VPS

独立实例迁移只需要同版本代码、`.env`、数据库、uploads/private、PM2/Nginx 配置：

1. 记录旧站 commit/tag，并降低 DNS TTL。
2. 在旧服务器执行完整备份，验证 gzip 和归档文件。
3. 新 VPS 安装 Node.js、pnpm、MySQL Client/Server、Nginx、PM2；aaPanel 可选。
4. 在新服务器拉取**相同 tag/commit**，不要先升级版本。
5. 创建独立数据库/用户并导入 `database.sql.gz`。
6. 恢复 uploads 和 private 到标准数据目录。
7. 安全复制 `.env`，修改域名、DATABASE_URL 和目录路径；生成新的服务器级权限。
8. 执行 `pnpm install --frozen-lockfile`、`pnpm prisma generate`、`pnpm prisma migrate deploy`、`pnpm build`。
9. 按独立端口启动 PM2，配置 Nginx 和 SSL。
10. 在 hosts 或临时域名上验证首页、后台、上传、数字交付、Cart、Checkout、支付回调、邮件和备份。
11. 短暂停写/维护后做最终数据库与文件增量同步。
12. 切换 DNS，持续观察旧站和新站日志。
13. 若验证失败，DNS 回切旧服务器；数据库写入已经分叉时先停止下单并人工处理，不能盲目双向合并。

## 11. 客户权限边界

临时托管期间，客户可以获得网站后台账号、自己的域名、自己的站点数据，以及订单/产品/内容导出。客户不获得服务器 root、aaPanel 管理员、MySQL root、其它客户目录、`ssrchina.com` 配置或 GitHub 写权限（除非合同另有约定）。

后台管理员仍只能管理该独立实例中的数据。运维账号和客户后台账号分离；交付、迁移、备份下载要经过身份确认并使用加密通道。

## 12. VPS 配置建议

| 场景 | 配置 | 说明 |
|---|---|---|
| 极限最低 | 1C1G / 20GB SSD / 1–2GB Swap | 仅测试，不建议正式客户使用 |
| 实用最低 | 1C2G / 40GB SSD / 2GB Swap | 低流量、产品少、预算低；build 慢，MySQL 需轻量配置 |
| 推荐正式 | 2C4G / 60–80GB SSD / 2–4GB Swap | 大多数正式客户的推荐起点 |
| 舒适配置 | 2C8G / 80–100GB SSD / 4GB Swap | 图片/文章多、后台操作频繁或准备投放广告 |
| 高流量 | 4C8G 或 4C16G | 广告投放、订单和访问量明显增长 |

安装 aaPanel 建议至少 2C4G。1C2G 可以运行但构建较慢；图片多或计划投放广告优先 2C8G。多站共享服务器时需监控内存、磁盘、MySQL 连接、PM2 进程和备份空间，并严格串行 build。

## 13. 回滚与首发检查

回滚原则：先停写、判断是代码问题还是数据问题；代码回滚到记录的旧 commit，数据库只从已验证备份恢复；文件恢复需同时考虑数据库中的媒体引用。不要自动反向执行 migration。

更新失败后的判断顺序：

1. 运行 `scripts/client-sites/sitectl.sh logs <site>`，确认 `failed_step`；
2. 如果失败发生在 build 之前，PM2 不会被更新脚本重启，先修复代码或环境；
3. 如果 `migrations_started=false`，数据库尚未进入 migration 步骤；
4. 如果 `migrations_started=true`，先查看 migration 输出和本次备份，禁止盲目反向执行 SQL；
5. 如果 `pm2_restarted=true` 且 health/audit 失败，保留日志并检查 PM2、端口和公网代理；
6. 代码回退只能在确认数据库 schema 与旧代码兼容后进行；
7. 数据库恢复必须使用已验证的 `database.sql.gz`，并同步评估 uploads/private 与数据库引用的一致性。

首发检查：

- 域名、www、HTTPS 和反向代理正确；
- PM2 只监听客户端口且状态 online；
- `.env`、private、backups 权限为 0600/0700；
- 管理员账号、支付、邮件、Telegram 均为客户自己的配置；
- 上传、图片 variants、数字私有文件和下载授权正常；
- 下单、金额、支付回调、通知、订单后台正常；
- 数据库、uploads、private 可备份并可恢复；
- 客户无法访问服务器、其它站点或主站配置。

aaPanel 只是 Nginx/MySQL/SSL 的管理工具，不是隔离边界。纯命令行部署遵循完全相同的目录、用户、端口、备份和权限规范。
