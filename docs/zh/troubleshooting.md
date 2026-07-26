# 常见故障排查

先收集事实，不要在原因未知时反复运行安装或更新。

通用只读检查：

```bash
cd /opt/b2c-store
git status --short
scripts/client-sites/sitectl.sh status
scripts/client-sites/sitectl.sh logs <site>
df -h
free -h
```

## 1. GitHub `Permission denied (publickey)`

症状：Clone 或 fetch 提示无权限。

检查：

```bash
ls -la ~/.ssh
ssh -vT github-b2c-store
```

常见原因：

- Deploy Key 未添加到正确仓库；
- SSH alias、私钥路径或文件权限错误；
- 当前命令由另一个 Linux 用户执行；
- 同一 Deploy Key 已被其它仓库占用。

处理：确认 `~/.ssh/config` 的 `Host github-b2c-store` 和 `IdentityFile`，私钥权限 600、目录 700。不要复制 Mac 私钥，不要公开 `ssh -v` 中可能出现的本地路径信息。

停止条件：无法确认密钥来源或仓库权限时，不要生成新密钥覆盖旧密钥。

## 2. SSH alias 不生效

检查：

```bash
ssh -G github-b2c-store | grep -E 'hostname|user|identityfile'
```

确认命令使用的是：

```text
github-b2c-store:wwintj/b2c-store.git
```

而不是绕过 alias 的另一个地址。

## 3. 私有仓库 Clone 失败

检查目标目录是否已存在：

```bash
ls -la /opt
```

安装源仓库应位于 `/opt/b2c-store`。目录里已有未知文件时不要直接删除，先确认来源。

## 4. pnpm 版本错误

检查：

```bash
node --version
pnpm --version
grep '"packageManager"' /opt/b2c-store/package.json
```

当前应使用 `pnpm@11.5.2`：

```bash
corepack prepare pnpm@11.5.2 --activate
```

不要删除 lockfile 或改用 `npm install` 绕过版本约束。

## 5. Node 版本不兼容

检查：

```bash
node --version
pnpm exec next --version
```

新 VPS 推荐 Node.js 22 LTS。不要使用已经停止维护的 Node 版本，也不要默认复制本地开发机的实验版版本。

## 6. Sharp 安装失败

检查服务器架构、Node 和安装日志：

```bash
uname -m
node --version
pnpm install --frozen-lockfile
```

确认 amd64/arm64 与依赖支持匹配、网络可访问包源、磁盘和内存充足。不要手工编辑 lockfile 或从其它架构复制 `node_modules`。

## 7. 内存不足或 Build 被 OOM Kill

症状：进程显示 `Killed`，系统日志出现 OOM。

检查：

```bash
free -h
swapon --show
dmesg -T | grep -i -E 'out of memory|killed process'
```

处理：配置 Swap、停止无关构建并串行更新；长期应升级内存。脚本默认为 Build 设置约 4GB Node heap，但物理内存和 Swap 仍必须足够。

停止条件：Migration 已开始后发生 OOM，不要只重跑整套更新；先检查更新记录和数据库状态。

## 8. 数据库连接失败

检查：

```bash
mysql --version
ss -lntp | grep 3306
```

使用隐藏密码测试，不把密码写入命令行。核对 host、port、数据库、用户和授权。远程数据库还要检查白名单和防火墙。

## 9. `Access denied for user`

常见原因：

- 用户名或密码错误；
- 用户只允许 `localhost`，但连接 host 不匹配；
- 用户未授权目标数据库；
- aaPanel 创建的是另一个数据库用户。

不要第一时间授予全局权限。只为该站点数据库授予必要权限。

## 10. Prisma Migration 失败

先查看：

```bash
scripts/client-sites/sitectl.sh logs <site>
```

在站点 app 中只读检查：

```bash
cd /opt/b2c-sites/<site>/app
pnpm prisma migrate status
```

不要删除 Migration、执行 `prisma db push` 覆盖生产结构，或在不知道执行进度时回退 Git。若 `migrations_started=true`，先核对备份与数据库状态。

## 11. PM2 进程不存在

检查：

```bash
scripts/client-sites/sitectl.sh status
pm2 status
```

确认 Registry 中 PM2 应为 `b2c-<site>`。不要启动一个名称或端口不一致的新进程掩盖 Registry 错误。

## 12. VPS 重启后网站 502 或 PM2 列表为空

症状：重启前站点正常，重启后 `pm2 status` 没有进程，域名返回 502。

检查：

```bash
pm2 status
systemctl list-unit-files | grep -E '^pm2-'
systemctl list-units --type=service | grep pm2
```

从上述结果找到 **PM2 实际生成的服务名**，再检查：

```bash
systemctl status <PM2 生成的服务名>
journalctl -u <PM2 生成的服务名> --no-pager -n 100
```

常见原因：

- 只执行了 `pm2 save`，但没有执行 `pm2 startup` 及其生成的 systemd 命令；
- startup 由另一个 Linux 用户执行；
- PM2 服务使用的 HOME 或 Node PATH 已变化；
- 站点进程没有在正确用户下保存；
- Nginx 或本机 MySQL 没有随系统启动。

处理：

1. 确认站点原本由哪个 Linux 用户运行；
2. 在该用户会话中运行 `pm2 startup`；
3. 阅读并执行 PM2 当前生成的完整命令；
4. 站点恢复并确认列表正确后执行 `pm2 save`；
5. 分别检查 PM2、Nginx、本机 MySQL、localhost 和 HTTPS。

不要写死 `pm2-<user>.service`、用户名或 HOME，也不要直接手工创建一个猜测的 systemd unit。未确认旧服务与运行用户前，不要反复执行 startup。

## 13. PM2 online，但域名返回 502

