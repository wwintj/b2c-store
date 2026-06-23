# 客户独立实例部署标准（Phase 1）

## 1. 定位与原则

本项目的商业交付模式是**单商户、独立部署版**，不是 SaaS，也不是数据库层或应用层多租户。无论客户先托管在共享服务器，还是直接购买自己的 VPS，都必须从第一天遵守：

- 一个客户一个代码实例；
- 一个客户一个 MySQL 数据库和数据库用户；
- 一个客户一个 uploads、private、backups、logs 目录；
- 一个客户一个 PM2 进程和本机端口；
- 一个客户一个域名、Nginx server block 和 SSL 证书；
- 支付、邮件、通知、OAuth 和加密密钥全部客户独立。

严禁多个客户共享数据库、`.env`、uploads 或 private files。`ssrchina.com` 继续使用现有 `/opt/b2c-store`、`/var/lib/b2c-store` 和 3000 端口，不纳入客户脚本，也不应被客户脚本修改。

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

Site slug 只允许 1–23 位小写字母、数字和内部短横线（兼容自动生成的 MySQL 用户名长度）；数据库名将短横线转换为下划线。端口需要人工确认未被占用：当前主站 3000，第一个客户可从 3001 开始，之后 3002、3003 递增。端口不是租户标识，不要在公网安全组开放，只监听 `127.0.0.1`。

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
DATABASE_URL=mysql://b2c_client_a_user:password@127.0.0.1:3306/b2c_client_a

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
scripts/client-sites/client-site-wizard.sh
```

向导依次询问 site slug、主域名、www、空闲端口、Git ref/repo、应用与数据根目录以及数据库模式。默认 repo 适配服务器 SSH alias：`github-b2c-store:wwintj/b2c-store`。正式客户建议把 ref 固定到已验证 tag，而不是长期跟随 `main`。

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

### 4.2 自动创建数据库

默认模式为 `--auto-create-db`。向导隐藏读取 MySQL 管理员密码，通过 0600 临时 defaults file 连接 MySQL，并自动生成 URL-safe 客户数据库密码、独立 `AUTH_SECRET` 和 `APP_ENCRYPTION_KEY`。管理员密码不会作为命令参数、不会写入客户 env，也不会出现在安装报告中。

数据库和用户已存在时，向导必须得到明确确认才会继续；继续时会保留数据库内容并为该独立数据库用户设置新生成密码。不要对共享用户或未知旧站使用该确认。

### 4.3 手动数据库模式

若 MySQL 由 aaPanel 或其他管理员预先创建，选择“否”或使用 `--manual-db`。向导会询问数据库名、独立用户和隐藏密码，只生成连接配置，不执行数据库创建 SQL。数据库名和用户仅允许字母、数字与下划线，并应只授权当前客户数据库。

### 4.4 env 与安装输出

客户 env 保存到 `$HOME/b2c-client-envs/<site>.env`，目录权限为 0700，文件权限为 0600。已有文件不会静默覆盖。env 只作为安全安装源，不放进仓库；底层安装脚本会复制到客户应用目录并校验数据库、域名和数据目录隔离。

安装报告会列出非敏感的路径、数据库名/用户、PM2 名称、端口、env 路径，以及 curl、PM2 日志、备份和更新命令。数据库密码与 secrets 永不输出。

向导不会配置 DNS、aaPanel、Nginx 或 SSL。安装后仍需手动完成：

1. 为主域名（以及启用的 www 域名）创建 aaPanel 网站；
2. 反向代理到报告中的 `http://127.0.0.1:<port>`；
3. 配置 DNS A 记录并申请独立 SSL；
4. 用本机 curl、公网 HTTPS 和 PM2 logs 验证；
5. 测试后台登录、上传、下单、通知和客户独立备份。

完整参数可查看：

```bash
scripts/client-sites/client-site-wizard.sh --help
```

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

安装脚本在客户数据目录生成 `/var/lib/b2c-sites/<site>/pm2.config.cjs`，启动命令实际为：

```text
pnpm exec next start -H 127.0.0.1 -p <port>
```

这是必要的，因为仓库默认 `pnpm start` 固定使用 3000。PM2 名称固定为 `b2c-<site>`，例如 `b2c-client-a`。排查时只操作指定进程：

```bash
pm2 status b2c-client-a
pm2 logs b2c-client-a --lines 100
```

## 8. 更新策略

推荐策略：

- `ssrchina.com` 使用 `main`，作为主站/先行验证环境；
- 客户站固定稳定 tag，例如 `v1.0.0`、`v1.1.0`；
- 新功能先在主站验证，通过后打 tag，再逐个客户更新；
- 2C CPU 或共享服务器一次只 build 一个客户站，禁止并发部署。

更新命令：

```bash
scripts/client-sites/deploy-client-site.sh \
  --site client-a \
  --ref v1.1.0 \
  --yes
```

脚本仅更新指定 site，会记录旧 commit 和目标 ref，默认先执行完整备份，然后 fetch、checkout、install、Prisma generate、migrate、build、PM2 restart。`--skip-backup` 仅用于已有同时间点外部备份的特殊情况，不推荐。

更新失败时保留日志和旧 commit。代码可以在确认 migration 兼容后手工 checkout 旧 commit；数据库 migration 不自动回滚，必须通过经过验证的数据库备份恢复。不要删除旧代码或在多个客户站批量执行未经验证的 `main`。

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
