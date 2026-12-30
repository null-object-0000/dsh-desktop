# 上游同步

每 6 小时检查一次。手动运行 Actions 中的 Upstream sync 可立即检查。勾选 smoke 会发送一条签名正确、仓库名不匹配的测试消息，预期 T3 记录为 filtered，不启动适配。

`node .github/check-upstream.mjs` 只打印最新状态。上游变化经过测试和审核后，在适配 PR 中将 `current` 对象写入 `.github/upstream.json`。不要用检查时间代替已审核的版本。

仓库 Secrets 中的 T3_UPSTREAM_URL 和 T3_UPSTREAM_KEY 分别对应本项目的 Webhook 地址和独立 HMAC 密钥。请求头为 X-Hub-Signature-256，值为 sha256= 加原始 JSON 请求体的 HMAC-SHA256 十六进制摘要。中继须原样保留正文和请求头。

仅在收到 T3 回执后缓存已送达状态。中继离线时检查失败，下次定时任务会重试仍未处理的变更。回执仅表示已送达。若适配失败，优先在 T3 继续原任务，避免重复 PR。发布需要人工操作。
