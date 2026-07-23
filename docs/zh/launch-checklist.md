# 空白新站上线检查

先填写：

```text
Site：<site>
Domain：<domain>
Port：<port>
PM2：b2c-<site>
目标 Commit：<commit>
验收人：
验收时间：
```

## 必须通过

### 1. 基础运行

- [ ] `scripts/client-sites/sitectl.sh status` 显示正确域名、PM2、端口和 Commit；
- [ ] PM2 为 online；
- [ ] `curl -I http://127.0.0.1:<port>` 成功；
- [ ] `curl -I https://<domain>` 成功；
- [ ] 应用端口只监听 `127.0.0.1`，未向公网开放；
- [ ] Nginx 配置通过 `nginx -t`；
- [ ] PM2 systemd startup 已按实际运行用户配置；
- [ ] 已在 startup 配置后再次执行 `pm2 save`；
- [ ] `systemctl list-unit-files | grep -E '^pm2-'` 能看到 PM2 生成的服务；
- [ ] 计划内重启后 PM2 进程自动恢复，无需手工 `pm2 start`；
- [ ] 重启后本机端口和 HTTPS 正常；
- [ ] Nginx 在重启后自动启动；
- [ ] 如果 MySQL 部署在本机，MySQL 在重启后自动启动；
- [ ] 重启后的 `scripts/client-sites/sitectl.sh audit <site>` 无 `FAIL`；
- [ ] HTTPS 证书域名与有效期正确。

### 2. 数据库与文件

- [ ] 使用全新的独立数据库和数据库用户；
- [ ] 未复制旧站数据库、`.env` 或 Secret；
- [ ] `.env` 权限为 0600；
- [ ] uploads、private、backups、logs 和 temp 属于当前 site；
- [ ] PM2 用户可以写 uploads；
- [ ] private 目录无法通过公网直接访问；
- [ ] 备份目录存在且权限受限。

### 3. 后台与管理员

- [ ] `https://<domain>/admin` 可访问；
- [ ] 初始 `super_admin` 可以登录；
- [ ] 已修改初始管理员密码；
- [ ] 管理员账号和凭据未出现在 Git、日志或聊天中；
- [ ] 后台站点名与品牌正确。

### 4. SEO 与域名隔离

- [ ] `/robots.txt` 返回正确域名和策略；
- [ ] `/sitemap.xml` 返回正确域名；
- [ ] 首页 Canonical 使用当前域名；
- [ ] 启用语言的 hreflang 正确；
- [ ] Header、Footer、Open Graph 和 JSON-LD 不含其它站点域名；
- [ ] `scripts/client-sites/sitectl.sh audit <site>` 没有 `FAIL`。

### 5. 前台核心

- [ ] 首页可访问；
- [ ] 中文、英文和所有启用语言路径正常；
- [ ] Logo、Header 和 Footer 正确；
- [ ] 新建并查看一个测试产品；
- [ ] 产品图片上传和显示正常；
- [ ] Blog、FAQ 和法律页面可访问；
- [ ] Contact 表单能提交且后台可见；
- [ ] 购物车开关和价格开关符合上线计划。

## 可以后续配置

以下项目未启用时不应阻止展示型站点上线，但必须记录负责人和计划：

- [ ] Stripe；
- [ ] PayPal；
- [ ] Gmail / SMTP；
- [ ] Telegram；
- [ ] Google OAuth；
- [ ] 正式联系电话、WhatsApp 和社媒；
- [ ] 正式产品、Blog、FAQ 和法律内容；
- [ ] Analytics 与搜索引擎验证。

支付未配置时不要开启真实 Checkout。联系通知未配置时，应安排后台人工查看 Contact。

## 上线前命令

在 `/opt/b2c-store` 执行：

```bash
scripts/client-sites/sitectl.sh status
scripts/client-sites/sitectl.sh audit <site>
scripts/client-sites/sitectl.sh logs <site>
```

检查 PM2 systemd 与已保存进程：

```bash
systemctl list-unit-files | grep -E '^pm2-'
systemctl list-units --type=service | grep pm2
pm2 status
```

```bash
curl -I http://127.0.0.1:<port>
curl -I https://<domain>
curl -I https://<domain>/admin
curl -I https://<domain>/sitemap.xml
curl -I https://<domain>/robots.txt
```

后台未登录时 `/admin` 重定向是正常的。

## 上线结论

```text
[ ] 可以上线：所有必须项通过，Audit 无 FAIL
[ ] 暂缓上线：存在必须项失败

剩余 WARN：
负责人：
复查时间：
```
