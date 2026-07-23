# 全新 Ubuntu VPS 安装空白站

本文只适用于：

- 全新的 Ubuntu 24.04 LTS VPS；
- 新域名、新数据库、新管理员和新 Secret；
- 安装一个不含旧产品、订单、Blog、FAQ、用户和上传文件的空白站。

它不是迁移教程。已有站迁移必须保留原数据库、uploads、private files、`.env` 和 `APP_ENCRYPTION_KEY`，不能用本流程替代。

## 1. 安装前准备

准备：

- Ubuntu 24.04 LTS，amd64 或 arm64；
- 一个可修改 DNS 的域名；
- GitHub 私有仓库 Deploy Key 管理权限；
- MySQL 8 数据库方案；
- root 或具备 sudo 权限的运维账号。

建议资源：

| 场景 | 配置 |
|---|---|
| 最低测试 | 2C4G，并配置 Swap |
| 小型正式站 | 2C4G 以上 |
| MySQL 同机且频繁构建 | 2C8G |

不承诺 1C1G 能稳定完成 Next.js 构建。服务器和本地开发机不必使用完全相同版本，但服务器应使用当前受支持的 LTS。本文推荐 Node.js 22 LTS。

如果使用 arm64，Node.js、MySQL 和 `sharp` 等依赖必须有该架构的可用构建。

## 2. 登录并更新系统

以下命令在新 VPS 上执行：

```bash
ssh root@<server-ip>
```

`<server-ip>` 是 VPS 公网 IP。

```bash
apt update
apt upgrade -y
apt install -y \
  git curl ca-certificates gnupg openssl iproute2
```

这一步只安装两条路线都需要的通用工具，**不要在此处提前安装 Nginx Server 或 MySQL Server**。

设置服务器时区。项目时间戳按 UTC 处理，推荐服务器也使用 UTC：

```bash
timedatectl set-timezone UTC
timedatectl
```

## 3. 先选择服务器管理路线

在继续安装 Web Server 前只选择一条路线。aaPanel 与 Ubuntu 原生 Nginx 都会占用 80/443，同一台服务器不要同时运行两套 Nginx。

Web Server 路线与数据库模式是两个独立选择：

- 使用 aaPanel Nginx 不强制使用 aaPanel MySQL，可以连接远程 MySQL；
- 使用原生 Nginx 也可以使用本机 MySQL 或远程 MySQL；
- 后续“手动数据库、自动创建、完整 DATABASE_URL”三种向导模式保持不变。

### A. aaPanel 路线

选择 aaPanel 时：

1. 不提前安装 Ubuntu `nginx`；
2. 不提前安装 Ubuntu `mysql-server`；
3. 通过你信任的 aaPanel 官方渠道安装面板；
4. 使用 aaPanel 管理网站、反向代理、SSL 和可选的本机 MySQL；
5. 如果面板环境没有向安装向导提供 `mysql` 命令，再安装与服务器数据库兼容的 MySQL Client，或按面板官方方式配置其客户端到 PATH；
6. 不再使用 Certbot 管理同一个站点证书。

本仓库不写死 aaPanel 的一键安装地址。aaPanel 安装完成后确认：

```bash
mysql --version
openssl version
ss --version
```

同时在 aaPanel 中确认 Nginx 已正常运行；如果其 Nginx binary 在 PATH 中，也可以执行：

```bash
nginx -v
```

若 `mysql` 客户端缺失，可在确认不会引入第二套 MySQL Server 后安装客户端：

```bash
apt install -y mysql-client
```

### B. Ubuntu 原生 Nginx 路线

不使用 aaPanel 时安装 Ubuntu Nginx 和 MySQL Client：

```bash
apt install -y nginx mysql-client
systemctl enable --now nginx
systemctl status nginx --no-pager
```

后续使用原生 Nginx server block，并可使用 Certbot。是否安装本机 MySQL Server 在数据库模式步骤决定。

## 4. 配置 Swap

2C4G 也建议准备 4GB Swap，减少构建被 OOM Kill 的概率：

```bash
free -h
swapon --show
```

仅在还没有 Swap 时执行：

```bash
fallocate -l 4G /swapfile
chmod 600 /swapfile
mkswap /swapfile
swapon /swapfile
```

确认成功：

```bash
swapon --show
free -h
```

将这一行加入 `/etc/fstab` 前先确认文件中没有重复的 `/swapfile`：

```text
/swapfile none swap sw 0 0
```

可以使用编辑器：

```bash
nano /etc/fstab
```

不要反复追加相同记录。

## 5. 安装 Node.js 22 LTS

下面使用 NodeSource 的签名 APT 仓库，并显式保存 GPG key，不执行来源不明的一键脚本：

