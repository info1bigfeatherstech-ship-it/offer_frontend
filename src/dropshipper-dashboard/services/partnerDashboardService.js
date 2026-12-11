import { apiFetch } from "../lib/api";

async function parseJson(res) {
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    err.data = data;
    throw err;
  }
  return data;
}

export const partnerDashboardService = {
  async getProfile() {
    const res = await apiFetch("/api/dropshipper/me/profile");
    return parseJson(res);
  },
  async getAnalytics(params = {}) {
    const qs = new URLSearchParams();
    if (params.from) qs.set("from", params.from);
    if (params.to) qs.set("to", params.to);
    const q = qs.toString();
    const res = await apiFetch(`/api/dropshipper/me/analytics${q ? `?${q}` : ""}`);
    return parseJson(res);
  },
  async listCustomers(params = {}) {
    const qs = new URLSearchParams();
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    if (params.q) qs.set("q", params.q);
    const q = qs.toString();
    const res = await apiFetch(`/api/dropshipper/customers${q ? `?${q}` : ""}`);
    return parseJson(res);
  },
  async searchCustomers(q, limit = 8) {
    const qs = new URLSearchParams();
    qs.set("q", q || "");
    qs.set("limit", String(limit));
    const res = await apiFetch(`/api/dropshipper/customers/search?${qs.toString()}`);
    return parseJson(res);
  },
};
