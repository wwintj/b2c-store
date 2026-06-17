# 服务器安全加固检查清单

## 1. 目标

本文件用于生产服务器安全加固检查，不是自动修复脚本。执行任何防火墙、SSH、Nginx、MySQL 配置修改前，必须确认有可用的备用登录方式，避免把自己锁在服务器外。

建议先运行只读检查脚本：

```bash
bash deploy/security-check.sh
```

脚本只输出检查结果和建议，不会修改服务器配置。

## 2. 推荐服务器开放端口

推荐公网只开放：

```text
22/tcp    SSH
80/tcp    HTTP
443/tcp   HTTPS
```

安全目标：

- MySQL `3306` 不应公网开放。
- Next.js `3000` 不应公网开放。
- PM2 不应公网开放。
- 如果 SSH 改成非 22 端口，必须同步调整 UFW 规则，例如 `sudo ufw allow 你的端口/tcp`。

## 3. UFW 防火墙建议

检查：

```bash
sudo ufw status verbose
```

建议配置示例：

```bash
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

开启 UFW 前必须确认 SSH 端口已允许，否则可能把自己锁在服务器外。

## 4. SSH 安全建议

检查：

```bash
sudo sshd -T | grep -E "permitrootlogin|passwordauthentication|pubkeyauthentication"
```

建议：

- 禁止 root 直接登录。
- 优先使用 SSH key。
- 如需密码登录，必须配合强密码和 fail2ban。
- 不要在未准备 SSH key 和备用登录方式前强制关闭密码登录。

## 5. fail2ban 建议

可选安装：

```bash
sudo apt install -y fail2ban
sudo systemctl enable --now fail2ban
sudo fail2ban-client status
```

fail2ban 用于降低 SSH 暴力破解风险。安装后建议确认 jail 是否针对 `sshd` 生效。

## 6. MySQL 安全

检查 MySQL 监听地址：

```bash
sudo ss -lntp | grep 3306 || true
```

目标：

```text
MySQL 应只监听 127.0.0.1 或 localhost。
```

如果发现 `0.0.0.0:3306` 或公网地址监听，需要检查 MySQL `bind-address` 和防火墙规则。不要在不确认业务依赖前直接修改 MySQL 配置。

## 7. Next.js / PM2 安全

当前项目应通过 PM2 运行，并让 Next.js 只监听本地：

```text
next start -H 127.0.0.1 -p 3000
```

检查：

```bash
pm2 status
pm2 describe b2c-store
sudo ss -lntp | grep 3000 || true
```

目标：

```text
3000 端口应只监听 127.0.0.1，不应监听 0.0.0.0。
```

如果监听 `0.0.0.0:3000`，应调整 PM2 启动命令或环境。

## 8. Nginx 反代安全

Nginx 负责公网 `80/443`，反向代理到：

```text
http://127.0.0.1:3000
```

不要直接暴露 Next.js `3000` 端口。

建议安全响应头：

```nginx
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header X-XSS-Protection "0" always;
```

如果 HTTPS 已稳定，可以启用 HSTS：

```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

HSTS 只应在 HTTPS 完全确认稳定后启用。

## 9. 上传目录安全

上传目录不应执行脚本。项目代码已经做上传类型校验，但服务器层也应有兜底。

建议 Nginx 对 uploads 设置：

```nginx
location ~* ^/uploads/.*\.(php|phtml|phar|pl|py|jsp|asp|aspx|sh|cgi|exe|dll|bat|cmd|ps1)$ {
    deny all;
}
```

不要通过 Nginx 直接暴露 `/var/lib/b2c-store/private` 或 `/var/lib/b2c-store/private/digital-files`。

## 10. `.env` 权限

检查：

```bash
ls -l /opt/b2c-store/.env
```

建议：

```bash
chmod 600 /opt/b2c-store/.env
```

说明：

- `.env` 不应提交 Git。
- `.env` 中包含数据库连接、`APP_ENCRYPTION_KEY`、支付密钥、Gmail App Password 等敏感配置。
- 新服务器迁移必须带上原来的 `APP_ENCRYPTION_KEY`，否则数据库中已加密的敏感配置无法解密。

## 11. 备份目录权限

检查：

```bash
ls -ld /var/backups/b2c-store
find /var/backups/b2c-store -maxdepth 2 -type f -ls | head
```

建议：

- 备份目录不应在 Web 目录下。
- 备份文件权限应尽量限制。
- 数据库备份虽然部分 settings secret 已加密，但仍应保护。
- 定期把备份复制到异地位置，后续可接 R2/S3。

## 12. PM2 logrotate 检查

检查：

```bash
pm2 conf pm2-logrotate
```

目标：

```text
max_size 20M
retain 14
compress true
```

如果未安装：

```bash
pm2 install pm2-logrotate
pm2 set pm2-logrotate:max_size 20M
pm2 set pm2-logrotate:retain 14
pm2 set pm2-logrotate:compress true
```

## 13. 磁盘空间和内存检查

检查：

```bash
df -h
free -h
du -sh /var/backups/b2c-store
du -sh /opt/b2c-store/.next
```

建议：

- 磁盘使用率超过 80% 应处理。
- VPS 上 build 建议 2C / 8GB 起步。
- 小内存服务器建议配置 swap。
- 当前部署建议使用 `NODE_OPTIONS=--max-old-space-size=6144 pnpm build`。

## 14. 系统安全更新

检查：

```bash
sudo apt update
apt list --upgradable
```

建议：

- 安全更新建议低峰期执行。
- kernel 更新后可能需要 reboot。
- reboot 后检查 PM2、Nginx、MySQL 和网站访问。

## 15. Cloudflare / HTTPS / HSTS

如果使用 Cloudflare：

- 确认 SSL/TLS 模式适合当前证书配置。
- 确认源站 Nginx 已支持 HTTPS 或 Cloudflare 到源站链路安全。
- 确认上传大小限制与 Nginx `client_max_body_size` 协调。
- HSTS 只在 HTTPS 长期稳定后启用。

## 16. 新服务器安全上线清单

上线前逐项确认：

1. clone 仓库到 `/opt/b2c-store`。
2. 配置 `.env`，权限建议 `600`。
3. 配置并保存原 `APP_ENCRYPTION_KEY`。
4. 恢复数据库。
5. 恢复 uploads。
6. 安装 PM2。
7. 安装 PM2 logrotate。
8. 配置 Nginx 反代到 `127.0.0.1:3000`。
9. 检查 MySQL 只监听本地。
10. 检查 Next.js 只监听本地。
11. 配置 UFW，确认 SSH 端口已允许。
12. 检查 sitemap / robots。
13. 测试后台登录。
14. 测试数据库备份和 uploads 备份。
15. 测试 `deploy-b2c-store`。
16. 运行 `bash deploy/security-check.sh` 做只读复核。