```bash
mkdir -p /etc/apt/keyrings
curl -fsSL https://deb.nodesource.com/gpgkey/nodesource-repo.gpg.key \
  | gpg --dearmor -o /etc/apt/keyrings/nodesource.gpg
```

```bash
echo "deb [signed-by=/etc/apt/keyrings/nodesource.gpg] https://deb.nodesource.com/node_22.x nodistro main" \
  > /etc/apt/sources.list.d/nodesource.list
apt update
apt install -y nodejs
```

验证：

```bash
node --version
npm --version
```

## 6. 启用 Corepack 和固定 pnpm

仓库 `package.json` 当前固定：

```text
pnpm@11.5.2
```

启用并激活同一版本：

```bash
corepack enable
corepack prepare pnpm@11.5.2 --activate
pnpm --version
```

如果系统的 Node 安装不包含 `corepack`，先安装 Corepack，再执行上面的命令：

```bash
npm install -g corepack
corepack enable
corepack prepare pnpm@11.5.2 --activate
```

## 7. 安装 PM2

```bash
npm install -g pm2
pm2 --version
```

此时只安装 PM2。systemd 开机自启必须等站点安装完成并确认实际 PM2 运行用户后配置，详见本文“PM2 开机自启与重启恢复”。

## 8. 选择一种数据库部署方案

数据库部署选择独立于 aaPanel/原生 Nginx 路线。只选择一种数据库方案，不要同时安装或运行两套本机 MySQL Server。

### A. 手动创建数据库

适合 aaPanel MySQL 或其它已经由管理员创建数据库的环境。使用 aaPanel 时，通过面板安装和管理 MySQL，不要再用 APT 安装第二套 MySQL Server。

确认安装向导能够调用 MySQL Client：

```bash
mysql --version
```

稍后创建独立数据库和用户，并在向导中选择“aaPanel / 手动数据库”。

### B. 本机自动创建数据库

原生路线需要在本机运行 MySQL 时：

```bash
apt install -y mysql-server
systemctl enable --now mysql
systemctl status mysql --no-pager
```

执行交互式安全配置：

```bash
mysql_secure_installation
```

不要把 MySQL root 密码写入文档或命令行。

aaPanel 路线如需本机自动创建数据库，应先通过 aaPanel 官方方式安装 MySQL，并确认管理员账号和 `mysql` 客户端可用，不要再执行上述 APT MySQL Server 命令。

### C. 远程数据库

只需要兼容的 `mysql-client`。原生路线已安装；aaPanel 路线如缺失可单独安装客户端。提前确认远程 MySQL：

- 允许当前 VPS 访问；
- 使用 MySQL 8；
- 提供独立数据库和独立用户；
- 网络和 TLS 策略符合你的安全要求。

## 9. 验证基础环境

```bash
git --version
node --version
pnpm --version
pm2 --version
mysql --version
openssl version
ss --version
```

原生路线还应执行：

```bash
nginx -v
systemctl is-enabled nginx
systemctl is-active nginx
```

aaPanel 路线应通过面板和实际 binary 路径确认 Nginx 正常，不要求额外安装 Ubuntu Nginx。

公网安全组和防火墙只开放必要 SSH 端口以及 80/443。不要开放 3000、3001、3306 或 PM2 端口。详细安全建议见[服务器安全加固](../server-security-hardening.md)。

## 10. 配置 GitHub 私有仓库 Deploy Key

每台 VPS 使用独立的只读 Deploy Key。不要复制 Mac 私钥，也不要把私钥提交到仓库或粘贴到聊天。

创建密钥：

```bash
mkdir -p ~/.ssh
chmod 700 ~/.ssh
ssh-keygen \
  -t ed25519 \
  -C "b2c-store-vps" \
  -f ~/.ssh/id_ed25519_b2c_store
```

为私钥设置密码短语是否合适取决于自动更新方式。无人值守更新需要额外的安全密钥代理设计；不要为了方便公开私钥。

查看公钥：

```bash
cat ~/.ssh/id_ed25519_b2c_store.pub
```

在 GitHub 仓库 `wwintj/b2c-store` 的 Deploy keys 中添加公钥，不勾选写权限。

创建脚本默认使用的 SSH alias：

```bash
cat > ~/.ssh/config <<'EOF'
Host github-b2c-store
  HostName github.com
  User git
  IdentityFile ~/.ssh/id_ed25519_b2c_store
  IdentitiesOnly yes
EOF

chmod 600 ~/.ssh/config
```

验证：

```bash
ssh -T github-b2c-store
```

GitHub 可能提示认证成功但不提供 Shell，这是正常的。

Clone 主控仓库：

