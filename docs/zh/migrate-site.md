# 把站点迁移到另一台服务器

适用于把一个已经在运行的站点（例如 `ssrchina`）从旧 VPS 整体搬到新 VPS：数据库、上传文件、私有文件、`.env`、代码版本全部保持一致，域名不变。

迁移分两次导入：

1. **试运行导入**：旧站照常运行，导出一份迁移包，在新服务器导入并用 hosts 测试；
2. **最终同步**：旧站停机后再导出一次，新服务器用 `--replace` 覆盖试运行的数据，然后切换 DNS。

这样停机时间只有"导出 + 传输 + 构建"的十几分钟，而且切换前已经在新服务器上验证过。

## 1. 准备新服务器

在新服务器上：

1. 安装与旧服务器相同主版本的 Node.js、pnpm（版本与 `package.json` 一致）、PM2、MySQL 8、Nginx 或 aaPanel；
2. 用运行站点的普通用户（例如 `ubuntu`）配置 GitHub 部署密钥和 `~/.ssh/config` 中的 `github-b2c-store` 别名，并确认 `ssh -T github-b2c-store` 成功，见[全新 VPS 安装](install-new-vps.md)；
3. 克隆主控仓库到 `/opt/b2c-store`；
4. 在 aaPanel 的“数据库”页面创建一个**空**数据库和用户。库名和用户名可以与旧服务器相同；
5. 如果站点目录在 `/var/lib` 或 `/opt` 下，先用 sudo 建好并交给运行用户，例如：

```bash
sudo mkdir -p /var/lib/b2c-store && sudo chown ubuntu: /var/lib/b2c-store
```

导入脚本会在检查阶段提示缺少哪些目录权限。

## 2. 旧服务器：导出迁移包

```bash
cd /opt/b2c-store
scripts/client-sites/sitectl.sh export --site <site> --dry-run
scripts/client-sites/sitectl.sh export --site <site>
```

先把旧服务器的主控仓库更新到包含迁移脚本的版本：

```bash
cd /opt/b2c-store && git fetch origin && git checkout --detach origin/main
```

迁移包记录的是应用目录**当前检出的 commit**，新服务器会运行这个版本。`ssrchina` 的应用目录就是 `/opt/b2c-store` 主控仓库本身，所以新服务器会运行刚刚拉取的最新版本，相当于迁移时顺带做了一次升级；导入时会自动执行 `prisma migrate deploy`。普通客户站的应用目录在 `/opt/b2c-sites/<site>/app`，不受影响。

迁移包保存在 `~/b2c-migrations/<site>-migration-<时间>.tar`，旁边有一个 `.sha256` 校验文件。迁移包里有 `.env`（含密钥），权限为 600，不要放到公开位置。

## 3. 传到新服务器

```bash
scp ~/b2c-migrations/<site>-migration-<时间>.tar* ubuntu@<新服务器IP>:~/
```

两个文件都要传，导入时会自动校验完整性。

## 4. 新服务器：导入并启动

```bash
cd /opt/b2c-store
scripts/client-sites/sitectl.sh import --package ~/<site>-migration-<时间>.tar --dry-run
scripts/client-sites/sitectl.sh import --package ~/<site>-migration-<时间>.tar
```

脚本会隐藏输入新数据库的密码（直接回车 = 沿用旧服务器的密码），然后**先完成全部检查**：命令是否齐全、端口和 PM2 名称是否空闲、目录权限、数据库能否连接且为空。任何一项不通过都会列出原因并退出，不做任何改动。

检查通过后输入 `IMPORT <site>` 确认，脚本依次：

1. 在本机登记站点；
2. 把代码检出到与旧服务器**完全相同的 commit**；
3. 恢复 uploads 和 private；
4. 写入 `.env`，只替换数据库连接（以及目录变化时的上传路径）；
5. 导入数据库；
6. `pnpm install`、`prisma generate`、`prisma migrate deploy`、`pnpm build`；
7. 启动 PM2 并保存；
8. 检查 `http://127.0.0.1:<port>` 能否访问。

任何一步失败都会停下并列出已经完成的步骤。修好原因后加 `--replace` 重新运行即可。

数据库、端口、目录与旧服务器不同时，用 `--db-name`、`--db-user`、`--db-host`、`--port`、`--app-dir`、`--data-dir` 指定，详见 `import-site.sh --help`。

## 5. 切换前测试

1. 在 aaPanel/Nginx 中为域名配置反向代理到 `http://127.0.0.1:<port>`，并申请 SSL。使用 Cloudflare 时启用 `real_ip`，见 [`deploy/nginx/b2c-store.example.conf`](../../deploy/nginx/b2c-store.example.conf)；
2. 在自己电脑的 hosts 文件中把域名指向新服务器 IP；
3. 检查首页、后台登录、商品图片、下单、支付回调、邮件；
4. 测试完删除 hosts 中的这一行。

## 6. 最终同步与切换

旧服务器：

```bash
scripts/client-sites/sitectl.sh export --site <site> --stop-site
```

`--stop-site` 会要求输入 `STOP <site>`，然后停止旧站 PM2 再导出，保证导出后不会有新订单写到旧服务器。如果放弃迁移，用提示中的 `pm2 start` 命令恢复旧站。

把新的迁移包传到新服务器，然后：

```bash
scripts/client-sites/sitectl.sh import --package ~/<新迁移包>.tar --replace
```

`--replace` 会先把试运行导入的数据目录内容、`.env` 和数据库导出到 `~/b2c-replaced-sites/<site>-<时间>`，再清空并重新导入，确认文字为 `REPLACE <site>`。

最后在 DNS 或 Cloudflare 中把域名改为新服务器 IP（Cloudflare 改源站 IP 后几乎立即生效）。

## 7. 收尾

- 观察几天确认新服务器稳定后，在旧服务器用 `sitectl.sh remove` 清理旧站，见[安全卸载](uninstall-site.md)；
- 删除新服务器上的 `~/b2c-replaced-sites/<site>-<时间>` 和两边的迁移包；
- 确认新服务器的定时备份已经配置。
