# Sensitive settings encryption

后台通知和支付设置中的敏感字段会以 AES-256-GCM 加密后保存到数据库 `system_settings` JSON 中，格式为：

```text
enc:v1:<base64url payload>
```

这些字段包括 Telegram Bot Token、SMTP Password、Gmail Client Secret / Refresh Token、Stripe Secret Key / Webhook Secret、PayPal Client Secret、支付宝应用私钥、微信支付 API v3 Key / 商户私钥等。

## Required environment variable

生产环境必须配置：

```bash
APP_ENCRYPTION_KEY=replace_with_real_key
```

推荐生成方式：

```bash
openssl rand -base64 32
```

也支持 64 位 hex 字符串或 32 字节 UTF-8 字符串，但推荐使用 32 bytes base64。

## Operational rules

- 不要把真实 `APP_ENCRYPTION_KEY` 提交到 GitHub。
- 部署到新服务器时，必须复制相同的 `APP_ENCRYPTION_KEY`。
- 更换或丢失 `APP_ENCRYPTION_KEY` 后，已加密的敏感配置无法解密。
- 没有 `APP_ENCRYPTION_KEY` 时，历史明文配置仍可读取使用，但保存新的敏感配置会失败。
- 数据库备份虽然只包含加密后的 secret，但仍必须按敏感备份保护。
- Audit Log 会对 token、secret、private key、password 和 `enc:v1:` 密文做脱敏，不应出现明文或完整密文。

## Legacy compatibility

旧数据库中如果存在明文 secret，服务端会继续读取使用。管理员下次保存对应设置时，敏感字段会写入为 `enc:v1:` 加密格式。

早期版本如果曾使用 `AUTH_SECRET` / `NEXTAUTH_SECRET` 加密 `enc:v1:` 值，当前版本会在解密时尝试兼容旧 key；新保存的配置只使用 `APP_ENCRYPTION_KEY`。
