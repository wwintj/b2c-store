# B2C Store 中文文档

本目录面向第一次部署和维护 B2C Store 的中文用户。命令参数保留英文，所有占位符都需要替换。

## 第一次部署

1. [全新 Ubuntu VPS 安装空白站](install-new-vps.md)
2. [新站上线检查](launch-checklist.md)
3. [服务器安全加固](../server-security-hardening.md)

安装文档会先让你在 aaPanel 与 Ubuntu 原生 Nginx 之间选择一条路线，再继续数据库和站点安装；不要在同一台服务器运行两套争抢 80/443 的 Nginx。

空白安装会创建全新的站点，不复制任何旧站数据库、管理员、Secret 或文件。已有网站迁移不能使用空白流程替代，迁移请看[把站点迁移到另一台服务器](migrate-site.md)。

## 日常维护

- [站点更新、状态、日志与审计](update-site.md)
- [备份与恢复](../backup-and-restore.md)
- [客户站脚本参考](../../scripts/client-sites/README.md)

## 迁移到其他服务器

- [把站点迁移到另一台服务器](migrate-site.md)

## 下线与卸载

- [安全卸载站点](uninstall-site.md)

卸载默认保留数据库、uploads、private、backups、logs 和外部 env。不要跳过 dry-run。

## 出现故障

- [常见故障排查](troubleshooting.md)
- [通用上线检查](../launch-checklist.md)

先查看 `sitectl.sh logs <site>`，确认失败步骤后再处理。不要在原因不明时反复更新、删除 Migration、执行 `prisma db push`、清空数据库或删除数据目录。

## 占位符

| 占位符 | 含义 | 示例 |
|---|---|---|
| `<site>` | 站点代号，不是域名 | `demo-store` |
| `<domain>` | 不带协议和路径的主域名 | `shop.example.com` |
| `<port>` | 只监听本机的独立应用端口 | `3001` |
| `<database>` | 当前站点独立数据库名 | `b2c_demo_store` |
| `<commit>` | Git Commit 完整 SHA | `012345...` |

除非文档明确说明，命令在 `/opt/b2c-store` 主控仓库执行。
