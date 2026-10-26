// Nginx overwrites X-Real-IP with $remote_addr, so it is the only header a client cannot forge.
// Behind Cloudflare, configure nginx real_ip (see deploy/nginx) so $remote_addr is the visitor IP.
export function getClientIp(headers: Headers) {
  const realIp = headers.get("x-real-ip")?.trim();
  if (realIp) {
    return realIp;
  }

  // $proxy_add_x_forwarded_for appends the peer address, so only the last entry is trustworthy.
  const forwardedFor = headers.get("x-forwarded-for")?.split(",").pop()?.trim();
  return forwardedFor || "unknown";
}

export function getUserAgent(headers: Headers) {
  return headers.get("user-agent")?.slice(0, 500) || null;
}
