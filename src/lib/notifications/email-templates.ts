type EmailItem = {
  name: string;
  quantity: number;
  unitPrice: string;
  totalPrice: string;
};

type BaseEmail = {
  siteName: string;
};

function escapeHtml(value: string | null | undefined) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function layout({
  siteName,
  title,
  children
}: BaseEmail & {
  title: string;
  children: string;
}) {
  return `
    <div style="margin:0;background:#f8fafc;padding:24px;font-family:Arial,sans-serif;color:#0f172a;">
      <div style="max-width:680px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="padding:24px;border-bottom:1px solid #e2e8f0;">
          <h1 style="margin:0;font-size:22px;line-height:1.3;">${escapeHtml(title)}</h1>
        </div>
        <div style="padding:24px;font-size:14px;line-height:1.7;">${children}</div>
        <div style="padding:18px 24px;border-top:1px solid #e2e8f0;color:#64748b;font-size:12px;">
          ${escapeHtml(siteName)}
        </div>
      </div>
    </div>
  `;
}

function button(label: string, href: string) {
  return `<p style="margin:24px 0 0;"><a href="${escapeHtml(href)}" style="display:inline-block;background:#0f172a;color:#ffffff;text-decoration:none;border-radius:8px;padding:10px 16px;">${escapeHtml(label)}</a></p>`;
}

function itemTable(items: EmailItem[]) {
  const rows = items
    .map(
      (item) => `
        <tr>
          <td style="border-top:1px solid #e2e8f0;padding:10px;">${escapeHtml(item.name)}</td>
          <td style="border-top:1px solid #e2e8f0;padding:10px;text-align:center;">${item.quantity}</td>
          <td style="border-top:1px solid #e2e8f0;padding:10px;text-align:right;">${escapeHtml(item.unitPrice)}</td>
          <td style="border-top:1px solid #e2e8f0;padding:10px;text-align:right;">${escapeHtml(item.totalPrice)}</td>
        </tr>`
    )
    .join("");

  return `
    <table style="width:100%;border-collapse:collapse;margin-top:16px;font-size:13px;">
      <thead>
        <tr>
          <th style="text-align:left;padding:10px;background:#f1f5f9;">Product</th>
          <th style="text-align:center;padding:10px;background:#f1f5f9;">Qty</th>
          <th style="text-align:right;padding:10px;background:#f1f5f9;">Unit price</th>
          <th style="text-align:right;padding:10px;background:#f1f5f9;">Total</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
  `;
}

export function orderConfirmationEmail({
  siteName,
  orderNumber,
  customerName,
  createdAt,
  items,
  total,
  status,
  paymentStatus,
  orderUrl
}: BaseEmail & {
  orderNumber: string;
  customerName: string;
  createdAt: string;
  items: EmailItem[];
  total: string;
  status: string;
  paymentStatus: string;
  orderUrl: string;
}) {
  const subject = `Order confirmation - ${orderNumber}`;
  const text = [
    `Order confirmation - ${orderNumber}`,
    `Customer: ${customerName}`,
    `Placed at: ${createdAt}`,
    `Status: ${status}`,
    `Payment: ${paymentStatus}`,
    `Total: ${total}`,
    `View order: ${orderUrl}`
  ].join("\n");
  const html = layout({
    siteName,
    title: subject,
    children: `
      <p>Hello ${escapeHtml(customerName)},</p>
      <p>Thank you for your order. We have received your order details.</p>
      <p><strong>Order number:</strong> ${escapeHtml(orderNumber)}<br>
      <strong>Placed at:</strong> ${escapeHtml(createdAt)}<br>
      <strong>Status:</strong> ${escapeHtml(status)}<br>
      <strong>Payment:</strong> ${escapeHtml(paymentStatus)}</p>
      ${itemTable(items)}
      <p style="font-size:16px;text-align:right;"><strong>Total: ${escapeHtml(total)}</strong></p>
      ${button("View order", orderUrl)}
    `
  });

  return { subject, text, html };
}

export function adminNewOrderEmail({
  siteName,
  orderNumber,
  customerName,
  email,
  phone,
  total,
  adminUrl
}: BaseEmail & {
  orderNumber: string;
  customerName: string;
  email: string;
  phone: string;
  total: string;
  adminUrl: string;
}) {
  const subject = `New order received - ${orderNumber}`;
  const text = [
    subject,
    `Customer: ${customerName}`,
    `Email: ${email}`,
    `Phone: ${phone || "-"}`,
    `Total: ${total}`,
    `Admin: ${adminUrl}`
  ].join("\n");
  const html = layout({
    siteName,
    title: subject,
    children: `
      <p><strong>Customer:</strong> ${escapeHtml(customerName)}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Phone:</strong> ${escapeHtml(phone || "-")}</p>
      <p><strong>Total:</strong> ${escapeHtml(total)}</p>
      ${button("Open order", adminUrl)}
    `
  });

  return { subject, text, html };
}