```bash
git clone \
  github-b2c-store:wwintj/b2c-store.git \
  /opt/b2c-store
```

```bash
cd /opt/b2c-store
git status --short
git log -3 --oneline
```

安装向导默认仓库就是 `github-b2c-store:wwintj/b2c-store`。如果改用其它 alias 或 URL，必须在安装时显式提供 `--repo`。

## 11. 安装前检查

```bash
cd /opt/b2c-store
chmod +x scripts/client-sites/*.sh
```

只读查看帮助：

```bash
scripts/client-sites/install.sh --help
scripts/client-sites/sitectl.sh --help
scripts/client-sites/uninstall-client-site.sh --help
```

检查工作区和环境：

```bash
git status --short
node --version
pnpm --version
pm2 --version
mysql --version
openssl version
ss -lntp
```

`git status --short` 应无输出。

站点代号 `<site>`：

- 不是域名；
- 只允许 1–23 位小写字母、数字和内部短横线；
- 示例：`demo-store`；
- 不要写成 `shop.example.com`。

向导默认从 3001 开始选择第一个空闲端口。即使全新服务器没有 3000 主测试站，也建议保留默认选择逻辑，不要主动把客户站改到 3000。

## 12. 准备数据库

### aaPanel 手动数据库

在 aaPanel 中：

1. 创建新数据库，例如 `b2c_demo_store`；
2. 创建独立用户，例如 `b2c_demo_store_user`；
3. 只授权该数据库；
4. 字符集选择 `utf8mb4`；
5. 安全记录数据库名、用户名和密码；
6. 安装向导选择“aaPanel / 手动数据库”。

### 自动创建数据库

适用于本机已有 MySQL 且操作者拥有管理员权限的情况。向导会：

- 隐藏读取管理员密码；
- 自动生成客户数据库密码；
- 创建或确认独立数据库和用户；
- 使用 `utf8mb4`；
- 测试连接。

如果检测到同名数据库或用户，向导会要求确认，并可能重置该独立用户密码。不要对来源不明的旧数据库继续。

### 完整 DATABASE_URL

适合远程数据库和高级用户。交互式输入会隐藏内容。生产环境不推荐：

```text
--database-url mysql://...
```

因为真实 URL 可能进入 shell history 和进程信息。

## 13. 必须先执行 Dry Run

下面示例使用手动数据库模式：

```bash
cd /opt/b2c-store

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

Dry-run 不会连接或创建数据库，也不会创建目录、写 env、Clone 客户实例、安装依赖、运行 Migration、Build、启动 PM2 或创建管理员。

核对输出中的：

- site、role、domain 和 www；
- port；
- `/opt/b2c-sites/<site>/app`；
- `/var/lib/b2c-sites/<site>`；
- `b2c-<site>`；
- database、Git ref 和 repo；
- 品牌、购物车与价格设置。

## 14. 正式安装

推荐使用交互入口：

```bash
cd /opt/b2c-store
scripts/client-sites/install.sh
```

向导依次处理：

1. 环境检查；
2. 站点代号、角色、域名和 www；
3. 站点名称、品牌、SEO、首页、Footer 和可选联系方式；
4. 购物车与价格显示；
5. 空闲端口；
6. Git ref、repo、应用根目录和数据根目录；
7. 三种数据库模式之一；
8. 是否创建初始 `super_admin`、管理员邮箱和姓名；
9. 安装计划确认；
10. 隐藏输入数据库和管理员密码；
11. 生成新的 `AUTH_SECRET`、`NEXTAUTH_SECRET` 和 `APP_ENCRYPTION_KEY`；
12. Clone、依赖安装、Prisma generate、Migration、Build 和 PM2；
13. 品牌/SEO 默认设置与可选管理员创建；
14. 写入非敏感 Registry。

管理员密码至少 12 位，只接受隐藏交互输入，不存在 `--admin-password` 参数。首次登录后应立即修改密码。

新站不能复制任何现有站点的 `.env`。默认可以关闭购物车和价格，先作为展示站上线。

安装失败时不要立刻重复运行。应用目录、数据目录、数据库或 env 可能已经创建；先阅读输出和日志，确认失败阶段。

安装成功后记录：

- 应用目录、数据目录和数据库名；
- PM2 名称和本机端口；
- 管理员地址 `https://<domain>/admin`；
- Registry 和凭据文件路径；
- 更新、审计和日志命令。

## 15. 目录与站点隔离

默认结构：

```text
/opt/b2c-sites/<site>/app
/var/lib/b2c-sites/<site>/uploads
/var/lib/b2c-sites/<site>/private
/var/lib/b2c-sites/<site>/backups
/var/lib/b2c-sites/<site>/logs
/var/lib/b2c-sites/<site>/temp/uploads
```

