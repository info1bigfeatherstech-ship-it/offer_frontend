const ACCESS_TOKEN_KEY = "dropshipper_access_token";
/** Legacy key — cleared on login/logout/refresh; refresh now lives in httpOnly cookie. */
const REFRESH_TOKEN_KEY = "dropshipper_refresh_token";
const USER_KEY = "dropshipper_user";

let refreshInFlight = null;

function decodeJwtPayload(token) {
  try {
    const parts = String(token || "").replace(/^Bearer\s+/i, "").trim().split(".");
    if (parts.length < 2) return null;
    const b64 = parts[1].replace(/-/g, "+").replace(/_/g, "/");
    const padded = b64 + "=".repeat((4 - (b64.length % 4)) % 4);
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

/** Shape check only — does not reject expired tokens (needed so we can refresh). */
function isDropshipperPortalAccessTokenShape(token) {
  if (!token) return false;
  const payload = decodeJwtPayload(token);
  if (!payload) return false;
  if (String(payload.portal || "") !== "dropshipper") return false;
  if (String(payload.type || "") !== "access") return false;
  if (!payload.id) return false;
  return true;
}

function isDropshipperPortalAccessToken(token) {
  if (!isDropshipperPortalAccessTokenShape(token)) return false;
  const payload = decodeJwtPayload(token);
  const exp = Number(payload?.exp);
  if (Number.isFinite(exp) && exp * 1e3 <= Date.now()) return false;
  return true;
}

const clearLegacyRefreshToken = () => {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    /* ignore */
  }
};

const getAuthToken = () => {
  if (typeof window === "undefined") return "";
  const portalToken = localStorage.getItem(ACCESS_TOKEN_KEY) || "";
  if (isDropshipperPortalAccessToken(portalToken)) {
    return portalToken;
  }
  const legacy = localStorage.getItem("token") || "";
  if (isDropshipperPortalAccessToken(legacy)) {
    try {
      localStorage.setItem(ACCESS_TOKEN_KEY, legacy);
    } catch {
      /* ignore */
    }
    return legacy;
  }
  // Expired-but-shaped access: keep storage so silent refresh can run.
  // Do NOT clearDropshipperSession here — that used to wipe renewability.
  if (
    isDropshipperPortalAccessTokenShape(portalToken) ||
    isDropshipperPortalAccessTokenShape(legacy)
  ) {
    if (isAuthBypassed()) {
      return localStorage.getItem("dropshipper_staff_token") || import.meta.env.VITE_DROPSHIPPER_STAFF_TOKEN || "";
    }
    return "";
  }
  // Non-dropshipper garbage in dropship keys — wipe local dropship session only.
  if (portalToken || legacy) {
    clearDropshipperSession();
  }
  if (isAuthBypassed()) {
    return localStorage.getItem("dropshipper_staff_token") || import.meta.env.VITE_DROPSHIPPER_STAFF_TOKEN || "";
  }
  return "";
};

/**
 * True when we have a live access JWT, or an expired dropshipper access JWT
 * that can still be renewed via the httpOnly refresh cookie.
 */
const hasDropshipperPanelSession = () => {
  if (isAuthBypassed()) return true;
  if (typeof window === "undefined") return false;
  const portalToken = localStorage.getItem(ACCESS_TOKEN_KEY) || localStorage.getItem("token") || "";
  if (isDropshipperPortalAccessToken(portalToken)) return true;
  if (isDropshipperPortalAccessTokenShape(portalToken)) return true;
  // One-release migration: legacy localStorage refresh can still renew into a cookie session.
  if (localStorage.getItem(REFRESH_TOKEN_KEY)) return true;
  return false;
};

const setAuthToken = (token) => {
  if (typeof window === "undefined") return;
  if (token) {
    const cleanToken = token.replace(/^Bearer\s+/i, "").trim();
    if (!isDropshipperPortalAccessToken(cleanToken)) {
      // Reject expired/invalid writes without wiping an existing renew-able session.
      return;
    }
    localStorage.setItem(ACCESS_TOKEN_KEY, cleanToken);
    localStorage.setItem("token", cleanToken);
  } else {
    clearDropshipperSession();
  }
};

const setDropshipperSession = (payload) => {
  if (typeof window === "undefined") return;
  if (payload.accessToken) {
    setAuthToken(String(payload.accessToken));
  }
  // Refresh is httpOnly cookie only — never persist in localStorage.
  clearLegacyRefreshToken();
  const profile = payload.dropshipper || payload.user;
  if (profile) {
    localStorage.setItem(USER_KEY, JSON.stringify(profile));
    localStorage.setItem("user", JSON.stringify(profile));
  }
};

const getDropshipperUser = () => {
  if (typeof window === "undefined") return null;
  const raw = localStorage.getItem(USER_KEY) || localStorage.getItem("user");
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
};

const clearDropshipperSession = () => {
  if (typeof window === "undefined") return;
  localStorage.removeItem(ACCESS_TOKEN_KEY);
  localStorage.removeItem(REFRESH_TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  localStorage.removeItem("token");
  localStorage.removeItem("user");
};

const isAuthBypassed = () => {
  return String(import.meta.env.VITE_DROPSHIPPER_AUTH_BYPASS || "").toLowerCase() === "true";
};

const FORCE_LOGIN_KEY = "dropshipper_force_login_after_activation";
const ACTIVATION_LOGIN_HINT_KEY = "dropshipper_activation_login_hint";

const markForceDropshipperLogin = (identifier) => {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(FORCE_LOGIN_KEY, "1");
    const hint = String(identifier || "").trim();
    if (hint) sessionStorage.setItem(ACTIVATION_LOGIN_HINT_KEY, hint);
    else sessionStorage.removeItem(ACTIVATION_LOGIN_HINT_KEY);
  } catch {
    /* ignore quota / private mode */
  }
};

const getActivationLoginHint = () => {
  if (typeof window === "undefined") return "";
  try {
    return String(sessionStorage.getItem(ACTIVATION_LOGIN_HINT_KEY) || "").trim();
  } catch {
    return "";
  }
};

const shouldForceDropshipperLogin = () => {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(FORCE_LOGIN_KEY) === "1";
  } catch {
    return false;
  }
};