export function adminContactMessageEmail({
  siteName,
  name,
  companyName,
  email,
  phone,
  category,
  subject: messageSubject,
  message,
  adminUrl
}: BaseEmail & {
  name: string;
  companyName: string;
  email: string;
  phone: string;
  category?: string;
  subject: string;
  message: string;
  adminUrl: string;
}) {
  const subject = messageSubject ? `New contact message - ${messageSubject}` : "New contact message";
  const text = [
    subject,
    `Name: ${name}`,
    `Company: ${companyName || "-"}`,
    `Email: ${email}`,
    `Phone: ${phone || "-"}`,
    `Category: ${category || "-"}`,
    `Subject: ${messageSubject || "-"}`,
    "",
    message,
    "",
    `Admin: ${adminUrl}`
  ].join("\n");
  const html = layout({
    siteName,
    title: subject,
    children: `
      <p><strong>Name:</strong> ${escapeHtml(name)}</p>
      <p><strong>Company:</strong> ${escapeHtml(companyName || "-")}</p>
      <p><strong>Email:</strong> ${escapeHtml(email)}</p>
      <p><strong>Phone:</strong> ${escapeHtml(phone || "-")}</p>
      <p><strong>Category:</strong> ${escapeHtml(category || "-")}</p>
      <p><strong>Subject:</strong> ${escapeHtml(messageSubject || "-")}</p>
      <p style="white-space:pre-wrap;">${escapeHtml(message)}</p>
      ${button("Open message", adminUrl)}
    `
  });

  return { subject, text, html };
}

export function contactAutoReplyEmail({
  siteName,
  locale,
  name
}: BaseEmail & {
  locale: string;
  name: string;
}) {
  const isZh = locale === "zh";
  const subject = isZh ? "我们已收到您的留言" : "We have received your message";
  const greetingName = name || (isZh ? "您好" : "there");
  const text = isZh
    ? `${subject}\n${greetingName}，感谢您的留言。我们已经收到您的信息，会尽快与您联系。`
    : `${subject}\nHello ${greetingName}, thank you for contacting us. We have received your message and will get back to you soon.`;
  const html = layout({
    siteName,
    title: subject,
    children: isZh
      ? `
        <p>${escapeHtml(greetingName)}，</p>
        <p>感谢您的留言。我们已经收到您的信息，会尽快与您联系。</p>
      `
      : `
        <p>Hello ${escapeHtml(greetingName)},</p>
        <p>Thank you for contacting us. We have received your message and will get back to you soon.</p>
      `
  });

  return { subject, text, html };
}

export function orderStatusUpdatedEmail({
  siteName,
  orderNumber,
  status,
  orderUrl
}: BaseEmail & {
  orderNumber: string;
  status: string;
  orderUrl: string;
}) {
  const subject = `Order status updated - ${orderNumber}`;
  const text = `${subject}\nNew status: ${status}\nView order: ${orderUrl}`;
  const html = layout({
    siteName,
    title: subject,
    children: `<p>Your order status is now <strong>${escapeHtml(status)}</strong>.</p>${button("View order", orderUrl)}`
  });

  return { subject, text, html };
}

export function paymentStatusUpdatedEmail({
  siteName,
  orderNumber,
  paymentStatus,
  orderUrl
}: BaseEmail & {
  orderNumber: string;
  paymentStatus: string;
  orderUrl: string;
}) {
  const subject = `Payment status updated - ${orderNumber}`;
  const text = `${subject}\nNew payment status: ${paymentStatus}\nView order: ${orderUrl}`;
  const html = layout({
    siteName,
    title: subject,
    children: `<p>Your payment status is now <strong>${escapeHtml(paymentStatus)}</strong>.</p>${button("View order", orderUrl)}`
  });

  return { subject, text, html };
}

export function shipmentUpdatedEmail({
  siteName,
  orderNumber,
  carrier,
  trackingNumber,
  trackingUrl,
  shippedAt,
  orderUrl
}: BaseEmail & {
  orderNumber: string;
  carrier: string;
  trackingNumber: string;
  trackingUrl: string;
  shippedAt: string;
  orderUrl: string;
}) {
  const subject = `Your order has shipped - ${orderNumber}`;
  const text = [
    subject,
    `Carrier: ${carrier || "-"}`,
    `Tracking number: ${trackingNumber || "-"}`,
    `Tracking link: ${trackingUrl || "-"}`,
    `Shipped at: ${shippedAt || "-"}`,
    `View order: ${orderUrl}`
  ].join("\n");
  const html = layout({
    siteName,
    title: subject,
    children: `
      <p>Your order has shipped.</p>
      <p><strong>Carrier:</strong> ${escapeHtml(carrier || "-")}<br>
      <strong>Tracking number:</strong> ${escapeHtml(trackingNumber || "-")}<br>
      <strong>Shipped at:</strong> ${escapeHtml(shippedAt || "-")}</p>
      ${trackingUrl ? button("Track shipment", trackingUrl) : ""}
      ${button("View order", orderUrl)}
    `
  });

  return { subject, text, html };
}

export function welcomeEmail({
  siteName,
  name,
  loginUrl,
  accountUrl
}: BaseEmail & {
  name: string;
  loginUrl: string;
  accountUrl: string;
}) {
  const subject = `Welcome to ${siteName}`;
  const text = `${subject}\nHello ${name || "there"}, welcome to ${siteName}.\nLogin: ${loginUrl}\nAccount: ${accountUrl}`;
  const html = layout({
    siteName,
    title: subject,
    children: `
      <p>Hello ${escapeHtml(name || "there")},</p>
      <p>Welcome to ${escapeHtml(siteName)}. Your account has been created successfully.</p>
      ${button("Sign in", loginUrl)}
      ${button("My account", accountUrl)}
    `
  });

  return { subject, text, html };
}
