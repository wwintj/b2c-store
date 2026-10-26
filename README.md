# B2C Store

面向**单个商户**的独立商城系统。每个站点拥有自己的域名、MySQL 数据库、`.env`、文件目录、端口和 PM2 进程，可以管理产品、内容、订单、SEO 与通知。

[![Release](https://img.shields.io/github/v/release/wwintj/b2c-store)](https://github.com/wwintj/b2c-store/releases)

- 当前稳定版本：见 [Releases](https://github.com/wwintj/b2c-store/releases)
- 版本规则：Bug 修复 `v1.0.x`，向后兼容的新功能 `v1.x.0`，不兼容变更 `v2.0.0`；已发布的标签不会移动或替换

## 目录

- [适合谁](#适合谁)
- [主要功能](#主要功能)
- [服务器要求](#服务器要求)
- [快速开始](#快速开始)
- [运维命令速查](#运维命令速查)
- [升级注意事项](#升级注意事项)
- [安全原则](#安全原则)
- [本地开发](#本地开发)
- [项目结构](#项目结构)
- [文档导航](#文档导航)

## 适合谁

外贸企业、出口品牌、小型品牌、个人顾问、服务提供者、数字产品销售者和独立站项目。

同一套代码可以在一台 VPS 上部署多个**彼此隔离**的客户站，但它**不是**：

- 多卖家 Marketplace；
- SaaS 多租户系统；
- 卖家入驻或平台佣金系统；
- Stripe Connect 分账平台。

## 主要功能

| 模块 | 内容 |
|---|---|
| 多语言 | 中文、英文、西班牙语、法语、俄语、阿拉伯语（RTL） |
| 商品 | 实物、数字和服务型产品；分类、库存、多币种价格、媒体库 |
| 交易 | 购物车、Checkout、订单、优惠券、运费、税费、客户账户 |
| 支付 | Stripe、PayPal，以及支付宝/微信收款码 + 付款凭证审核 |
| 内容 | Blog、FAQ、法律政策、Contact、客户工单、商品评价；首页、Header、Footer 管理 |
| SEO | Canonical、hreflang、Sitemap、Robots、JSON-LD、URL 生命周期（301/410） |
| 通知 | 邮件、Telegram 与事件通知 |
| 登录 | 邮箱密码登录（带登录限流）、Google OAuth |
| 运维 | 客户站安装、更新、备份、审计、日志、扫描与安全卸载 |

## 服务器要求

| 项目 | 建议 |
|---|---|
| 系统 | Ubuntu 24.04 LTS，amd64 或 arm64 |
| 测试最低配置 | 2C4G |
| 正式站 | 2C4G 以上；同机 MySQL 且频繁构建建议 2C8G |
| Node.js | Node.js 22 LTS |
| pnpm | 必须与 `package.json` 一致，当前为 `11.5.2` |
| 数据库 | MySQL 8（不支持 PostgreSQL） |
| 运行与代理 | PM2 + aaPanel Nginx 或 Ubuntu 原生 Nginx |

内存较小时应配置 Swap。Next.js 只监听 `127.0.0.1`，不要向公网开放 3000、3001 等应用端口。

## 快速开始

以下命令都在主控仓库 `/opt/b2c-store` 中执行。`<site>` 是站点代号（1–23 位小写字母、数字和内部短横线），**不是域名**。

### 安装空白新站

```bash
cd /opt/b2c-store
scripts/client-sites/install.sh
```

> 安装前必须先完成环境准备、GitHub Deploy Key、数据库和 dry-run，不能只复制这一条命令。请从 [全新 Ubuntu VPS 安装空白站](docs/zh/install-new-vps.md) 开始。

空白新站会生成全新的数据库、管理员、Secret 和文件目录。不要复制旧站的 `.env`、数据库或上传文件。

### 迁移已有站

迁移必须保留原数据库、uploads、private files、`.env` 和加密密钥，不能用空白安装流程代替。用一键迁移脚本：旧服务器 `sitectl.sh export` 导出迁移包，新服务器 `sitectl.sh import` 导入、构建并启动。完整流程（试运行导入、最终同步、切换 DNS）见 [把站点迁移到另一台服务器](docs/zh/migrate-site.md)。

## 运维命令速查

| 要做什么 | 命令 |
|---|---|
| 查看所有站点状态 | `scripts/client-sites/sitectl.sh status` |
| 更新一个站点 | `scripts/client-sites/sitectl.sh update <site>` |
| 审计一个站点 | `scripts/client-sites/sitectl.sh audit <site>` |
| 查看更新和审计日志 | `scripts/client-sites/sitectl.sh logs <site>` |
| 配置 Google 登录 | `scripts/client-sites/sitectl.sh configure-google <site>` |
| 扫描本机有哪些站点 | `scripts/client-sites/sitectl.sh remove --scan` |
| 按编号选择并删除站点 | `scripts/client-sites/sitectl.sh remove` |
| 预览删除计划（不改动） | `scripts/client-sites/sitectl.sh remove --dry-run` |
| 旧服务器导出迁移包 | `scripts/client-sites/sitectl.sh export --site <site>` |
| 新服务器导入并启动 | `scripts/client-sites/sitectl.sh import --package <file>.tar` |

日常发布不要手工拼接 Git、Prisma、Build 和 PM2 命令。

### 删除站点

不记得装过哪些站、站点代号是什么时，直接运行：

```bash
cd /opt/b2c-store
scripts/client-sites/sitectl.sh remove
```

脚本会扫描 Registry、`/opt/b2c-sites/*/app`、旧版 `/opt/b2c-store` 和 `b2c-*` PM2 进程，列出本机**真实存在**的站点（代号、角色、域名、端口、PM2 状态、数据大小、数据库名），然后：

1. 输入编号选择站点（可多选，`a` 为全部）；
2. 选择删除级别：
   - `1` 停用并归档（推荐，可恢复）：停止 PM2，应用目录移到 `/opt/b2c-sites/.trash`，保留数据、数据库和 env；
   - `2` 彻底删除：同时删除数据目录和 env/管理员凭据，可选先做最终备份（保存到 `$HOME/b2c-removed-site-backups`）；
3. 每个站点再输入一次确认文字，例如 `DELETE <site>`。

数据库**永远不会被自动删除**，脚本只打印库名和 `DROP DATABASE` 指南。删除站点后，还需要手动在 aaPanel/Nginx 中删除对应网站，并清理 DNS 和 SSL 证书。详见 [安全卸载](docs/zh/uninstall-site.md)。

## 升级注意事项

### v1.0.1

- 登录限流不再信任客户端可伪造的 `CF-Connecting-IP`，改用 Nginx 写入的 `X-Real-IP`。
- **站点在 Cloudflare 后面时**，必须在 Nginx 中启用 `real_ip`，否则所有访客的 IP 都会变成 Cloudflare 节点，登录锁定会误伤所有人：

  ```nginx
  set_real_ip_from 173.245.48.0/20;   # 完整列表见 https://www.cloudflare.com/ips/
  # ……其余 Cloudflare 网段
  real_ip_header CF-Connecting-IP;
  ```

  示例见 [`deploy/nginx/b2c-store.example.conf`](deploy/nginx/b2c-store.example.conf)。

- 无需数据库迁移。

各版本的完整变更见 [Releases](https://github.com/wwintj/b2c-store/releases)。

## 安全原则

绝对不要提交、公开，或复制到聊天和工单中：

- `.env`、数据库 URL、用户名和密码；
- `AUTH_SECRET`、`NEXTAUTH_SECRET`、`APP_ENCRYPTION_KEY`；
- 管理员密码，以及 OAuth、支付、邮件或 Telegram 的 Secret；
- 客户上传文件、私有数字文件与备份；
- GitHub 私钥。

每个站点必须独立使用数据库、`.env`、Secret、uploads、private、backups、logs、端口和 PM2。Registry（`$HOME/b2c-client-envs/sites/`）只保存非敏感的定位信息，不能代替应用 `.env`。更多见 [密钥管理](docs/security-secrets.md)、[上传安全](docs/upload-security.md) 和 [服务器安全加固](docs/server-security-hardening.md)。

## 本地开发

```bash
pnpm install
cp .env.example .env        # 只含占位符，填入本地 MySQL 等配置
pnpm prisma generate
pnpm prisma migrate dev
pnpm dev                    # http://localhost:3000
```

本地 `.env` 不得提交。会影响生产的修改，交付前运行：

```bash
pnpm exec tsc --noEmit
pnpm lint
pnpm build
```

`scripts/test-*.ts` 是各模块的回归检查脚本，按需单独运行，例如：

```bash
pnpm exec tsx scripts/test-payment-idempotency.ts
```

开发约定（金额存储、迁移、环境变量、禁止事项等）见 [AGENTS.md](AGENTS.md)。

## 项目结构

```text
src/app/          Next.js App Router 页面与路由（[locale] 为前台，admin 为后台）
src/components/   UI 组件（admin/ 为后台组件，ui/ 为 shadcn/ui 基础组件）
src/lib/          业务逻辑：订单、支付、库存、优惠券、SEO、设置、上传等
src/i18n/         语言路由与检测
messages/         前台多语言文案
prisma/           数据库 Schema、迁移和种子数据
scripts/          回归检查脚本；client-sites/ 为客户站生命周期脚本
deploy/           Nginx 示例、备份与上线检查脚本
docs/             部署、安全与运维文档（docs/zh 为中文文档）
```

## 文档导航

**中文运维文档**

- [中文文档首页](docs/zh/README.md)
- [全新 Ubuntu VPS 安装空白站](docs/zh/install-new-vps.md)
- [日常更新、状态、日志与审计](docs/zh/update-site.md)
- [把站点迁移到另一台服务器](docs/zh/migrate-site.md)
- [安全卸载](docs/zh/uninstall-site.md)
- [常见故障排查](docs/zh/troubleshooting.md)
- [新站上线检查](docs/zh/launch-checklist.md)
- [客户站生命周期脚本](scripts/client-sites/README.md)

**高级说明**

- [客户独立部署标准](docs/independent-client-deployment.md)
- [备份与恢复](docs/backup-and-restore.md)
- [服务器安全加固](docs/server-security-hardening.md)
- [通用上线检查](docs/launch-checklist.md)

## 技术栈

Next.js 15 App Router、TypeScript、Tailwind CSS、shadcn/ui、next-intl、Prisma + MySQL、Auth.js、Stripe、PayPal、Nodemailer、PM2、Nginx。
