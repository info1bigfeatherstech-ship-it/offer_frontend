import { apiFetch, clearDropshipperSession, setAuthToken } from "../lib/api";
async function parseJson(res) {
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const message = data?.message || data?.error || `Request failed (${res.status})`;
    const err = new Error(message);
    err.status = res.status;
    err.code = data?.code;
    err.data = data;
    throw err;
  }
  return data;
}
async function publicFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }
  return fetch(url, {
    ...options,
    headers,
    credentials: options.credentials || "include"
  });
}
const dropshipperAuthService = {
  /**
   * GET /auth/subscription-settings
   * Fetches public subscription fee & registrationOpen flag
   */
  async getSubscriptionSettings() {
    try {
      const res = await publicFetch("/api/dropshipper/auth/subscription-settings");
      return await parseJson(res);
    } catch (err) {
      if (err?.status === 404 || err?.code === "ROUTE_NOT_FOUND" || String(err?.message || "").includes("Cannot GET")) {
        return {
          success: true,
          settings: {
            channel: "dropship",
            subscriptionAmountInr: 800,
            subscriptionDurationMonths: 12,
            subscriptionYears: 1,
            subscriptionDurationLabel: "1 year",
            minOrdersPerMonth: 0,
            expiryWarningDays: 0,
            registrationOpen: true
          },
          isFallback: true
        };
      }
      throw err;
    }
  },
  /**
   * POST /auth/register/start
   * Validate applicant + fee preview (no DB record written)
   */
  async startRegistration(body) {
    const res = await publicFetch("/api/dropshipper/auth/register/start", {
      method: "POST",
      body: JSON.stringify(body)
    });
    return parseJson(res);
  },
  /**
   * POST /auth/register/create-payment
   * Multipart: form fields + idProof + businessAddressProof (Cloudinary on server).
   */
  async createRegistrationPayment(body, files) {
    const form = new FormData();
    form.append("fullName", body.fullName);
    form.append("email", body.email);
    form.append("phone", body.phone);
    form.append("whatsappNumber", body.whatsappNumber);
    if (body.businessName) form.append("businessName", body.businessName);
    form.append("permanentAddress", body.permanentAddress);
    form.append("haveShop", body.haveShop ? "true" : "false");
    form.append("businessAddress", body.businessAddress);
    form.append("deliveryAddress", body.deliveryAddress);
    form.append("sellingPlaceFrom", body.sellingPlaceFrom);
    form.append("sellingZoneCity", body.sellingZoneCity);
    form.append("productCategory", body.productCategory);
    form.append("monthlyEstimatedPurchase", String(body.monthlyEstimatedPurchase));
    form.append("idProof", files.idProof);
    form.append("businessAddressProof", files.businessAddressProof);
    const res = await publicFetch("/api/dropshipper/auth/register/create-payment", {
      method: "POST",
      body: form
    });
    return parseJson(res);
  },
  /**
   * POST /auth/register/verify-payment
   * Verifies Razorpay signature and puts request into admin pending queue
   */
  async verifyRegistrationPayment(body) {
    const res = await publicFetch("/api/dropshipper/auth/register/verify-payment", {
      method: "POST",
      body: JSON.stringify(body)
    });
    return parseJson(res);
  },
  /**
   * GET /auth/register/status/:requestId?email=&phone=
   * Polls or retrieves registration approval status
   */
  async getRegistrationStatus(requestId, query) {
    const params = new URLSearchParams();
    if (query.email) params.set("email", query.email.trim());
    if (query.phone) params.set("phone", query.phone.trim());
    const queryString = params.toString() ? `?${params.toString()}` : "";
    const res = await publicFetch(`/api/dropshipper/auth/register/status/${encodeURIComponent(requestId)}${queryString}`);
    return parseJson(res);
  },
  /**
   * POST /auth/activate/send-otp
   * Request email OTP after admin approval
   */
  async sendActivationOtp(body) {
    const res = await publicFetch("/api/dropshipper/auth/activate/send-otp", {
      method: "POST",
      body: JSON.stringify(body)
    });
    return parseJson(res);
  },
  /**
   * POST /auth/activate/complete
   * Submit OTP + create login password (and optional confirmPassword)
   */
  async completeActivation(body) {
    const res = await publicFetch("/api/dropshipper/auth/activate/complete", {
      method: "POST",
      body: JSON.stringify(body)
    });
    return parseJson(res);
  },
  /**
   * POST /auth/login
   * Dropshipper portal login: email/phone + password -> accessToken (+ httpOnly refresh cookie)
   */
  async login(body) {
    const res = await publicFetch("/api/dropshipper/auth/login", {
      method: "POST",
      body: JSON.stringify(body)
    });
    return parseJson(res);
  },
  /**
   * POST /auth/refresh
   * Renews access via httpOnly refresh cookie (credentials: include).
   * Optional body.refreshToken only for legacy localStorage migration.
   */
  async refreshToken(refreshTokenParam) {
    const legacy =
      refreshTokenParam ||
      (typeof window !== "undefined" ? localStorage.getItem("dropshipper_refresh_token") : null);
    const res = await publicFetch("/api/dropshipper/auth/refresh", {
      method: "POST",
      body: JSON.stringify(legacy ? { refreshToken: legacy } : {})
    });
    const data = await parseJson(res);
    if (typeof window !== "undefined") {
      try {
        localStorage.removeItem("dropshipper_refresh_token");
      } catch {
        /* ignore */
      }
    }
    if (data?.accessToken) {
      setAuthToken(data.accessToken);
    }
    return data;
  },
  /**
   * GET /auth/me
   * Fetches current dropshipper profile using Bearer JWT
   */
  async me() {
    const res = await apiFetch("/api/dropshipper/auth/me");
    return parseJson(res);
  },
  /** GET /auth/renew/quote — allowed when subscription is expired */
  async renewQuote() {
    const res = await apiFetch("/api/dropshipper/auth/renew/quote");
    return parseJson(res);
  },
  /** POST /auth/renew/create-payment */
  async renewCreatePayment() {
    const res = await apiFetch("/api/dropshipper/auth/renew/create-payment", {
      method: "POST",
      body: "{}",
    });
    return parseJson(res);
  },
  /** POST /auth/renew/verify-payment */
  async renewVerifyPayment(body) {
    const res = await apiFetch("/api/dropshipper/auth/renew/verify-payment", {
      method: "POST",
      body: JSON.stringify(body || {}),
    });
    return parseJson(res);
  },
  /**
   * POST /auth/logout
   * Revokes refresh cookie session, blacklists access JWT when present, clears local session
   */
  async logout() {
    let refreshToken = "";
    try {
      refreshToken = typeof window !== "undefined" ? localStorage.getItem("dropshipper_refresh_token") || "" : "";
    } catch {
      refreshToken = "";
    }
    try {
      // Prefer apiFetch so a live Bearer is sent for access blacklist; cookie clears either way.
      const res = await apiFetch("/api/dropshipper/auth/logout", {
        method: "POST",
        body: JSON.stringify(refreshToken ? { refreshToken } : {})
      });
      return await parseJson(res);
    } finally {
      clearDropshipperSession();
    }
  },
  /**
   * End any existing partner session before a newly activated account logs in.
   * Local tokens are always cleared, and the httpOnly refresh cookie is revoked
   * even if the authenticated logout call fails.
   */
  async releaseSessionForNewLogin() {
    let refreshToken = "";
    try {
      refreshToken = typeof window !== "undefined" ? localStorage.getItem("dropshipper_refresh_token") || "" : "";
    } catch {
      refreshToken = "";
    }
    try {
      await this.logout();
    } catch {
      try {
        await publicFetch("/api/dropshipper/auth/logout", {
          method: "POST",
          body: JSON.stringify(refreshToken ? { refreshToken } : {}),
          credentials: "include"
        });
      } catch {
        /* cookie clear is best-effort when the API is unreachable */
      }
    } finally {
      clearDropshipperSession();
    }
  }
};
export {
  dropshipperAuthService
};
