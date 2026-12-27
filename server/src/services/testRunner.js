import dns from "dns/promises";
import tls from "tls";
import autocannon from "autocannon";
import { assertSafeTargetUrl, isSameOrigin } from "../utils/ssrf.js";
import { safeHttpRequest } from "../utils/httpClient.js";
import { redactString, redactObject } from "../utils/redact.js";

// In-memory registry of active abort controllers for emergency stop / cancel
const activeRunControllers = new Map();

export function registerRunController(runId, controller) {
  activeRunControllers.set(String(runId), controller);
}

export function cancelRunController(runId) {
  const controller = activeRunControllers.get(String(runId));
  if (controller) {
    controller.abort();
    activeRunControllers.delete(String(runId));
    return true;
  }
  return false;
}

export function clearRunController(runId) {
  activeRunControllers.delete(String(runId));
}

function percentile(sorted, p) {
  if (!sorted.length) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Math.round(sorted[Math.max(0, idx)] * 100) / 100;
}

function getJsonPath(obj, pathStr) {
  if (!pathStr || typeof obj !== "object" || obj === null) return undefined;
  return pathStr
    .replace(/^\$\.?/, "")
    .split(".")
    .reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
}

/**
 * 1. HTTP Status & Availability Check
 */
export async function runHttpCheck(targetUrl) {
  const res = await safeHttpRequest(targetUrl, { method: "GET", timeoutMs: 12000 });
  const healthy = res.statusCode >= 200 && res.statusCode < 400;
  const findings = [];

  if (!healthy) {
    findings.push({
      title: `Unexpected HTTP status ${res.statusCode}`,
      description: `The target returned HTTP ${res.statusCode} ${res.statusMessage}.`,
      severity: res.statusCode >= 500 ? "high" : "medium",
      category: "availability",
      evidenceRedacted: `GET ${res.finalUrl} -> ${res.statusCode}`,
      remediation: "Investigate application logs and ensure the endpoint serves a 2xx/3xx status.",
    });
  }

  return {
    summary: {
      healthy,
      finalUrl: res.finalUrl,
      statusCode: res.statusCode,
      statusMessage: res.statusMessage,
      responseTimeMs: res.durationMs,
      bytes: res.bytes,
      resolvedIp: res.resolvedIp,
      redirectCount: res.redirectChain.length,
      redirectChain: res.redirectChain,
      headers: res.headersRedacted,
    },
    findings,
  };
}

/**
 * 2. DNS Diagnostics
 */
export async function runDnsCheck(targetUrl) {
  const parsed = new URL(targetUrl);
  const hostname = parsed.hostname;
  const start = process.hrtime.bigint();

  const safeResolve = async (fn) => {
    try {
      return await fn();
    } catch {
      return [];
    }
  };

  const [a, aaaa, cname, mx, txt, ns] = await Promise.all([
    safeResolve(() => dns.resolve4(hostname)),
    safeResolve(() => dns.resolve6(hostname)),
    safeResolve(() => dns.resolveCname(hostname)),
    safeResolve(() => dns.resolveMx(hostname)),
    safeResolve(() => dns.resolveTxt(hostname)),
    safeResolve(() => dns.resolveNs(hostname)),
  ]);

  const resolutionTimeMs =
    Math.round((Number(process.hrtime.bigint() - start) / 1e6) * 100) / 100;

  const findings = [];
  if (a.length === 0 && aaaa.length === 0 && cname.length === 0) {
    findings.push({
      title: "No A, AAAA, or CNAME DNS records found",
      description: `Hostname ${hostname} did not return standard address records.`,
      severity: "high",
      category: "dns",
      evidenceRedacted: `hostname=${hostname}`,
      remediation: "Verify DNS zone configuration and ensure the domain resolves properly.",
    });
  }

  return {
    summary: {
      hostname,
      resolutionTimeMs,
      records: {
        A: a,
        AAAA: aaaa,
        CNAME: cname,
        MX: mx,
        TXT: txt.map((parts) => parts.join("")),
        NS: ns,
      },
    },
    findings,
  };
}

/**
 * 3. SSL / TLS Certificate Checker
 */
