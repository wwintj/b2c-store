# B2C Store

B2C Store 是一個單商戶 B2C 獨立商城專案，用於銷售實體產品、數位商品與服務型產品。此專案不是 C2C marketplace，不是多賣家平台，也不使用 Stripe Connect 或多賣家分帳。

## 技術棧

- Next.js App Router + TypeScript
- Tailwind CSS + shadcn/ui 基礎結構
- next-intl 多語系路由基礎
- Prisma + MySQL
- Auth.js / NextAuth
- 本機檔案儲存，用於產品媒體 MVP
- PM2 部署
- Nginx 反向代理範例設定

## 目前已完成

- Next.js B2C 商城基礎架構
- 多語系路由基礎：`zh`、`en`、`es`、`fr`、`ru`、`ar`
- 前台 Header / Footer
- 前台產品列表、搜尋、分類篩選與分頁
- 前台產品詳情頁
- 產品圖片 Gallery、縮略圖 hover / click / focus 切換、大圖 lightbox
- 產品詳情 HTML 描述渲染，包含表格、圖片與 WordPress caption 基礎處理
- About Us / Blog / Contact Us 基礎頁面
- 後台登入與 `super_admin` guard
- 後台儀表盤
- 後台產品管理
- 後台分類管理
- 後台媒體庫，包含圖片、影片、附件列表與詳情頁
- 後台首頁 SEO 設定
- 後台頁腳設定
- 登入防暴力破解基礎
- Prisma migration 與 seed 基礎
- PM2 部署設定
- Prisma + MySQL 整合

## 尚未實現

- 支付
- 訂單
- 真實購物車
- 結算流程
- 物流
- 退款
- 優惠碼
- 正式 Blog CRUD / CMS
- Contact form 真實發送
- 郵件發送
- 完整會員中心
- 完整多幣種價格與匯率系統
- 正式富文字編輯器

## 本地開發

```bash
pnpm install
cp .env.example .env
pnpm prisma generate
pnpm dev
```

本地 `.env` 必須自行建立，請勿提交 `.env`、`.env.production` 或任何真實密鑰。

## 環境變數

請參考 `.env.example`。常用 key 包含：

