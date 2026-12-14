const LOGIN_PATH_PREFIXES = [
  "/auth/log-in",
  "/property-owner/log-in",
  "/property-manager/log-in",
  "/facility-manager/log-in",
  "/admin/log-in",
];

function decodeBase64Url(segment) {
  if (typeof segment !== "string" || !segment) return null;
  const padded = segment
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .padEnd(Math.ceil(segment.length / 4) * 4, "=");

  if (typeof Buffer !== "undefined") {
    return Buffer.from(padded, "base64").toString("utf-8");
  }

  if (typeof atob === "function") {
    const binary = atob(padded);
    if (typeof TextDecoder !== "undefined") {
      const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    }
    return binary;
  }

  return null;
}

/**
 * Decodes the payload object of a 3-part JWT string without verifying its signature.
 * Returns null if the token is not a decodable JWT.
 */
export function decodeJwtPayload(token) {
  if (typeof token !== "string") return null;
  const trimmed = token.trim();
  if (!trimmed) return null;

  const parts = trimmed.split(".");
  if (parts.length !== 3 || !parts[1]) return null;

  try {
    const json = decodeBase64Url(parts[1]);
    if (!json) return null;
    const parsed = JSON.parse(json);
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? parsed
      : null;
  } catch {
    return null;
  }
}

/**
 * Returns true if the token is missing, empty, a malformed JWT, or an expired JWT.
 */
export function isTokenExpired(token, nowMs = Date.now()) {
  if (typeof token !== "string") return true;
  const trimmed = token.trim();
  if (!trimmed) return true;

  const parts = trimmed.split(".");
  if (parts.length === 3) {
    const payload = decodeJwtPayload(trimmed);
    if (!payload) return true;
    if (typeof payload.exp === "number" && Number.isFinite(payload.exp)) {
      return nowMs >= payload.exp * 1000;
    }
    return false;
  }

  return false;
}

/**
 * Returns true only when a non-empty, unexpired auth token is provided.
 */
export function hasValidAuthToken(token, nowMs = Date.now()) {
  return (
    typeof token === "string" &&
    token.trim().length > 0 &&
    !isTokenExpired(token, nowMs)
  );
}

/**
 * Resolves the appropriate login route for a given protected pathname.
 */
export function getDashboardLoginPath(pathname = "") {
  const path = String(pathname || "");
  if (
    path === "/dashboard/property-owner" ||
    path.startsWith("/dashboard/property-owner/")
  ) {
    return "/property-owner/log-in";
  }
  if (
    path === "/dashboard/property-manager" ||
    path.startsWith("/dashboard/property-manager/")
  ) {
    return "/property-manager/log-in";
  }
  if (
    path === "/dashboard/facility-manager" ||
    path.startsWith("/dashboard/facility-manager/")
  ) {
    return "/facility-manager/log-in";
  }
  return "/auth/log-in";
}

/**
 * Returns true when pathname targets `/dashboard` or any nested dashboard route.
 */
export function isDashboardPath(pathname = "") {
  const path = String(pathname || "");
  return path === "/dashboard" || path.startsWith("/dashboard/");
}

/**
 * Builds the login URL path with a safe `redirectUrl` query parameter.
 */
export function buildLoginRedirectPath(pathname = "", search = "") {
  const cleanPath = String(pathname || "");
  const cleanSearch = String(search || "");
  const loginPath = getDashboardLoginPath(cleanPath);

  const isAlreadyLogin = LOGIN_PATH_PREFIXES.some(
    (prefix) => cleanPath === prefix || cleanPath.startsWith(`${prefix}/`)
  );
  const isSafeRelative =
    cleanPath.startsWith("/") && !cleanPath.startsWith("//") && !isAlreadyLogin;

  if (!isSafeRelative) {
    return loginPath;
  }

  const target = `${cleanPath}${cleanSearch.startsWith("?") ? cleanSearch : ""}`;
  return `${loginPath}?redirectUrl=${encodeURIComponent(target)}`;
}
