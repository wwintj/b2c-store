# B2C Store

## 这是什么？

B2C Store 是一个面向单个商户的独立商城系统。每个站点使用自己的域名、MySQL 数据库、环境配置、文件目录、端口和 PM2 进程，可以管理产品、内容、订单、SEO 与通知。

同一套代码可以部署多个彼此隔离的客户实例，但它不是：

- 多卖家 Marketplace；
- SaaS 多租户系统；
- 卖家入驻或平台佣金系统；
- Stripe Connect 分账平台。

适合外贸企业、出口品牌、小型品牌、个人顾问、服务提供者、数字产品销售者和独立站项目。

## 主要功能

- 中文、英文、西班牙语、法语、俄语和阿拉伯语；
- 实物、数字和服务型产品，分类、库存、多币种价格和媒体库；
- 购物车、Checkout、订单、优惠券、运费、税费和客户账户；
- Blog、FAQ、法律政策、Contact、客户工单和商品评价；
- 首页、Header、Footer 与站点内容管理；
- Canonical、hreflang、Sitemap、Robots、JSON-LD 和 URL 生命周期；
- 邮件、Telegram 与事件通知；
- Stripe、PayPal 及手动支付扩展；
- 客户站安装、更新、备份、审计、日志和安全卸载。

## 部署模式

### 空白新站

在一台全新的 Ubuntu VPS 上创建全新的数据库、管理员、Secret 和文件目录。不要复制旧站 `.env`、数据库或上传文件。

完整步骤：[全新 Ubuntu VPS 安装空白站](docs/zh/install-new-vps.md)。

### 已有站迁移

迁移必须保留原数据库、uploads、private files、`.env` 和加密密钥，不能用空白安装流程替代。高级边界见[客户独立部署标准](docs/independent-client-deployment.md)和[备份与恢复](docs/backup-and-restore.md)。

## 服务器要求

| 项目 | 建议 |
|---|---|
| 系统 | Ubuntu 24.04 LTS，amd64 或 arm64 |
| 测试最低配置 | 2C4G |
| 正式站 | 2C4G 以上；同机 MySQL 且频繁构建建议 2C8G |
| Node.js | Node.js 22 LTS |
| pnpm | 必须匹配 `package.json`，当前为 `11.5.2` |
| 数据库 | MySQL 8 |
| 运行与代理 | PM2 + aaPanel Nginx 或 Ubuntu 原生 Nginx |

内存较小时应配置 Swap。Next.js 只监听 `127.0.0.1`，不要向公网开放 3000、3001 等应用端口。

## 最短入口

以下命令都在主控仓库 `/opt/b2c-store` 执行。`<site>` 是 1–23 位小写字母、数字和内部短横线组成的站点代号，不是域名。

### 安装空白新站

```bash
cd /opt/b2c-store
scripts/client-sites/install.sh
```

安装前必须先完成环境、GitHub Deploy Key、数据库与 dry-run，不能只复制这一条命令。请从[全新 VPS 安装文档](docs/zh/install-new-vps.md)开始。

### 更新现有客户站

```bash
cd /opt/b2c-store
scripts/client-sites/sitectl.sh status
scripts/client-sites/sitectl.sh update <site>
scripts/client-sites/sitectl.sh audit <site>
```

日常发布不要手工拼接 Git、Prisma、Build 和 PM2 命令。详见[站点更新](docs/zh/update-site.md)。

### 查看日志

```bash
scripts/client-sites/sitectl.sh logs <site>
```

### 安全卸载预览

```bash
scripts/client-sites/uninstall-client-site.sh --site <site> --dry-run
```

详见[安全卸载](docs/zh/uninstall-site.md)。

## 安全原则

绝对不要提交、公开或复制到聊天和工单：

- `.env`、数据库 URL、用户名和密码；
- `AUTH_SECRET`、`NEXTAUTH_SECRET`、`APP_ENCRYPTION_KEY`；
- 管理员密码、OAuth、支付、邮件或 Telegram Secret；
- 客户上传文件、私有数字文件与备份；
- GitHub 私钥。

每个站点必须独立使用数据库、`.env`、Secret、uploads、private、backups、logs、端口和 PM2。Registry 只保存非敏感定位信息，不能代替应用 `.env`。

## 本地开发

```bash
pnpm install
cp .env.example .env
pnpm prisma generate
pnpm dev
```

`.env.example` 只有占位符。本地 `.env` 不得提交。生产影响修改交付前运行：

```bash
pnpm exec tsc --noEmit
pnpm build
```

## 中文文档导航

- [中文文档首页](docs/zh/README.md)
- [全新 Ubuntu VPS 安装空白站](docs/zh/install-new-vps.md)
- [日常更新、状态、日志与审计](docs/zh/update-site.md)
- [安全卸载](docs/zh/uninstall-site.md)
- [常见故障排查](docs/zh/troubleshooting.md)
- [新站上线检查](docs/zh/launch-checklist.md)
- [客户站生命周期脚本](scripts/client-sites/README.md)
- [高级独立部署说明](docs/independent-client-deployment.md)
- [备份与恢复](docs/backup-and-restore.md)
- [服务器安全加固](docs/server-security-hardening.md)
- [通用上线检查](docs/launch-checklist.md)

## 技术栈

Next.js App Router、TypeScript、Tailwind CSS、shadcn/ui、next-intl、Prisma + MySQL、Auth.js、Stripe、PayPal、Nodemailer、PM2 和 Nginx。