- `NODE_ENV`
- `APP_URL`
- `NEXTAUTH_URL`
- `NEXTAUTH_SECRET`
- `APP_ENCRYPTION_KEY`
- `DATABASE_URL`
- `DEFAULT_CURRENCY`
- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GMAIL_USER`
- `GMAIL_APP_PASSWORD`
- `MAIL_FROM`
- `STRIPE_SECRET_KEY`
- `STRIPE_WEBHOOK_SECRET`
- `PAYPAL_CLIENT_ID`
- `PAYPAL_CLIENT_SECRET`
- `UPLOAD_BASE_DIR`
- `PRODUCT_IMAGE_DIR`
- `DIGITAL_FILE_DIR`
- `TEMP_UPLOAD_DIR`
- `SEED_ADMIN_EMAIL`
- `SEED_ADMIN_PASSWORD`
- `SEED_ADMIN_NAME`

README 不包含任何真實密碼、真實 OAuth secret、Gmail App Password、支付密鑰或資料庫密碼。

`APP_ENCRYPTION_KEY` 用於加密存放在資料庫 settings JSON 內的 Telegram、SMTP、Gmail、Stripe、PayPal、支付寶與微信支付敏感配置。正式環境必須長期保存同一把 key；更換或遺失 key 會導致已加密配置無法解密。可使用以下命令生成占位之外的真實 key：

```bash
openssl rand -base64 32
```

更多說明請看 [`docs/security-secrets.md`](docs/security-secrets.md)。

## MySQL 與 Prisma

本專案使用 MySQL，不使用 PostgreSQL。金額欄位以 cents 儲存，Prisma schema 中使用 `BigInt`。

常用指令：

```bash
pnpm prisma generate
pnpm prisma migrate deploy
pnpm prisma:seed
```

開發環境需要建立 migration 時可使用：

```bash
pnpm prisma migrate dev --name your_migration_name
```

正式環境應使用已提交的 migration：

```bash
pnpm prisma migrate deploy
```

Seed 可重複執行，會建立或更新基礎設定與 sample catalog 資料。只有在設定 `SEED_ADMIN_EMAIL` 與 `SEED_ADMIN_PASSWORD` 時，才會建立或更新第一個 `super_admin`。

## Build 與啟動

```bash
pnpm build
pnpm start
```

Next.js 應用預設由 PM2 在 `127.0.0.1:3000` 執行，再由 Nginx 反向代理。

## Backup and restore

備份腳本位於 `deploy/`：

- `deploy/backup-database.sh`
- `deploy/backup-uploads.sh`
- `deploy/backup-all.sh`
- `deploy/prune-backups.sh`
- `deploy/deploy-b2c-store.example.sh`

完整恢復、遷移與 PM2 日誌輪轉說明請看 [`docs/backup-and-restore.md`](docs/backup-and-restore.md)。

## Server security check

生產 VPS 可用只讀安全檢查腳本快速核對 UFW、SSH/MySQL/Next.js 端口、PM2、Nginx、備份、磁碟與記憶體狀態：

```bash
bash deploy/security-check.sh
```

服務器層安全加固清單請看 [`docs/server-security-hardening.md`](docs/server-security-hardening.md)。腳本只做檢查和建議，不會自動修改 UFW、Nginx、MySQL 或 SSH 配置。

## Launch readiness check

正式上线前可执行只读上线检查脚本，核对 PM2、本地服务、安全检查、公网页面、扫描路径、商品、支付、通知、SEO、备份、上传目录与日志摘要：

```bash
bash deploy/launch-check.sh
```

指定公网域名：

```bash
SITE_URL=https://your-domain.com bash deploy/launch-check.sh
```

上线前人工检查清单请看 [`docs/launch-checklist.md`](docs/launch-checklist.md)。脚本只输出 PASS / WARN / FAIL，不会修改服务器、数据库、`.env`、PM2 或 Nginx 配置。

建議部署流程在 `pnpm prisma migrate deploy` 前自動備份資料庫，並且只在 `pnpm build` 成功後重啟 PM2。VPS build 建議使用：

```bash
NODE_OPTIONS=--max-old-space-size=6144 pnpm build
```

資料庫備份腳本會使用 `mysqldump --no-tablespaces` 兼容 MySQL 8 普通應用帳號缺少 `PROCESS` 權限的情況，並會做 gzip、`CREATE TABLE` 與表數量校驗。校驗失敗時部署會在 migration 前停止，不會把不可靠備份當作成功。

伺服器配置建議：

- 最低運行：2C / 4GB
- VPS 上 build 推薦：2C / 8GB 起步
- 更舒適：4C / 8GB 或 4C / 16GB

## 伺服器配置建議

正式環境建議使用 Ubuntu LTS、Node.js 20 LTS、PNPM 9+、MySQL 8+、PM2 與 Nginx。建議至少配置 2 vCPU / 2GB RAM；如果同一台 VPS 同時執行 MySQL 與 `pnpm build`，更建議 4GB RAM 或配置 1GB 以上 swap，避免 Next.js build 因記憶體不足被系統終止。

部署前請確認：

- `pnpm prisma migrate deploy` 會在部署流程中執行。
- `UPLOAD_BASE_DIR` 指向可寫入的持久化目錄，例如 `/var/lib/b2c-store`。
- 上傳目錄應由執行 PM2 的使用者可寫，例如 `/var/lib/b2c-store/uploads`。
- Nginx / PM2 不應直接暴露 `/var/lib/b2c-store/private/digital-files`。
- 若要支援較大的影片、附件或付款截圖上傳，Nginx 需要設定合適的 `client_max_body_size`，例如 `100m`。
- 上傳允許類型、大小限制、公私文件邊界與安全響應頭請參考 [`docs/upload-security.md`](docs/upload-security.md)。
- 建議讓 `NEXTAUTH_URL`、`APP_URL`、資料庫連線、支付密鑰、Gmail App Password 等真實配置只存在於 VPS 環境變數或 PM2 環境中。

## PM2 部署

專案包含 `ecosystem.config.js`：

```bash
pm2 start ecosystem.config.js
pm2 save
pm2 status
```

VPS 上的正式環境變數應由伺服器安全管理，不要提交到 GitHub。

## 本機檔案目錄

預設規劃：

- `/var/lib/b2c-store/uploads/products/images`
- `/var/lib/b2c-store/uploads/products/videos`
- `/var/lib/b2c-store/uploads/products/attachments`
- `/var/lib/b2c-store/uploads/blog/images`
- `/var/lib/b2c-store/uploads/contact/images`
- `/var/lib/b2c-store/uploads/payments/qrcodes`
- `/var/lib/b2c-store/uploads/payment-proofs/images`
- `/var/lib/b2c-store/private/digital-files`
- `/var/lib/b2c-store/temp/uploads`

公開產品媒體只能透過安全 route 或受控代理提供。`private/digital-files` 不應直接暴露。

## 安全注意事項

- 不要提交 `.env`
- 不要提交 `.env.production`
- 不要提交真實資料庫密碼
- 不要提交 Gmail App Password
- 不要提交 Stripe / PayPal secret
- 不要提交 Google OAuth secret
- 不要提交 `node_modules`
- 不要提交 `.next`
- 不要暴露虛擬商品私有檔案路徑
- 後台寫入操作必須在服務端校驗 `super_admin`

## VPS 部署流程參考

```bash
git pull
pnpm install
pnpm prisma generate
pnpm prisma migrate deploy
pnpm build
pm2 restart b2c-store --update-env
```

如有產品媒體上傳功能，請確認 `/var/lib/b2c-store/uploads/products` 相關目錄存在且權限正確。

## 後續規劃

- 真實購物車資料模型與流程
- Checkout 與支付整合
- 訂單模型與訂單後台
- 會員中心
- 郵件通知
- 正式 Blog / CMS
- 數位商品私有下載 token
- 部署腳本：`scripts/deploy.sh`、`scripts/update.sh`、`scripts/backup.sh`、`scripts/uninstall.sh`