export async function runSslCheck(targetUrl) {
  const { url, addresses } = await assertSafeTargetUrl(targetUrl);
  const host = url.hostname;
  const port = Number(url.port) || 443;

  if (url.protocol !== "https:") {
    return {
      summary: {
        httpsEnabled: false,
        hostname: host,
        message: "Target URL uses HTTP rather than HTTPS.",
      },
      findings: [
        {
          title: "HTTPS is not configured on target URL",
          description: "Traffic over plain HTTP is unencrypted and vulnerable to interception.",
          severity: "high",
          category: "tls",
          evidenceRedacted: `protocol=${url.protocol}, url=${url.origin}`,
          remediation: "Enable TLS/HTTPS with a valid certificate and redirect HTTP traffic to HTTPS.",
        },
      ],
    };
  }

  const chosen = addresses[0];

  const certInfo = await new Promise((resolve, reject) => {
    const start = process.hrtime.bigint();
    const socket = tls.connect(
      {
        host: chosen.address,
        port,
        servername: host,
        rejectUnauthorized: false,
        timeout: 10000,
      },
      () => {
        const handshakeMs =
          Math.round((Number(process.hrtime.bigint() - start) / 1e6) * 100) / 100;
        const cert = socket.getPeerCertificate();
        const authorized = socket.authorized;
        const authError = socket.authorizationError || null;
        const protocol = socket.getProtocol();
        const cipher = socket.getCipher();
        socket.end();

        if (!cert || !cert.valid_to) {
          return reject(new Error("Could not retrieve peer TLS certificate."));
        }

        const validToDate = new Date(cert.valid_to);
        const daysRemaining = Math.floor(
          (validToDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
        );

        resolve({
          httpsEnabled: true,
          hostname: host,
          authorized,
          authorizationError: authError,
          protocol,
          cipher: cipher ? cipher.name : null,
          handshakeMs,
          subject: cert.subject?.CN || host,
          issuer: cert.issuer?.O || cert.issuer?.CN || "Unknown",
          validFrom: cert.valid_from,
          validTo: cert.valid_to,
          daysRemaining,
          serialNumber: cert.serialNumber || null,
        });
      }
    );

    socket.on("timeout", () => socket.destroy(new Error("TLS connection timed out.")));
    socket.on("error", reject);
  });

  const findings = [];
  if (!certInfo.authorized) {
    findings.push({
      title: "TLS certificate failed trust verification",
      description: `Certificate for ${host} was not trusted (${certInfo.authorizationError || "unknown reason"}).`,
      severity: "critical",
      category: "tls",
      evidenceRedacted: `authorized=false, error=${certInfo.authorizationError}`,
      remediation: "Install a valid certificate issued by a trusted Certificate Authority including intermediate chain.",
    });
  }
  if (certInfo.daysRemaining < 0) {
    findings.push({
      title: "TLS certificate has expired",
      description: `The certificate expired on ${certInfo.validTo}.`,
      severity: "critical",
      category: "tls",
      evidenceRedacted: `daysRemaining=${certInfo.daysRemaining}`,
      remediation: "Renew and deploy the TLS certificate immediately.",
    });
  } else if (certInfo.daysRemaining <= 30) {
    findings.push({
      title: `TLS certificate expires in ${certInfo.daysRemaining} days`,
      description: `The certificate will expire on ${certInfo.validTo}.`,
      severity: certInfo.daysRemaining <= 7 ? "high" : "medium",
      category: "tls",
      evidenceRedacted: `validTo=${certInfo.validTo}, daysRemaining=${certInfo.daysRemaining}`,
      remediation: "Renew the certificate and consider automating renewal (e.g., ACME / Let's Encrypt).",
    });
  }
  if (certInfo.protocol && ["TLSv1", "TLSv1.1", "SSLv3"].includes(certInfo.protocol)) {
    findings.push({
      title: `Deprecated TLS protocol negotiated (${certInfo.protocol})`,
      description: "Older TLS protocols have known cryptographic weaknesses.",
      severity: "high",
      category: "tls",
      evidenceRedacted: `protocol=${certInfo.protocol}`,
      remediation: "Disable TLS 1.0/1.1 and allow only TLS 1.2 and TLS 1.3.",
    });
  }

  return { summary: certInfo, findings };
}

/**
 * 4. Passive Security Assessment (Headers, Cookies, CORS, TLS, Metadata)
 */
export async function runSecurityScan(targetUrl) {
  const httpRes = await safeHttpRequest(targetUrl, { method: "GET", timeoutMs: 12000 });
  const headers = httpRes.headers || {};
  const findings = [];
  const checks = [];

  const recordCheck = (name, passed, severity, description, remediation, evidence = "") => {
    checks.push({ name, passed, severity });
    if (!passed) {
      findings.push({
        title: name,
        description,
        severity,
        confidence: "high",
        category: "security_header",
        evidenceRedacted: redactString(evidence),
        remediation,
      });
    }
  };

  // HTTPS check
  const isHttps = httpRes.finalUrl.startsWith("https://");
  recordCheck(
    "HTTPS Enabled",
    isHttps,
    "high",
    "The final resolved URL does not use HTTPS.",
    "Serve all traffic over HTTPS and redirect HTTP requests permanently.",
    `finalUrl=${httpRes.finalUrl}`
  );

  // HSTS
  recordCheck(
    "Missing Strict-Transport-Security (HSTS) Header",
    !isHttps || Boolean(headers["strict-transport-security"]),
    "medium",
    "HSTS instructs browsers to only connect using HTTPS and helps prevent downgrade attacks.",
    "Add header: Strict-Transport-Security: max-age=31536000; includeSubDomains",
    headers["strict-transport-security"] || "Header not present"
  );

  // CSP
  recordCheck(
    "Missing Content-Security-Policy (CSP) Header",
    Boolean(headers["content-security-policy"]),
    "medium",
    "CSP mitigates XSS and data injection attacks by restricting allowed content sources.",
    "Define a restrictive Content-Security-Policy header tailored to your application.",
    headers["content-security-policy"] ? "Present" : "Header not present"
  );

  // X-Frame-Options
  recordCheck(
    "Missing Clickjacking Protection (X-Frame-Options)",
    Boolean(headers["x-frame-options"]) ||
      String(headers["content-security-policy"] || "").includes("frame-ancestors"),
    "medium",
    "Without X-Frame-Options or CSP frame-ancestors, pages may be embedded in iframes for clickjacking.",
    "Add header: X-Frame-Options: DENY or SAMEORIGIN (or CSP frame-ancestors).",
    "Neither X-Frame-Options nor frame-ancestors found"
  );

  // X-Content-Type-Options
  recordCheck(
    "Missing X-Content-Type-Options Header",
    String(headers["x-content-type-options"] || "").toLowerCase() === "nosniff",
    "low",
    "Allows browsers to MIME-sniff responses away from the declared content type.",
    "Add header: X-Content-Type-Options: nosniff",
    String(headers["x-content-type-options"] || "Header not present")
  );

  // Referrer-Policy
  recordCheck(
    "Missing Referrer-Policy Header",
    Boolean(headers["referrer-policy"]),
    "low",
    "Referrer-Policy controls how much referrer information is shared during navigation.",
    "Add header: Referrer-Policy: strict-origin-when-cross-origin",
    headers["referrer-policy"] || "Header not present"
  );

  // Permissions-Policy
  recordCheck(
    "Missing Permissions-Policy Header",
    Boolean(headers["permissions-policy"]),
    "informational",
    "Permissions-Policy restricts access to browser features like camera, microphone, and geolocation.",
    "Add a Permissions-Policy header disabling unused browser APIs.",
    headers["permissions-policy"] || "Header not present"
  );

  // Server version disclosure
  if (headers["server"] && /\d+\.\d+/.test(String(headers["server"]))) {
    recordCheck(
      "Server Version Disclosure",
      false,
      "low",
      "The Server header exposes specific software version numbers.",
      "Suppress or mask version information in the Server response header.",
      `Server: ${headers["server"]}`
    );
  } else {
    checks.push({ name: "Server Version Hidden", passed: true, severity: "informational" });
  }

  // X-Powered-By disclosure
  if (headers["x-powered-by"]) {
    recordCheck(
      "X-Powered-By Technology Disclosure",
      false,
      "low",
      "The X-Powered-By header leaks backend framework details.",
      "Disable the X-Powered-By header (e.g. app.disable('x-powered-by') in Express).",
      `X-Powered-By: ${headers["x-powered-by"]}`
    );
  }

  // CORS review
  const acao = headers["access-control-allow-origin"];
  const acac = String(headers["access-control-allow-credentials"] || "").toLowerCase();
  if (acao === "*" && acac === "true") {
    recordCheck(
      "Insecure CORS Configuration (Wildcard with Credentials)",
      false,
      "high",
      "Combining Access-Control-Allow-Origin: * with Allow-Credentials: true is insecure.",
      "Use an explicit origin allowlist when credentials are allowed.",
      "ACAO=* with ACAC=true"
    );
  } else if (acao === "*") {
    recordCheck(
      "Permissive CORS Wildcard Detected",
      false,
      "informational",
      "Access-Control-Allow-Origin is set to '*'. Confirm this endpoint is intentionally public.",
      "Restrict CORS origins for sensitive or authenticated APIs.",
      "ACAO=*"
    );
  }

  // Cookie security attributes (redacted values)
  const rawCookies = headers["set-cookie"];
  const cookieList = Array.isArray(rawCookies) ? rawCookies : rawCookies ? [rawCookies] : [];
  for (const cookie of cookieList) {
    const cookieName = String(cookie).split("=")[0]?.trim() || "cookie";
    const lower = String(cookie).toLowerCase();
    if (isHttps && !lower.includes("secure")) {
      findings.push({
        title: `Cookie "${cookieName}" missing Secure flag`,
        description: "Cookies without Secure may be sent over unencrypted HTTP.",
        severity: "medium",
        category: "cookie",
        evidenceRedacted: `${cookieName}=[REDACTED]; (missing Secure)`,
        remediation: "Set the Secure attribute on all cookies served over HTTPS.",
      });
    }
    if (!lower.includes("httponly")) {
      findings.push({
        title: `Cookie "${cookieName}" missing HttpOnly flag`,
        description: "Cookies without HttpOnly can be read by client-side JavaScript.",
        severity: "medium",
        category: "cookie",
        evidenceRedacted: `${cookieName}=[REDACTED]; (missing HttpOnly)`,
        remediation: "Set HttpOnly for session and authentication cookies.",
      });
    }
    if (!lower.includes("samesite")) {
      findings.push({
        title: `Cookie "${cookieName}" missing SameSite attribute`,
        description: "Missing SameSite increases exposure to Cross-Site Request Forgery (CSRF).",
        severity: "low",
        category: "cookie",
        evidenceRedacted: `${cookieName}=[REDACTED]; (missing SameSite)`,
        remediation: "Set SameSite=Lax or SameSite=Strict on cookies.",
      });
    }
  }

  // Include optional SSL check if HTTPS
  let sslSummary = null;
  if (isHttps) {
    try {
      const ssl = await runSslCheck(httpRes.finalUrl);
      sslSummary = ssl.summary;
      findings.push(...ssl.findings);
    } catch {
      // Non-fatal in passive scan
    }
  }

  const passedCount = checks.filter((c) => c.passed).length;
  const totalChecks = checks.length;
  const deduction = findings.reduce((acc, f) => {
    const map = { critical: 25, high: 15, medium: 8, low: 3, informational: 0 };
    return acc + (map[f.severity] || 0);
  }, 0);
  const score = Math.max(0, 100 - deduction);

  return {
    summary: {
      finalUrl: httpRes.finalUrl,
      statusCode: httpRes.statusCode,
      securityScore: score,
      checksPassed: passedCount,
      totalChecks,
      checks,
      cookieCount: cookieList.length,
      ssl: sslSummary,
      scanner: "WebTest360 Passive Security Engine (non-destructive)",
      disclaimer:
        "Automated passive checks identify potential misconfigurations requiring manual validation.",
    },
    findings,
  };
}

/**
 * 5. Real Load Test powered by npm `autocannon` (abortable via instance.stop())
 */
export async function runLoadTest(targetUrl, config = {}, signal = null) {
  const connections = Math.max(1, Number(config.virtualUsers || config.connections) || 10);
  const forever = Boolean(config.forever);
  const duration = forever ? 3600 : Math.max(1, Number(config.durationSec || config.duration) || 10);
  const pipelining = Math.max(1, Number(config.pipelining) || 1);
  const workers = Math.max(0, Number(config.workers) || 0);
  const timeout = Math.max(1, Number(config.timeout) || 10);
  const method = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD"].includes(
    String(config.method || "GET").toUpperCase()
  )
    ? String(config.method || "GET").toUpperCase()
    : "GET";
  const profile = config.profile || "baseline";

  // SSRF safety check before starting autocannon
  await assertSafeTargetUrl(targetUrl);

  let stoppedEarly = false;
  let stopReason = null;

  const opts = {
    url: targetUrl,
    connections,
    duration,
    pipelining,
    method,
    timeout,
    ...(forever ? { forever: true } : {}),
    ...(workers > 0 ? { workers } : {}),
  };

  const result = await new Promise((resolve, reject) => {
    const instance = autocannon(opts, (err, res) => {
      if (err) return reject(err);
      resolve(res);
    });

    if (signal) {
      if (signal.aborted) {
        stoppedEarly = true;
        stopReason = "Cancelled by user (emergency stop)";
        instance.stop();
      } else {
        signal.addEventListener(
          "abort",
          () => {
            stoppedEarly = true;
            stopReason = "Cancelled by user (emergency stop)";
            instance.stop();
          },
          { once: true }
        );
      }
    }
  });

  const totalRequests = result.requests?.total || 0;
  const networkErrors = result.errors || 0;
  const timeouts = result.timeouts || 0;
  const non2xx = result.non2xx || 0;
  const errorCount = networkErrors + timeouts + non2xx;
  const errorRate = totalRequests
    ? Math.round((errorCount / totalRequests) * 10000) / 100
    : networkErrors > 0
    ? 100
    : 0;

  const avg = Math.round((result.latency?.average || 0) * 100) / 100;
  const p50 = Math.round((result.latency?.p50 || 0) * 100) / 100;
  const p90 = Math.round((result.latency?.p90 || 0) * 100) / 100;
  const p95 = Math.round(((result.latency?.p97_5 ?? result.latency?.p90) || 0) * 100) / 100;
  const p99 = Math.round((result.latency?.p99 || 0) * 100) / 100;
  const maxLatencyMs = Math.round((result.latency?.max || 0) * 100) / 100;
  const rps = Math.round((result.requests?.average || 0) * 100) / 100;
  const throughputKBps = Math.round(((result.throughput?.average || 0) / 1024) * 100) / 100;

  const statusCodes = {};
  if (result.statusCodeStats && typeof result.statusCodeStats === "object") {
    for (const [code, stat] of Object.entries(result.statusCodeStats)) {
      statusCodes[code] = stat?.count ?? stat;
    }
  } else {
    if (result["2xx"]) statusCodes["2xx"] = result["2xx"];
    if (non2xx) statusCodes["non2xx"] = non2xx;
  }

  const findings = [];
  if (errorRate > 5) {
    findings.push({
      title: `Elevated error rate during load test (${errorRate}%)`,
      description: `${errorCount} failed/non-2xx requests out of ${totalRequests} (errors: ${networkErrors}, timeouts: ${timeouts}, non-2xx: ${non2xx}).`,
      severity: errorRate > 25 ? "high" : "medium",
      category: "performance",
      evidenceRedacted: `engine=autocannon, connections=${connections}, duration=${duration}s, pipelining=${pipelining}`,
      remediation: "Inspect server logs, CPU/memory saturation, rate limits, and slow database queries.",
    });
  }
  if (p95 > 1000) {
    findings.push({
      title: `High tail latency (p95: ${p95} ms)`,
      description: `95th percentile latency exceeded 1000ms under ${connections} concurrent connections.`,
      severity: p95 > 2000 ? "high" : "medium",
      category: "performance",
      evidenceRedacted: `avg=${avg}ms, p50=${p50}ms, p95=${p95}ms, p99=${p99}ms`,
      remediation: "Add caching, optimize slow endpoints, and profile database queries.",
    });
  }

  return {
    summary: {
      engine: "autocannon",
      profile,
      method,
      pipelining,
      workers,
      timeout,
      forever,
      virtualUsers: connections,
      connections,
      configuredDurationSec: duration,
      actualDurationSec: Math.round((result.duration || duration) * 100) / 100,
      samples: result.samples || Math.round(result.duration || duration),
      totalRequests,
      rps,
      errorCount,
      networkErrors,
      timeouts,
      non2xx,
      twoXx: result["2xx"] || 0,
      errorRate,
      avgLatencyMs: avg,
      medianLatencyMs: p50,
      p90LatencyMs: p90,
      p95LatencyMs: p95,
      p99LatencyMs: p99,
      maxLatencyMs,
      throughputKBps,
      totalBytes: result.throughput?.total || 0,
      latencyTable: {
        p2_5: Math.round((result.latency?.p2_5 || 0) * 100) / 100,
        p50,
        p97_5: Math.round((result.latency?.p97_5 || 0) * 100) / 100,
        p99,
        average: avg,
        stddev: Math.round((result.latency?.stddev || 0) * 100) / 100,
        max: maxLatencyMs,
      },
      reqSecTable: {
        p1: result.requests?.p1 || 0,
        p2_5: result.requests?.p2_5 || 0,
        p50: result.requests?.p50 || 0,
        p97_5: result.requests?.p97_5 || 0,
        average: Math.round((result.requests?.average || 0) * 100) / 100,
        stddev: Math.round((result.requests?.stddev || 0) * 100) / 100,
        min: result.requests?.min || 0,
        total: totalRequests,
      },
      bytesSecTable: {
        p1: result.throughput?.p1 || 0,
        p2_5: result.throughput?.p2_5 || 0,
        p50: result.throughput?.p50 || 0,
        p97_5: result.throughput?.p97_5 || 0,
        average: result.throughput?.average || 0,
        stddev: result.throughput?.stddev || 0,
        min: result.throughput?.min || 0,
        total: result.throughput?.total || 0,
      },
      statusCodes,
      stoppedEarly,
      stopReason,
    },
    findings,
  };
}

