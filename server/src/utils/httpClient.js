import http from "http";
import https from "https";
import { assertSafeTargetUrl } from "./ssrf.js";
import { redactHeaders } from "./redact.js";

const DEFAULT_TIMEOUT_MS = 10000;
const MAX_REDIRECTS = 5;
const MAX_BODY_BYTES = 1024 * 1024; // 1 MB cap per response

function singleRequest({
  url,
  address,
  family,
  method = "GET",
  headers = {},
  body = null,
  timeoutMs = DEFAULT_TIMEOUT_MS,
}) {
  return new Promise((resolve, reject) => {
    const isHttps = url.protocol === "https:";
    const transport = isHttps ? https : http;
    const startTime = process.hrtime.bigint();

    const safeHeaders = {
      "User-Agent": "WebTest360-SafeScanner/1.0 (+authorized-testing)",
      Accept: "*/*",
      ...headers,
    };

    let payload = null;
    if (body !== null && body !== undefined && !["GET", "HEAD"].includes(method.toUpperCase())) {
      if (Buffer.isBuffer(body)) {
        payload = body;
      } else {
        payload = typeof body === "string" ? body : JSON.stringify(body);
      }
      if (!Object.keys(safeHeaders).some((k) => k.toLowerCase() === "content-length")) {
        safeHeaders["Content-Length"] = Buffer.isBuffer(payload)
          ? payload.length
          : Buffer.byteLength(payload);
      }
    }

    const req = transport.request(
      {
        hostname: url.hostname,
        port: url.port || (isHttps ? 443 : 80),
        path: `${url.pathname}${url.search}`,
        method: method.toUpperCase(),
        headers: safeHeaders,
        timeout: timeoutMs,
        servername: isHttps ? url.hostname : undefined,
        // Pin DNS resolution to the pre-validated IP to prevent DNS rebinding
        // Handle Node 20+/24 autoSelectFamily calling lookup with { all: true }
        lookup: (_host, opts, cb) => {
          const callback = typeof opts === "function" ? opts : cb;
          const options = typeof opts === "object" && opts !== null ? opts : {};
          if (options.all) {
            return callback(null, [{ address, family }]);
          }
          return callback(null, address, family);
        },
      },
      (res) => {
        const chunks = [];
        let totalBytes = 0;

        res.on("data", (chunk) => {
          totalBytes += chunk.length;
          if (totalBytes <= MAX_BODY_BYTES) {
            chunks.push(chunk);
          }
        });

        res.on("end", () => {
          const durationMs = Number(process.hrtime.bigint() - startTime) / 1e6;
          const rawBody = Buffer.concat(chunks).toString("utf8");
          resolve({
            statusCode: res.statusCode || 0,
            statusMessage: res.statusMessage || "",
            headers: res.headers,
            body: rawBody,
            bytes: totalBytes,
            truncated: totalBytes > MAX_BODY_BYTES,
            durationMs: Math.round(durationMs * 100) / 100,
          });
        });
      }
    );

    req.on("timeout", () => {
      req.destroy(new Error(`Request timed out after ${timeoutMs}ms`));
    });

    req.on("error", (err) => {
      reject(err);
    });

    if (payload !== null) {
      req.write(payload);
    }
    req.end();
  });
}

/**
 * Executes an SSRF-safe HTTP request with manual redirect revalidation.
 */
export async function safeHttpRequest(
  rawUrl,
  {
    method = "GET",
    headers = {},
    body = null,
    timeoutMs = DEFAULT_TIMEOUT_MS,
    followRedirects = true,
    maxRedirects = MAX_REDIRECTS,
    allowedOriginOnly = false,
  } = {}
) {
  let currentUrl = rawUrl;
  const initialOrigin = new URL(rawUrl).origin;
  const redirectChain = [];
  let totalDurationMs = 0;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const { url, addresses } = await assertSafeTargetUrl(currentUrl);
    if (allowedOriginOnly && url.origin !== initialOrigin) {
      throw new Error(
        `Redirect to external origin (${url.origin}) blocked by target scope policy.`
      );
    }

    const chosen = addresses[0];
    const response = await singleRequest({
      url,
      address: chosen.address,
      family: chosen.family,
      method,
      headers,
      body,
      timeoutMs,
    });

    totalDurationMs += response.durationMs;

    const isRedirect =
      followRedirects &&
      [301, 302, 303, 307, 308].includes(response.statusCode) &&
      response.headers.location;

    if (!isRedirect) {
      return {
        finalUrl: url.toString(),
        statusCode: response.statusCode,
        statusMessage: response.statusMessage,
        headers: response.headers,
        headersRedacted: redactHeaders(response.headers),
        body: response.body,
        bytes: response.bytes,
        truncated: response.truncated,
        durationMs: Math.round(totalDurationMs * 100) / 100,
        redirectChain,
        resolvedIp: chosen.address,
      };
    }

    const nextUrl = new URL(response.headers.location, url).toString();
    redirectChain.push({
      from: url.toString(),
      to: nextUrl,
      statusCode: response.statusCode,
    });
    currentUrl = nextUrl;

    if (response.statusCode === 303) {
      method = "GET";
      body = null;
    }
  }

  throw new Error(`Exceeded maximum redirect limit (${maxRedirects}).`);
}