检查：

```bash
pm2 logs b2c-<site> --lines 100 --nostream
curl -I http://127.0.0.1:<port>
ss -lntp | grep ':<port>'
nginx -t
```

本机端口失败：检查应用日志和 PM2 端口。

本机成功但公网 502：检查 Nginx `proxy_pass` 是否指向实际端口。

## 14. Google OAuth 已启用但仍提示 Client ID 是占位值

典型错误：

```text
Google OAuth is enabled but GOOGLE_CLIENT_ID is missing or still a placeholder.
```

先不要把 Client ID、Client Secret 或完整 `.env` 粘贴到日志或聊天。检查：

1. 当前操作的是不是正确的 Registry site；
2. 目标站点 `.env` 中 `ENABLE_GOOGLE_LOGIN` 是否为 `true`；
3. Client ID 是否以 `.apps.googleusercontent.com` 结尾；
4. 凭据是否仍为 `replace_`、`changeme` 或 `your_` 占位值；
5. 该 PM2 进程是否由旧流程创建并保留了历史业务环境变量。

推荐通过受保护命令重新应用：

```bash
scripts/client-sites/sitectl.sh configure-google <site>
```

该命令会备份并原子更新 `.env`，随后删除并干净重建**目标站点**的 PM2 进程，让 Next.js 重新读取当前站点配置。不要用 `pm2 restart --update-env` 继续叠加旧环境，也不要手工 `source .env`。

完成后检查：

```bash
scripts/client-sites/sitectl.sh status
scripts/client-sites/sitectl.sh audit <site>
```

并在 Google Cloud 确认：

```text
Authorized JavaScript origin: https://<domain>
Authorized redirect URI: https://<domain>/api/auth/callback/google
```

## 15. 本机健康但 HTTPS 失败

检查：

```bash
curl -I http://127.0.0.1:<port>
curl -I http://<domain>
curl -I https://<domain>
nginx -t
```

常见原因是 DNS 未生效、证书域名不匹配、80/443 未开放或 Cloudflare SSL 模式不正确。不要修改正常运行的 PM2 来处理证书问题。

## 16. Nginx 端口错误

对照：

```bash
scripts/client-sites/sitectl.sh status
grep -R "proxy_pass" /etc/nginx/sites-enabled
```

aaPanel 用户应在面板反向代理中检查。不要把 Next.js 改为监听公网来绕过 Nginx。

## 17. SSL 申请失败

先确认：

```bash
dig +short <domain>
curl -I http://<domain>
```

域名必须指向当前 VPS，80 端口可达。若由 Cloudflare 代理，按证书工具要求临时调整代理状态。不要同时让 aaPanel 和 Certbot管理同一个证书。

## 18. DNS 未生效

检查不同解析器：

```bash
dig +short <domain>
dig @1.1.1.1 +short <domain>
dig @8.8.8.8 +short <domain>
```

DNS 未生效不代表应用安装失败。先用本机端口确认应用。

## 19. Admin 登录失败

确认地址为：

```text
https://<domain>/admin
```

检查 PM2 日志、管理员邮箱大小写、安装报告和 0600 凭据文件。不要把管理员密码贴到日志或聊天。连续失败后先检查登录锁，不要不断重试。

## 20. Sitemap 域名错误

检查：

```bash
curl -fsS https://<domain>/robots.txt
curl -fsS https://<domain>/sitemap.xml
scripts/client-sites/sitectl.sh audit <site>
```

通常是 `.env` 的 `APP_URL`、`NEXT_PUBLIC_SITE_URL` 或 `NEXTAUTH_URL` 不一致。不要复制其它站 `.env`。

## 21. Audit `FAIL`

`FAIL` 会返回非零退出码并阻塞上线。阅读具体项和最新 audit log：

```bash
scripts/client-sites/sitectl.sh logs <site>
```

先修复域名、品牌、PM2、健康或公开链接问题，再重新审计。

## 22. Audit `WARN`

WARN 不一定阻塞，但必须理解。它可能表示可选 metadata、外部访问条件或暂未配置功能。不要通过删除检查或关闭 strict-brand 来隐藏真实问题。

## 23. 上传权限错误

检查：

```bash
ls -ld /var/lib/b2c-sites/<site>
ls -ld /var/lib/b2c-sites/<site>/uploads
pm2 describe b2c-<site>
```

数据目录必须由实际 PM2 用户可写。不要设置 777，也不要公开 private 目录。

## 24. 磁盘空间不足

```bash
df -h
du -sh /var/lib/b2c-sites/<site>/*
du -sh /opt/b2c-sites/<site>/app/.next
```

先确认备份保留策略和日志轮转。不要在未核对时删除最新备份、uploads 或数据库文件。

## 25. 更新失败

```bash
scripts/client-sites/sitectl.sh logs <site>
```

根据 `failed_step` 处理。Build 失败通常不会重启 PM2；Migration 已开始时必须先核对数据库。不要盲目连续运行 update。

## 26. 卸载 Dry Run 与预期不同

不要继续正式卸载。检查：

```bash
scripts/client-sites/sitectl.sh status
ls -l "$HOME/b2c-client-envs/sites"
```

确认 Registry 的 site、app、data、PM2 和 role。不要用 `rm -rf` 代替受保护卸载脚本。

## 27. 什么时候必须停止

出现以下任一情况应停止：

- 工作区有不明修改；
- app/data/PM2/域名不属于目标 site；
- 数据库名或用户归属不明确；
- 没有可验证备份却准备迁移或删除；
- Migration 已部分执行；
- 需要把 `.env`、目录或私钥设为宽松权限；
- 解决方案要求 `reset --hard`、删除 Migration、`prisma db push`、force-push 或删除整个数据目录。