其它文件：

```text
$HOME/b2c-client-envs/<site>.env
$HOME/b2c-client-envs/<site>-admin-credentials.txt
$HOME/b2c-client-envs/sites/<site>.site.env
```

`sites/<site>.site.env` 是 Registry，只保存站点代号、角色、域名、路径、PM2、端口和 ref，不应包含密码、Token 或 `DATABASE_URL`。

每个站点必须独立使用数据库、`.env`、Secret、端口、PM2 和数据目录。不得共享 uploads 或 private files。

## 16. aaPanel、DNS 和 SSL

安装脚本不会管理 aaPanel、Nginx、DNS、Cloudflare 或 SSL。

在 aaPanel 中：

1. 创建网站并填写 `<domain>` 和需要的 www；
2. 不需要 PHP；
3. 添加反向代理到安装报告中的 `http://127.0.0.1:<port>`；
4. 保留 Host Header；
5. 开启 WebSocket；
6. DNS 的 A 记录指向 VPS；
7. DNS 生效后申请 SSL；
8. 开启 HTTPS。

不要写死 3001，必须使用安装报告中的端口。DNS 尚未生效时，SSL 失败不等于应用安装失败。

## 17. 原生 Nginx

不使用 aaPanel 时，为每个客户创建独立 server block。先配置 HTTP：

```nginx
server {
    listen 80;
    listen [::]:80;
    server_name <domain> www.<domain>;

    client_max_body_size 600m;

    location / {
        proxy_pass http://127.0.0.1:<port>;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
}
```

将 `<domain>` 和 `<port>` 替换为真实值。不要增加任何直接暴露 `/var/lib/b2c-sites/<site>/private` 的 Nginx location。

验证并加载：

```bash
nginx -t
systemctl reload nginx
```

DNS 生效后，可以使用 Certbot 或现有证书管理方式配置 SSL：

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d <domain> -d www.<domain>
```

如果没有启用 www，不要传第二个 `-d`。aaPanel 和 Certbot 是两种证书管理方式，不要同时管理同一个 server block。

## 18. PM2 开机自启与重启恢复

安装脚本会执行 `pm2 start` 和 `pm2 save`，但**不会替操作者创建 systemd 开机自启服务**。

站点安装成功并确认 PM2 是由预期 Linux 用户运行后，在该用户会话中执行：

```bash
pm2 status
pm2 startup
```

`pm2 startup` 会输出一条适用于当前 Linux 用户、Node 路径和 HOME 的命令。阅读并执行 PM2 自己生成的完整命令：

- 不要从其它服务器复制；
- 不要在通用文档中写死 `root`、`ubuntu` 或其它用户名；
- 不要写死任何具体的 `pm2-<user>.service`；
- 不要自行改写 PM2 输出中的用户、PATH 或 HOME。

执行 PM2 生成的命令后，再保存当前进程列表：

```bash
pm2 save
```

检查 systemd 与 PM2：

```bash
systemctl list-unit-files | grep -E '^pm2-'
systemctl list-units --type=service | grep pm2
pm2 status
```

首次正式上线前安排维护窗口做一次重启恢复测试。重启前记录：

```bash
pm2 status
scripts/client-sites/sitectl.sh status
```

由操作者确认窗口后执行：

```bash
reboot
```

重新 SSH 登录后检查：

```bash
pm2 status
scripts/client-sites/sitectl.sh status
curl -I http://127.0.0.1:<port>
curl -I https://<domain>
scripts/client-sites/sitectl.sh audit <site>
```

必须满足：

- PM2 进程自动恢复，不需要手工再次 `pm2 start`；
- 本机端口正常；
- HTTPS 正常；
- Nginx 自动启动；
- 本机部署 MySQL 时 MySQL 自动启动；
- Audit 无 `FAIL`。

## 19. 安装后首次验证

在 `/opt/b2c-store` 执行：

```bash
scripts/client-sites/sitectl.sh status
scripts/client-sites/sitectl.sh audit <site>
scripts/client-sites/sitectl.sh logs <site>
```

验证本地和公网：

```bash
curl -I http://127.0.0.1:<port>
curl -I https://<domain>
```

然后按照[新站上线检查](launch-checklist.md)完成后台登录、语言、Sitemap、Robots、上传、Contact、产品、Blog、FAQ 和法律页面验证。

## 20. 下一步

- 日常更新：[站点更新](update-site.md)
- 安全卸载：[卸载站点](uninstall-site.md)
- 出现错误：[故障排查](troubleshooting.md)
- 高级目录与恢复边界：[独立部署标准](../independent-client-deployment.md)
