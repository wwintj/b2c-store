import assert from "node:assert/strict";
import { fetchSeoLiveText, isNonPublicIpAddress } from "../src/lib/admin/seo-live-fetch";

const siteUrl = "https://example.com";
const publicLookup = async () => [{ address: "93.184.216.34" }];

function mockFetch(handler: (url: string, init?: RequestInit) => Promise<Response> | Response) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = input instanceof Request ? input.url : input.toString();
    calls.push({ url, init });
    return handler(url, init);
  }) as typeof fetch;
  return { calls, fetchImpl };
}

function redirect(location?: string, status = 302) {
  const headers = new Headers();
  if (location !== undefined) headers.set("location", location);
  return new Response(null, { status, headers });
}

async function run() {
  for (const address of [
    "0.0.0.0",
    "10.0.0.1",
    "100.64.0.1",
    "127.0.0.1",
    "169.254.169.254",
    "172.16.0.1",
    "192.168.1.1",
    "198.18.0.1",
    "224.0.0.1",
    "240.0.0.1",
    "::",
    "::1",
    "fc00::1",
    "fd00::1",
    "fe80::1",
    "ff02::1"
  ]) {
    assert.equal(isNonPublicIpAddress(address), true, `${address} must be treated as non-public`);
  }
  assert.equal(isNonPublicIpAddress("93.184.216.34"), false);
  assert.equal(isNonPublicIpAddress("2606:2800:220:1:248:1893:25c8:1946"), false);

  {
    const transport = mockFetch(() => new Response("must not run"));
    const result = await fetchSeoLiveText("http://127.0.0.1/private", "http://127.0.0.1", {
      fetchImpl: transport.fetchImpl,
      lookupImpl: publicLookup
    });
    assert.equal(result.ok, false);
    assert.equal(result.url, "");
    assert.equal(transport.calls.length, 0, "an unsafe initial URL must be rejected before fetch");
  }

  {
    const transport = mockFetch(() => redirect("https://other.example/private"));
    const result = await fetchSeoLiveText(`${siteUrl}/`, siteUrl, {
      fetchImpl: transport.fetchImpl,
      lookupImpl: publicLookup
    });
    assert.equal(result.ok, false);
    assert.equal(transport.calls.length, 1);
    assert(!transport.calls.some(({ url }) => url.includes("other.example")));
    assert.equal(result.url, `${siteUrl}/`);
    assert(!result.error?.includes("other.example"));
  }

  for (const blockedTarget of ["http://127.0.0.1/metadata", "http://10.0.0.1/internal"]) {
    const transport = mockFetch(() => redirect(blockedTarget));
    const result = await fetchSeoLiveText(`${siteUrl}/`, siteUrl, {
      fetchImpl: transport.fetchImpl,
      lookupImpl: publicLookup
    });
    assert.equal(result.ok, false);
    assert.equal(transport.calls.length, 1);
    assert(!transport.calls.some(({ url }) => url === blockedTarget));
    assert.equal(result.url, `${siteUrl}/`);
    assert(!result.error?.includes(blockedTarget));
  }

  {
    let lookupCount = 0;
    const transport = mockFetch(() => redirect("/internal"));
    const result = await fetchSeoLiveText(`${siteUrl}/`, siteUrl, {
      fetchImpl: transport.fetchImpl,
      lookupImpl: async () => [{ address: lookupCount++ === 0 ? "93.184.216.34" : "10.0.0.1" }]
    });
    assert.equal(result.ok, false);
    assert.equal(transport.calls.length, 1, "a redirect that resolves privately must not be fetched");
  }

  {
    const transport = mockFetch((url) => (
      url === `${siteUrl}/` ? redirect("/home") : new Response("home", { status: 200 })
    ));
    const result = await fetchSeoLiveText(`${siteUrl}/`, siteUrl, {
      fetchImpl: transport.fetchImpl,
      lookupImpl: publicLookup
    });
    assert.equal(result.ok, true);
    assert.equal(result.url, `${siteUrl}/home`);
    assert.equal(result.text, "home");
    assert.deepEqual(transport.calls.map(({ url }) => url), [`${siteUrl}/`, `${siteUrl}/home`]);
    assert(transport.calls.every(({ init }) => init?.redirect === "manual"));
  }

  for (const status of [301, 303, 307, 308]) {
    const transport = mockFetch((url) => (
      url === `${siteUrl}/` ? redirect(`${siteUrl}/en`, status) : new Response("english", { status: 200 })
    ));
    const result = await fetchSeoLiveText(`${siteUrl}/`, siteUrl, {
      fetchImpl: transport.fetchImpl,
      lookupImpl: publicLookup
    });
    assert.equal(result.ok, true, `HTTP ${status} must support a safe same-origin redirect`);
    assert.equal(result.url, `${siteUrl}/en`);
    assert.equal(transport.calls.length, 2);
  }

  {
    const transport = mockFetch(() => redirect());
    const result = await fetchSeoLiveText(`${siteUrl}/`, siteUrl, {
      fetchImpl: transport.fetchImpl,
      lookupImpl: publicLookup
    });
    assert.equal(result.ok, false);
    assert.match(result.error || "", /Location/);
    assert.equal(transport.calls.length, 1);
  }

  {
    const transport = mockFetch(() => redirect("/loop"));
    const result = await fetchSeoLiveText(`${siteUrl}/`, siteUrl, {
      fetchImpl: transport.fetchImpl,
      lookupImpl: publicLookup,
      maxRedirects: 5
    });
    assert.equal(result.ok, false);
    assert.match(result.error || "", /重定向次数过多/);
    assert.equal(transport.calls.length, 6, "five redirects may be followed, then the loop must stop");
  }

  {
    const signals: AbortSignal[] = [];
    let callCount = 0;
    const transport = mockFetch((_url, init) => {
      if (init?.signal) signals.push(init.signal);
      callCount += 1;
      if (callCount === 1) return redirect("/slow");
      return new Promise<Response>(() => undefined);
    });
    const result = await fetchSeoLiveText(`${siteUrl}/`, siteUrl, {
      fetchImpl: transport.fetchImpl,
      lookupImpl: publicLookup,
      timeoutMs: 20
    });
    assert.equal(result.ok, false);
    assert.equal(result.error, "请求超时。");
    assert.equal(transport.calls.length, 2);
    assert.equal(signals[0], signals[1], "the redirect chain must share one AbortSignal");
    assert.equal(signals[0]?.aborted, true);
  }

  {
    let cancelled = false;
    const body = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("12345678"));
        controller.enqueue(new TextEncoder().encode("abcdefgh"));
      },
      cancel() {
        cancelled = true;
      }
    });
    const transport = mockFetch(() => new Response(body, { status: 200 }));
    const result = await fetchSeoLiveText(`${siteUrl}/`, siteUrl, {
      fetchImpl: transport.fetchImpl,
      lookupImpl: publicLookup,
      maxTextBytes: 10
    });
    assert.equal(result.ok, true);
    assert.equal(new TextEncoder().encode(result.text || "").byteLength, 10);
    assert.equal(cancelled, true, "the response reader must be cancelled at the byte limit");
  }

  console.log("SEO live fetch redirect security tests passed.");
}

run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
