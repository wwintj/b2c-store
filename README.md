# B2C Store

## 这是什么？

B2C Store 是一个**单商户、独立部署**的多语言商城系统。它适合一家公司、一个品牌或一个个人服务商，用来展示和销售实物产品、数字产品与服务型产品。

同一套代码可以部署多个客户站，但每个客户站都有自己的域名、数据库、环境配置、上传目录和 PM2 进程。它不是 marketplace，也不包含卖家入驻、平台佣金、多卖家分账或 Stripe Connect。

如果你不熟悉 Next.js、Prisma 或 PM2，也可以先记住两件事：

1. 新建客户站使用 `scripts/client-sites/install.sh`。
2. 已有客户站的状态、更新、审计和日志统一使用 `scripts/client-sites/sitectl.sh`。

## 适合谁？

- 外贸企业与出口品牌
- 小型品牌官网加商城
- 个人顾问和服务提供者
- 数字产品销售者
- 需要多语言内容和 SEO 的独立站
- 需要为不同客户分别部署独立实例的开发或运维团队

## 主要功能

- 中文、英文、西班牙语、法语、俄语、阿拉伯语前台
- 产品、分类、库存、多币种价格与媒体管理
- 实物、数字和服务型产品
- 购物车、Checkout、订单、优惠码、运费与税费
- Stripe、PayPal 及手动支付方式扩展
- 客户账户、地址簿、订单查询和商品评价
- Blog、FAQ、政策页面和 Contact / 客服工单
- 首页、Header、Footer、SEO、Sitemap、Robots 后台设置
- 邮件、Telegram 和事件通知设置
- 上传安全、敏感配置加密、Audit Log 和登录保护
- 客户站安装向导与品牌初始化
- 更新前安全备份、构建后 PM2 重启、健康检查和站点审计

## 技术栈

- Next.js App Router、TypeScript、Tailwind CSS、shadcn/ui
- next-intl
- Prisma + MySQL
- Auth.js / NextAuth
- Stripe Checkout、PayPal、Nodemailer
- PM2 + Nginx

## 服务器要求

| 组件 | 建议 | 用途 |
|---|---|---|
| 操作系统 | Ubuntu 24.04 LTS | 运行服务器 |
| Node.js | 20 LTS 或项目当前支持版本 | 运行和构建 Next.js |
| pnpm | 9+ | 安装依赖与执行脚本 |
| MySQL | 8+ | 保存商城数据 |
| PM2 | 当前稳定版 | 后台运行站点进程 |
| Nginx | 当前稳定版 | HTTPS 与反向代理 |
| Git | 当前稳定版 | 拉取和更新代码 |

正式站建议至少 2C4G；同机运行 MySQL 和构建任务时更推荐 2C8G，并配置 swap。Next.js 只监听 `127.0.0.1`，公网请求由 Nginx 转发。

## 快速开始

### 更新已有客户站

下面以 `coldshrink` 为例。`<site>` 是站点代号，不是域名。

```bash
cd /opt/b2c-store
git pull origin main
scripts/client-sites/sitectl.sh status
scripts/client-sites/sitectl.sh update coldshrink
```

更新流程会自动备份、拉取代码、安装依赖、生成 Prisma Client、部署 migration、构建、重启对应 PM2、检查本地端口并运行严格审计。**不要再手动拼接 `git checkout`、`pnpm build` 和 `pm2 restart`。**

### 新建客户站

```bash
cd /opt/b2c-store
git pull origin main
scripts/client-sites/install.sh
```

向导会询问站点代号、域名、数据库、品牌信息和初始管理员。密码使用隐藏输入，不会打印在计划或日志中。

## 常用命令

```bash
# 查看所有站点、commit、PM2、端口和健康状态
scripts/client-sites/sitectl.sh status

# 安全更新并运行严格审计
scripts/client-sites/sitectl.sh update <site>

# 单独审计域名、品牌、SEO、PM2 和健康状态
scripts/client-sites/sitectl.sh audit <site>

# 查看最近一次更新记录、更新日志和审计结果
scripts/client-sites/sitectl.sh logs <site>

# 幂等补齐缺失的品牌设置，不覆盖后台已有配置
scripts/client-sites/sitectl.sh init-brand <site>
```

查看命令说明：

```bash
scripts/client-sites/install.sh --help
scripts/client-sites/sitectl.sh --help
scripts/client-sites/update-site.sh --help
```

## 新建客户站流程

1. 准备客户域名，并确认可以修改 DNS。
2. 在 MySQL 或 aaPanel 中准备独立数据库和独立数据库用户。
3. 在 `/opt/b2c-store` 运行 `scripts/client-sites/install.sh`。
4. 按提示填写站点名、域名、品牌、SEO、联系方式和管理员账号。
5. 根据安装报告配置 Nginx 反向代理、DNS 和 SSL。
6. 运行 `scripts/client-sites/sitectl.sh audit <site>`。
7. 登录 `https://客户域名/admin`，继续配置产品、内容、支付和通知。

每个客户必须拥有独立的数据库、`.env`、uploads、private、backups、logs、PM2 名称和本机端口。完整说明见 [客户独立部署文档](docs/independent-client-deployment.md)。

## 更新客户站流程

推荐先更新测试站，浏览器验证后再更新正式客户站：

```bash
scripts/client-sites/sitectl.sh update ssrchina
scripts/client-sites/sitectl.sh update coldshrink
```

