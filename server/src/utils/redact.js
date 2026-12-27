const SENSITIVE_KEY_PATTERN =
  /^(authorization|proxy-authorization|cookie|set-cookie|x-api-key|api-key|apikey|x-auth-token|x-access-token|x-csrf-token|password|passwordhash|newpassword|currentpassword|secret|token|accesstoken|refreshtoken|bearer|privatekey|clientsecret)$/i;

const SENSITIVE_VALUE_PATTERNS = [
  /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi,
  /Basic\s+[A-Za-z0-9+/]+=*/gi,
  /eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g,
];

export function redactString(value) {
  if (typeof value !== "string") return value;
  let result = value;
  for (const pattern of SENSITIVE_VALUE_PATTERNS) {
    result = result.replace(pattern, "[REDACTED]");
  }
  return result;
}

export function redactObject(input, depth = 0) {
  if (depth > 8 || input === null || input === undefined) {
    return input;
  }

  if (typeof input === "string") {
    return redactString(input);
  }

  if (Array.isArray(input)) {
    return input.map((item) => redactObject(item, depth + 1));
  }

  if (typeof input === "object") {
    const out = {};
    for (const [key, val] of Object.entries(input)) {
      if (SENSITIVE_KEY_PATTERN.test(key)) {
        out[key] = "[REDACTED]";
      } else {
        out[key] = redactObject(val, depth + 1);
      }
    }
    return out;
  }

  return input;
}

export function redactHeaders(headers = {}) {
  if (!headers || typeof headers !== "object") return {};
  const out = {};
  for (const [key, value] of Object.entries(headers)) {
    if (SENSITIVE_KEY_PATTERN.test(key)) {
      out[key] = "[REDACTED]";
    } else if (Array.isArray(value)) {
      out[key] = value.map((v) => redactString(String(v)));
    } else {
      out[key] = redactString(String(value));
    }
  }
  return out;
}
