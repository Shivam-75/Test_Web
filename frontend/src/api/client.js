const API_BASE = String(import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const CACHE_PREFIX = "wt360_cache_";
const DEFAULT_TTL_MS = 2 * 60 * 1000; // 2 min stale-while-revalidate cache

// Fast in-memory cache backed by sessionStorage
const memoryCache = new Map();

function readCache(key) {
  const mem = memoryCache.get(key);
  if (mem && Date.now() - mem.ts < DEFAULT_TTL_MS) return mem.data;
  try {
    const raw = sessionStorage.getItem(CACHE_PREFIX + key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && Date.now() - parsed.ts < DEFAULT_TTL_MS) {
      memoryCache.set(key, parsed);
      return parsed.data;
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

function writeCache(key, data) {
  const entry = { ts: Date.now(), data };
  memoryCache.set(key, entry);
  try {
    sessionStorage.setItem(CACHE_PREFIX + key, JSON.stringify(entry));
  } catch {
    // ignore quota errors
  }
}

export function invalidateCache(prefix = "") {
  if (!prefix) {
    memoryCache.clear();
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const k = sessionStorage.key(i);
        if (k && k.startsWith(CACHE_PREFIX)) sessionStorage.removeItem(k);
      }
    } catch {
      // ignore
    }
    return;
  }

  for (const key of [...memoryCache.keys()]) {
    if (key.startsWith(prefix)) memoryCache.delete(key);
  }
  try {
    for (let i = sessionStorage.length - 1; i >= 0; i--) {
      const k = sessionStorage.key(i);
      if (k && k.startsWith(CACHE_PREFIX + prefix)) sessionStorage.removeItem(k);
    }
  } catch {
    // ignore
  }
}

export function getCached(path) {
  return readCache(path);
}

// Auth uses a single HttpOnly cookie (wt360_token, 1-day expiry) — NO localStorage!
export async function apiRequest(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {}),
  };

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...options,
      method,
      headers,
      credentials: "include",
      body:
        options.body !== undefined && typeof options.body !== "string"
          ? JSON.stringify(options.body)
          : options.body,
    });
  } catch {
    throw new Error(
      "Backend server abhi start nahi hai (port 5001). Server terminal mein 'npm run dev' chalayein."
    );
  }

  const contentType = res.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await res.json()
    : await res.text();

  if (!res.ok) {
    if (res.status === 502 || res.status === 504) {
      throw new Error(
        "Backend server abhi start nahi hai ya restart ho raha hai (port 5001). Thodi der baad try karein."
      );
    }
    const message =
      (data && typeof data === "object" && data.message) ||
      `Request failed (${res.status})`;
    const error = new Error(message);
    error.status = res.status;
    error.data = data;
    throw error;
  }

  // Cache GET responses; invalidate relevant prefixes on mutations
  if (method === "GET") {
    if (!path.startsWith("/health")) {
      writeCache(path, data);
    }
  } else if (["POST", "PATCH", "PUT", "DELETE"].includes(method)) {
    const root = "/" + path.split("/").filter(Boolean)[0];
    invalidateCache(root);
    invalidateCache("/dashboard");
    if (root === "/test-runs" || root === "/requests") {
      invalidateCache("/history");
    }
  }

  return data;
}

export const api = {
  /**
   * Instant cache read + background refresh when fresh network call completes.
   */
  get: (path) => apiRequest(path, { method: "GET" }),
  getCached,
  invalidateCache,
  post: (path, body) => apiRequest(path, { method: "POST", body }),
  patch: (path, body) => apiRequest(path, { method: "PATCH", body }),
  delete: (path, body) =>
    apiRequest(path, { method: "DELETE", ...(body !== undefined ? { body } : {}) }),
  downloadUrl: (path) => `${API_BASE}${path}`,
};

export async function downloadWithAuth(path, filename) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(`Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
