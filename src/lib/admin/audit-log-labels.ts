const labels: Record<string, string> = {
  create_user: "创建账户", update_user_profile: "修改账户资料", update_user_email: "修改登录邮箱",
  update_user_role: "修改账户角色", update_user_access: "修改账户权限", disable_user: "停用账户", enable_user: "启用账户",
  reset_user_password: "重置账户密码", change_own_password: "修改本人密码", force_sign_out_user: "强制退出全部设备",
  permanently_delete_user: "永久删除账户", unlock_login_lock: "解除登录锁定", unlock_user_login_locks: "解除账户登录锁定",
  update_order_status: "修改订单状态", update_payment_status: "修改支付状态", mark_order_paid_manually: "手动标记订单已支付",
  restore_trashed_order_after_payment: "付款后恢复回收站订单", late_payment_received: "收到延迟付款", move_order_to_trash: "订单移入回收站",
  restore_order: "恢复订单", update_shipping_info: "修改发货信息", update_order_item_fulfillment: "修改订单履约状态",
  soft_delete_product: "删除产品", restore_product: "恢复产品", permanently_delete_product: "永久删除产品",
  update_product_images: "修改产品图片", set_primary_product_image: "设置产品主图", sort_product_images: "调整产品图片顺序",
  create_coupon: "创建优惠码", update_coupon: "修改优惠码", deactivate_coupon: "停用优惠码", delete_coupon: "删除优惠码",
  approve_review: "通过商品评价", reject_review: "拒绝商品评价", delete_review: "删除商品评价",
  update_payment_settings: "修改支付设置", update_notification_settings: "修改通知设置", update_seo_settings: "修改 SEO 设置",
  update_site_settings: "修改站点设置", update_site_basics_settings: "修改站点基础设置", update_site_language_settings: "修改站点语言设置",
  update_blog_settings: "修改 Blog 设置", archive_blog_post: "归档 Blog 文章", permanently_delete_blog_post: "永久删除 Blog 文章",
  update_customer_ticket: "修改客户工单", reply_customer_ticket: "回复客户工单", bulk_update_customer_tickets: "批量修改客户工单",
  blog_seo_safe_delete: "执行 Blog SEO 安全删除", bulk_permanently_delete_blog_posts: "批量永久删除 Blog 文章",
  bulk_restore_blog_posts: "批量恢复 Blog 文章", create_blog_tag_inline: "快速创建 Blog 标签", duplicate_blog_post: "复制 Blog 文章",
  reorder_blog_category: "调整 Blog 分类顺序", reorder_blog_tag: "调整 Blog 标签顺序", restore_blog_post: "恢复 Blog 文章",
  toggle_blog_category_status: "切换 Blog 分类状态", toggle_blog_tag_status: "切换 Blog 标签状态",
  generate_blog_ai_localization: "生成 Blog AI 多语言草稿", create_blog_ai_seo_fix_tag: "创建 Blog AI SEO 标签",
  generate_blog_ai_seo_fix: "生成 Blog AI SEO 修复建议", delete_category: "删除产品分类", move_category: "调整产品分类顺序",
  sort_pinned_products: "调整置顶产品顺序", update_product_media: "修改产品媒体",
  generate_category_ai_localization: "生成分类 AI 多语言草稿", generate_category_ai_seo: "生成分类 AI SEO 草稿",
  update_policy_page: "修改政策页面", create_customer_admin_note: "创建客户内部备注", update_customer_admin_note: "修改客户内部备注",
  soft_delete_customer_admin_note: "删除客户内部备注", customer_ticket_reply_email_failed: "客户工单回复邮件发送失败",
  customer_ticket_reply_email_sent: "客户工单回复邮件已发送", update_customer_ticket_note: "修改客户工单备注",
  create_faq: "创建 FAQ", update_faq: "修改 FAQ", publish_faq: "发布 FAQ", unpublish_faq: "FAQ 转为草稿",
  delete_faq: "删除 FAQ", bulk_publish_faq: "批量发布 FAQ", bulk_unpublish_faq: "批量转为草稿", bulk_delete_faq: "批量删除 FAQ",
  create_faq_category: "创建 FAQ 分类", update_faq_category: "修改 FAQ 分类", delete_faq_category: "删除 FAQ 分类",
  generate_faq_localization_draft: "生成 FAQ AI 多语言草稿",
  generate_faq_category_localization_draft: "生成 FAQ 分类 AI 多语言草稿",
  update_faq_seo_settings: "修改 FAQ 页面 SEO", upload_media_library_asset: "上传媒体文件",
  delete_media_library_asset: "删除媒体文件", regenerate_media_image_variants: "重新生成媒体优化图",
  update_all_localized_media_seo: "修改全部媒体多语言 SEO", update_localized_media_seo: "修改媒体多语言 SEO",
  update_media_file_info: "修改媒体文件信息", update_media_library_asset: "修改媒体资料", update_media_seo_metadata: "修改媒体 SEO",
  generate_media_seo_ai_localization: "生成媒体 AI SEO 多语言草稿", sync_payment_review_status: "同步付款审核状态",
  generate_product_ai_localization: "生成产品 AI 多语言草稿", admin_reply_contact_message: "管理员回复访客留言",
  bulk_update_contact_messages: "批量修改访客留言", create_contact_message_follow_up_note: "创建询盘跟进记录",
  create_contact_ticket: "创建客户工单", customer_reply_contact_message: "客户回复工单", reply_contact_message_delivery_failed: "联系消息回复发送失败",
  soft_delete_contact_message_follow_up_note: "删除询盘跟进记录", update_contact_message_follow_up_note: "修改询盘跟进记录",
  reserve_coupon: "预留优惠码", submit_product_review: "提交商品评价", create_review_follow_up: "提交评价追评",
  generate_indexnow_key: "生成 IndexNow Key", submit_indexnow_url: "提交 IndexNow URL",
  update_search_engine_submission_settings: "修改搜索引擎提交设置", update_seo_core_settings: "修改 SEO 基础设置",
  update_seo_crawl_settings: "修改 SEO 抓取设置", update_seo_sitemap_settings: "修改 Sitemap 设置",
  delete_url_lifecycle_rule: "删除 URL 生命周期规则", toggle_url_lifecycle_rule: "切换 URL 生命周期规则",
  update_about_page_settings: "修改关于我们页面", update_about_settings: "修改关于我们设置",
  update_ai_localization_settings: "修改 AI 多语言设置", update_cart_settings: "修改销售设置", update_contact_settings: "修改 Contact 设置",
  update_contact_page_settings: "修改联系我们页面", update_contact_channels_settings: "修改全站联系方式", update_floating_contact_settings: "修改浮动联系按钮",
  update_cookie_consent_settings: "修改 Cookie Consent 设置", update_currency_settings: "修改货币设置",
  generate_email_subscription_localization_draft: "生成邮件订阅多语言草稿", generate_homepage_seo_draft: "生成首页 SEO AI 草稿",
  generate_homepage_content_draft: "生成首页内容 AI 草稿", update_homepage_content_settings: "修改首页内容",
  reset_email_subscription_copy: "重置邮件订阅文案",
  update_email_subscription_settings: "修改邮件订阅设置", update_analytics_settings: "修改数据统计设置",
  update_product_structured_data_settings: "修改产品结构化数据设置", update_search_console_settings: "修改 Search Console 设置",
  update_legal_pages_settings: "修改 Legal Pages 设置", simulate_lead_notification: "模拟客户沟通通知",
  update_customer_communication_notification_settings: "修改客户沟通通知规则", update_shipping_settings: "修改配送设置",
  update_footer_settings: "修改 Footer 设置", update_header_navigation_settings: "修改 Header 导航", update_home_settings: "修改首页设置",
  update_tax_settings: "修改税费设置", blocked_legacy_delete_user: "拦截旧版账户删除操作",
  approve_payment_proof: "通过付款凭证", reject_payment_proof: "拒绝付款凭证",
  approve_review_follow_up: "通过评价追评", reject_review_follow_up: "拒绝评价追评",
  approve_review_edit_request: "通过评价修改申请", reject_review_edit_request: "拒绝评价修改申请",
  update_stripe_settings: "修改 Stripe 设置", update_paypal_settings: "修改 PayPal 设置", update_alipay_settings: "修改支付宝设置",
  update_wechat_pay_settings: "修改微信支付设置", update_lead_notification_settings: "修改询盘通知设置"
};

export function auditActionLabel(action: string) {
  return labels[action] ?? action;
}

export function auditEntityHref(entityType: string, entityId: string | null) {
  if (!entityId) return null;
  if (entityType === "user") return `/admin/users/${encodeURIComponent(entityId)}`;
  if (entityType === "order") return `/admin/orders/${encodeURIComponent(entityId)}`;
  if (entityType === "product") return `/admin/products/${encodeURIComponent(entityId)}/edit`;
  if (entityType === "contact_message") return `/admin/contact/messages/${encodeURIComponent(entityId)}`;
  return null;
}