/**
 * 6. Browser & Compatibility Check (HTML/Viewport/Link Health)
 */
export async function runBrowserCheck(targetUrl, config = {}) {
  const viewport = config.viewport || "1440x900";
  const res = await safeHttpRequest(targetUrl, { method: "GET", timeoutMs: 12000 });
  const html = res.body || "";

  const titleMatch = html.match(/<title[^>]*>([^<]*)<\/title>/i);
  const title = titleMatch ? titleMatch[1].trim() : "";
  const hasViewportMeta = /<meta[^>]+name=["']viewport["']/i.test(html);
  const hasDescriptionMeta = /<meta[^>]+name=["']description["']/i.test(html);
  const hasDoctype = /<!doctype html>/i.test(html.slice(0, 200));

  // Extract up to 8 unique internal links and verify availability
  const hrefMatches = [...html.matchAll(/href=["']([^"'#]+)["']/gi)].map((m) => m[1]);
  const internalUrls = [];
  const seen = new Set();

  for (const href of hrefMatches) {
    if (href.startsWith("mailto:") || href.startsWith("tel:") || href.startsWith("javascript:")) {
      continue;
    }
    try {
      const resolved = new URL(href, res.finalUrl).toString();
      if (isSameOrigin(res.finalUrl, resolved) && !seen.has(resolved)) {
        seen.add(resolved);
        internalUrls.push(resolved);
      }
    } catch {
      // ignore invalid href
    }
    if (internalUrls.length >= 8) break;
  }

  const linkChecks = [];
  for (const link of internalUrls) {
    try {
      const check = await safeHttpRequest(link, {
        method: "GET",
        timeoutMs: 6000,
        allowedOriginOnly: true,
      });
      linkChecks.push({ url: link, statusCode: check.statusCode, ok: check.statusCode < 400 });
    } catch (err) {
      linkChecks.push({ url: link, statusCode: 0, ok: false, error: err.message });
    }
  }

  const brokenLinks = linkChecks.filter((l) => !l.ok);
  const findings = [];

  if (!title) {
    findings.push({
      title: "Missing HTML <title> tag",
      description: "The page does not define a descriptive title element.",
      severity: "low",
      category: "browser",
      evidenceRedacted: `url=${res.finalUrl}`,
      remediation: "Add a clear, unique <title> element inside <head>.",
    });
  }
  if (!hasViewportMeta) {
    findings.push({
      title: "Missing responsive viewport meta tag",
      description: "Mobile browsers may render the page poorly without a viewport meta tag.",
      severity: "low",
      category: "browser",
      evidenceRedacted: "No <meta name='viewport'> found",
      remediation: 'Add <meta name="viewport" content="width=device-width, initial-scale=1.0">.',
    });
  }
  for (const broken of brokenLinks) {
    findings.push({
      title: `Broken internal link (${broken.statusCode || "error"})`,
      description: `Internal link ${broken.url} failed to load cleanly.`,
      severity: "medium",
      category: "browser",
      evidenceRedacted: `${broken.url} -> ${broken.statusCode || broken.error}`,
      remediation: "Update or remove the broken internal link.",
    });
  }

  return {
    summary: {
      finalUrl: res.finalUrl,
      statusCode: res.statusCode,
      viewport,
      pageTitle: title || "(missing)",
      hasDoctype,
      hasViewportMeta,
      hasDescriptionMeta,
      responseTimeMs: res.durationMs,
      linksChecked: linkChecks.length,
      brokenLinkCount: brokenLinks.length,
      linkChecks,
      engine: "WebTest360 DOM/Link Inspector (Playwright worker ready)",
    },
    findings,
  };
}

/**
 * 7. Single API Request Execution with Assertions
 */
export async function executeApiRequest({
  baseUrl,
  path = "/",
  method = "GET",
  headers = {},
  queryParams = {},
  body = null,
  assertions = [],
}) {
  const url = new URL(path || "/", baseUrl);
  if (queryParams && typeof queryParams === "object") {
    for (const [k, v] of Object.entries(queryParams)) {
      if (k && v !== undefined && v !== null) {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const res = await safeHttpRequest(url.toString(), {
    method,
    headers,
    body: body || null,
    timeoutMs: 15000,
    allowedOriginOnly: true,
  });

  let parsedJson = null;
  try {
    parsedJson = JSON.parse(res.body);
  } catch {
    parsedJson = null;
  }

  const assertionResults = (assertions || []).map((a) => {
    let passed = false;
    let actual = "";
    if (a.type === "status_equals") {
      actual = String(res.statusCode);
      passed = actual === String(a.expected).trim();
    } else if (a.type === "response_time_lt") {
      actual = `${res.durationMs}ms`;
      passed = res.durationMs < Number(a.expected);
    } else if (a.type === "header_exists") {
      const val = res.headers[String(a.target || a.expected).toLowerCase()];
      actual = val ? "present" : "missing";
      passed = Boolean(val);
    } else if (a.type === "body_contains") {
      passed = res.body.includes(String(a.expected));
      actual = passed ? "matched" : "not found";
    } else if (a.type === "json_path_equals") {
      const found = getJsonPath(parsedJson, a.target);
      actual = found === undefined ? "undefined" : String(found);
      passed = actual === String(a.expected);
    }
    return { ...a, passed, actual };
  });

  return {
    request: {
      method: method.toUpperCase(),
      url: url.toString(),
      headersRedacted: redactObject(headers),
    },
    response: {
      statusCode: res.statusCode,
      statusMessage: res.statusMessage,
      durationMs: res.durationMs,
      bytes: res.bytes,
      truncated: res.truncated,
      headersRedacted: res.headersRedacted,
      body: redactString(res.body.slice(0, 50000)),
      isJson: parsedJson !== null,
    },
    assertions: assertionResults,
    allAssertionsPassed: assertionResults.every((r) => r.passed),
  };
}
