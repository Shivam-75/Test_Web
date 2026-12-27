import dns from "dns/promises";
import net from "net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
]);

function ipv4ToInt(ip) {
  const parts = ip.split(".").map(Number);
  if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) {
    return null;
  }
  return ((parts[0] << 24) | (parts[1] << 16) | (parts[2] << 8) | parts[3]) >>> 0;
}

function inCidr4(ipInt, base, prefixLen) {
  const baseInt = ipv4ToInt(base);
  if (baseInt === null) return false;
  const mask = prefixLen === 0 ? 0 : (~0 << (32 - prefixLen)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isBlockedIp(ip) {
  const version = net.isIP(ip);
  if (version === 0) return true;

  if (version === 4) {
    const num = ipv4ToInt(ip);
    if (num === null) return true;
    const blockedRanges = [
      ["0.0.0.0", 8],       // "This network"
      ["10.0.0.0", 8],      // Private RFC1918
      ["100.64.0.0", 10],   // Carrier-grade NAT
      ["127.0.0.0", 8],     // Loopback
      ["169.254.0.0", 16],  // Link-local / Cloud metadata
      ["172.16.0.0", 12],   // Private RFC1918
      ["192.0.0.0", 24],    // IETF Protocol Assignments
      ["192.0.2.0", 24],    // TEST-NET-1
      ["192.168.0.0", 16],  // Private RFC1918
      ["198.18.0.0", 15],   // Benchmarking
      ["198.51.100.0", 24], // TEST-NET-2
      ["203.0.113.0", 24],  // TEST-NET-3
      ["224.0.0.0", 4],     // Multicast
      ["240.0.0.0", 4],     // Reserved / Broadcast
    ];
    return blockedRanges.some(([base, len]) => inCidr4(num, base, len));
  }

  // IPv6 checks
  const normalized = ip.toLowerCase();
  if (normalized === "::" || normalized === "::1") return true;
  if (normalized.startsWith("fe80:")) return true; // Link-local
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true; // Unique local
  if (normalized.startsWith("ff")) return true; // Multicast
  if (normalized.startsWith("::ffff:")) {
    const mapped = normalized.slice(7);
    if (net.isIP(mapped) === 4) {
      return isBlockedIp(mapped);
    }
  }
  return false;
}

export function normalizeAndValidateUrl(rawUrl) {
  let parsed;
  try {
    parsed = new URL(String(rawUrl).trim());
  } catch {
    throw new Error("Invalid URL format. Include http:// or https://");
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS protocols are permitted.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("Embedded credentials in URLs are not permitted.");
  }

  const hostname = parsed.hostname.toLowerCase();
  const isMetadataHost = hostname === "metadata.google.internal" || hostname === "metadata";
  const allowPrivateLab = process.env.ALLOW_PRIVATE_LAB_TARGETS === "true";

  if (!hostname || isMetadataHost) {
    throw new Error("Target hostname is blocked by SSRF safety policy.");
  }

  if (!allowPrivateLab && (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".local"))) {
    throw new Error(
      "Target hostname is blocked by SSRF safety policy. Set ALLOW_PRIVATE_LAB_TARGETS=true in server/.env for local development."
    );
  }

  return parsed;
}

/**
 * Validates that a URL uses an allowed scheme, resolves cleanly via DNS,
 * and does not point to loopback, private, link-local, multicast, or metadata IPs.
 */
export async function assertSafeTargetUrl(rawUrl) {
  const parsed = normalizeAndValidateUrl(rawUrl);
  const hostname = parsed.hostname.replace(/^\[|\]$/g, "");

  // Allow opt-in private lab mode only via explicit env flag
  const allowPrivateLab = process.env.ALLOW_PRIVATE_LAB_TARGETS === "true";

  if (net.isIP(hostname) !== 0) {
    if (!allowPrivateLab && isBlockedIp(hostname)) {
      throw new Error(
        `Target IP ${hostname} is blocked by SSRF protection policy.`
      );
    }
    return { url: parsed, addresses: [{ address: hostname, family: net.isIP(hostname) }] };
  }

  let addresses;
  try {
    addresses = await dns.lookup(hostname, { all: true, verbatim: true });
  } catch (err) {
    throw new Error(`DNS resolution failed for ${hostname}: ${err.message}`);
  }

  if (!addresses || addresses.length === 0) {
    throw new Error(`No DNS records resolved for ${hostname}`);
  }

  if (!allowPrivateLab) {
    for (const entry of addresses) {
      if (isBlockedIp(entry.address)) {
        throw new Error(
          `Target ${hostname} resolved to blocked IP (${entry.address}).`
        );
      }
    }
  }

  return { url: parsed, addresses };
}

export function isSameOrigin(targetUrl, candidateUrl) {
  try {
    const a = new URL(targetUrl);
    const b = new URL(candidateUrl);
    return a.origin === b.origin;
  } catch {
    return false;
  }
}
