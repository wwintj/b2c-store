# 安全卸载客户站

卸载是高风险操作。必须先确认 `<site>` 是站点代号，不是域名，并检查 Registry 指向的 app、data、PM2 和端口。

## 0. 不知道有哪些站点？先扫描

```bash
scripts/client-sites/sitectl.sh remove --scan
```

会列出本机真实存在的所有站点（代号、角色、域名、端口、PM2 状态、数据大小、数据库名）。直接运行 `sitectl.sh remove` 可以按编号选择删除，内部仍走下面的安全卸载流程。

## 1. 必须先 Dry Run

在 `/opt/b2c-store` 执行：

```bash
scripts/client-sites/uninstall-client-site.sh \
  --site <site> \
  --dry-run
```

确认计划中的：

- 站点角色；
- 应用目录；
- 数据目录；
- PM2 名称；
- app archive 目标；
- env、数据与数据库均为 preserve。

如果任何路径或 PM2 不符合预期，立即停止。

## 2. 默认安全卸载

```bash
scripts/client-sites/uninstall-client-site.sh \
  --site <site>
```

默认行为：

- 停止并删除指定 PM2；
- 保存 PM2 状态；
- 将应用目录移动到：

```text
/opt/b2c-sites/.trash/<site>-<UTC timestamp>
```

- 归档 Registry。

默认保留：

- 数据库和数据库用户；
- `/var/lib/b2c-sites/<site>`；
- uploads、private、backups 和 logs；
- `$HOME/b2c-client-envs/<site>.env`；
- 管理员凭据文件；
- aaPanel/Nginx、DNS 和 SSL 配置。

## 3. 正式站确认

角色为 `production` 时必须显式增加：

```text
--allow-production
```

并完成交互式文字确认。不要使用非交互方式绕过人工核对。

## 4. 危险参数

以下参数可能造成不可恢复的数据损失：

```text
--remove-data
--remove-env
--drop-database
```

危险清理会要求输入：

```text
I UNDERSTAND DELETE <site>
```

### `--remove-data`

删除注册的数据目录，包括 uploads、private、backups 和 logs。只有在已经验证站外备份，并确认不再需要任何数据后才考虑。

### `--remove-env`

删除外部 env 和管理员凭据文件。失去 `APP_ENCRYPTION_KEY` 后，数据库中的加密配置可能无法恢复。

### `--drop-database`

该参数不会执行 `DROP DATABASE` 或 `DROP USER`，只输出人工检查清单。最终数据库删除必须由操作者在 aaPanel 或 MySQL 中独立复核后执行。

## 5. 人工删除数据库的边界

文档不提供无确认保护的一键 DROP 命令。人工删除前至少确认：

1. 已有经过验证的数据库备份；
2. 数据库名确实属于 `<site>`；
3. 数据库用户未被其它站点使用；
4. app 已归档；
5. 数据与 env 的保留策略已书面确认；
6. 没有未结订单、付款或合规保留要求。

## 6. 外部配置

脚本不会删除：

- aaPanel 网站；
- Nginx server block；
- DNS / Cloudflare；
- SSL 证书；
- 远程数据库；
- 外部对象存储。

确认站点已归档且不再需要访问后，逐项人工处理。

## 7. 不要做

不要在原因不明时执行：

```text
rm -rf /opt/b2c-sites
rm -rf /var/lib/b2c-sites
git reset --hard
```

不要把 `.env` 权限改为 777，也不要将 env 或备份复制到 Git 仓库。