正式站会要求输入 `UPDATE <site>` 确认。更新脚本默认不会跳过备份，也不会强制覆盖品牌配置。只有 install、Prisma 和 build 成功后才会重启 PM2。

需要先预览时：

```bash
scripts/client-sites/update-site.sh --site <site> --audit --strict-brand --dry-run
```

## 审计客户站

```bash
scripts/client-sites/sitectl.sh audit <site>
```

审计会检查：

- `.env` 中公开 URL 是否属于当前站点
- robots.txt 和 sitemap.xml 是否使用当前域名
- canonical、`og:url` 与 `og:site_name` 是否正确
- 运行时代码、数据库文本和页面是否混入其它站点域名
- 是否残留 `B2C Store` 通用品牌
- Header、Footer 和 Organization 结构化数据是否正确
- 是否出现 `tel:+86`、`wa.me/86` 等空联系方式生成的无效链接
- PM2 是否存在，本地端口是否健康

生产和客户站通过 `sitectl` 审计时默认使用 strict-brand。`FAIL` 会阻塞发布；`WARN` 需要人工阅读，但不一定阻塞。

## 查看日志

如果更新失败，第一步运行：

```bash
scripts/client-sites/sitectl.sh logs <site>
```

输出会包含：

- 最近一次更新日志路径
- `update-current.record`
- failed step、failed command 和 exit code
- migration 是否已经开始
- PM2 是否已经重启
- 最近的审计结果（如果存在）

客户站日志通常位于 `/var/lib/b2c-sites/<site>/logs/`，备份位于 `/var/lib/b2c-sites/<site>/backups/`。

## 本地开发

本地开发需要 Node.js、pnpm 和可用的 MySQL 数据库：

```bash
pnpm install
cp .env.example .env
pnpm prisma generate
pnpm dev
```

`.env.example` 只有占位符。请在本机 `.env` 中填写自己的开发配置，不要提交它。

生产构建检查：

```bash
pnpm exec tsc --noEmit
pnpm build
```

## 数据库与文件

- 项目只使用 MySQL，不使用 PostgreSQL。
- Prisma migration 必须提交到仓库，生产环境只运行 `pnpm prisma migrate deploy`。
- 金额以最小货币单位保存，时间按 UTC 处理。
- 上传与私有文件保存在可配置的持久化目录中。
- `private/digital-files` 不能通过 Nginx 直接公开。

备份与恢复说明见 [Backup and restore](docs/backup-and-restore.md)。

## 安全提醒

不要提交或粘贴到 GitHub、聊天、工单和公开日志：

- `.env`、`.env.production` 或客户 env 文件
- 数据库 URL、用户名和密码
- `AUTH_SECRET`、`NEXTAUTH_SECRET`、`APP_ENCRYPTION_KEY`
- 管理员密码或一次性交付凭据
- Stripe、PayPal、SMTP、Gmail、Telegram 等 secrets
- 客户上传文件、私有数字文件或付款凭证
- 数据库与 uploads 备份
- `node_modules` 和 `.next`

真实配置只能放在受保护的服务器环境或权限为 0600 的客户配置文件中。仓库中的示例必须使用明显的占位符。

更多安全文档：

- [敏感配置说明](docs/security-secrets.md)
- [上传安全](docs/upload-security.md)
- [服务器安全加固](docs/server-security-hardening.md)
- [上线检查](docs/launch-checklist.md)

## 常见问题

### 更新失败怎么办？

先运行：

```bash
scripts/client-sites/sitectl.sh logs <site>
```

查看 `failed_step`、`failed_command` 和 exit code。不要在不知道失败步骤时反复运行更新。

### Build 失败会不会影响当前线上进程？

不会。更新流程只在 build 成功后重启 PM2。旧进程会继续使用上一次成功构建。

### Migration 失败怎么办？

不要自动反向执行 migration，也不要盲目 checkout 后重启。先查看更新日志和本次备份，确认数据库已经执行到哪一步，再决定修复 migration 或从经过验证的备份恢复。

### 为什么 audit 有 WARN？

WARN 是需要人工查看的非致命提示。`FAIL` 才会让 audit 和更新流程返回失败。上线前仍应理解每一条 WARN。

### 为什么有 `twitter:url` WARN？

这是非阻塞项。只要 canonical 和 `og:url` 正确，站点域名隔离的核心检查仍然通过；以后可以继续完善 Twitter metadata。

### 为什么源码或构建内容还能搜到 `B2C Store`？

Next.js 可能把默认多语言消息序列化进页面或构建文件，这不一定代表用户可见区域仍展示通用品牌。请以 `sitectl.sh audit <site>` 的 Header、Footer、metadata 和 strict-brand 结果为准。

### 为什么 `sitectl status` 显示 health failed？

先确认你是否在实际运行站点的 VPS 上执行。然后检查 PM2、registry 中的端口和 Nginx 反代目标。可继续运行 `pm2 status` 和 `sitectl.sh logs <site>`。

## 详细文档

- [客户站生命周期脚本](scripts/client-sites/README.md)：部署人员常用命令
- [客户独立部署标准](docs/independent-client-deployment.md)：目录、数据库、PM2、Nginx、迁移与回滚
- [Backup and restore](docs/backup-and-restore.md)：备份和恢复
- [Server security](docs/server-security-hardening.md)：VPS 安全检查

## Roadmap

- 持续优化新手文档与交付清单
- 完善自动恢复和恢复演练工具
- 增加可复用的新客户站内容模板
- 增加更多部署前后自动化检查