const clearForceDropshipperLogin = () => {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(FORCE_LOGIN_KEY);
    sessionStorage.removeItem(ACTIVATION_LOGIN_HINT_KEY);
  } catch {
    /* ignore */
  }
};

/**
 * Exchange httpOnly refresh cookie (or one-shot legacy localStorage refresh) for a new access JWT.
 * Single-flight so parallel 401s share one refresh.
 */
async function refreshAccessToken() {
  if (typeof window === "undefined") return null;
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    try {
      const legacyRefresh = localStorage.getItem(REFRESH_TOKEN_KEY);
      const headers = { "Content-Type": "application/json", Accept: "application/json" };
      const body = legacyRefresh ? JSON.stringify({ refreshToken: legacyRefresh }) : "{}";

      const refreshRes = await fetch("/api/dropshipper/auth/refresh", {
        method: "POST",
        headers,
        body,
        credentials: "include"
      });

      clearLegacyRefreshToken();

      if (!refreshRes.ok) {
        // Only drop local session on definitive auth failure — not on network/5xx blips.
        if (refreshRes.status === 401 || refreshRes.status === 403) {
          clearDropshipperSession();
        }
        return null;
      }

      const refreshData = await refreshRes.json().catch(() => null);
      const nextAccess = refreshData?.accessToken;
      if (nextAccess && isDropshipperPortalAccessToken(nextAccess)) {
        setAuthToken(nextAccess);
        if (refreshData?.dropshipper) {
          try {
            localStorage.setItem(USER_KEY, JSON.stringify(refreshData.dropshipper));
            localStorage.setItem("user", JSON.stringify(refreshData.dropshipper));
          } catch {
            /* ignore */
          }
        }
        return nextAccess;
      }

      clearDropshipperSession();
      return null;
    } catch {
      return null;
    }
  })().finally(() => {
    refreshInFlight = null;
  });

  return refreshInFlight;
}

/** Ensure a non-expired access token exists (silent refresh via cookie if needed). */
async function ensureDropshipperSession() {
  if (isAuthBypassed()) return true;
  const live = getAuthToken();
  if (live && isDropshipperPortalAccessToken(live)) return true;
  if (typeof window === "undefined") return false;
  const renewed = await refreshAccessToken();
  return Boolean(renewed);
}

async function apiFetch(url, options = {}) {
  const token = getAuthToken();
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  if (token) {
    headers.set("Authorization", token.startsWith("Bearer ") ? token : `Bearer ${token}`);
  }

  let res = await fetch(url, {
    ...options,
    headers,
    credentials: options.credentials || "include"
  });

  const skipRefresh =
    url.includes("/auth/login") ||
    url.includes("/auth/refresh") ||
    url.includes("/auth/logout");

  if (res.status === 401 && !skipRefresh) {
    const nextAccess = await refreshAccessToken();
    if (nextAccess) {
      headers.set("Authorization", `Bearer ${nextAccess}`);
      res = await fetch(url, {
        ...options,
        headers,
        credentials: options.credentials || "include"
      });
    }
  }

  return res;
}

export {
  apiFetch,
  clearDropshipperSession,
  clearForceDropshipperLogin,
  ensureDropshipperSession,
  getActivationLoginHint,
  getAuthToken,
  getDropshipperUser,
  hasDropshipperPanelSession,
  isAuthBypassed,
  isDropshipperPortalAccessToken,
  markForceDropshipperLogin,
  refreshAccessToken,
  setAuthToken,
  setDropshipperSession,
  shouldForceDropshipperLogin
};
