import axiosInstance from "./axiosInstance";

/**
 * Admin Loyalty Points & Referral Program API Client
 * Uses axiosInstance (automatically routes /admin/* with adminAccessToken).
 */

// ── Loyalty Points Admin Endpoints ────────────────────────────────────────────

/** GET /api/admin/loyalty-points/settings?storefront=ecomm */
export const getAdminLoyaltySettings = async (storefront = "ecomm") => {
  const res = await axiosInstance.get("/admin/loyalty-points/settings", {
    params: { storefront },
  });
  return res.data;
};

/** PUT /api/admin/loyalty-points/settings */
export const updateAdminLoyaltySettings = async (payload) => {
  const res = await axiosInstance.put("/admin/loyalty-points/settings", payload);
  return res.data;
};

/** POST /api/admin/loyalty-points/adjust */
export const adjustAdminCustomerLoyalty = async (payload) => {
  const res = await axiosInstance.post("/admin/loyalty-points/adjust", payload);
  return res.data;
};

/** GET /api/admin/loyalty-points/users/:userId?page=1&limit=20 */
export const getAdminCustomerLoyalty = async (userId, { page = 1, limit = 20 } = {}) => {
  const res = await axiosInstance.get(`/admin/loyalty-points/users/${userId}`, {
    params: { page, limit },
  });
  return res.data;
};

/** POST /api/admin/loyalty-points/repair-balances */
export const repairAdminLoyaltyBalances = async ({ dryRun = false } = {}) => {
  const res = await axiosInstance.post("/admin/loyalty-points/repair-balances", {
    dryRun,
  });
  return res.data;
};

// ── Referral Program Admin Endpoints ──────────────────────────────────────────

/** GET /api/admin/referral/settings?storefront=ecomm */
export const getAdminReferralSettings = async (storefront = "ecomm") => {
  const res = await axiosInstance.get("/admin/referral/settings", {
    params: { storefront },
  });
  return res.data;
};

/** PUT /api/admin/referral/settings */
export const updateAdminReferralSettings = async (payload) => {
  const res = await axiosInstance.put("/admin/referral/settings", payload);
  return res.data;
};

/** GET /api/admin/referral/codes?storefront=ecomm&page=1&limit=20&search= */
export const getAdminReferralCodes = async ({
  storefront = "ecomm",
  page = 1,
  limit = 20,
  search = "",
} = {}) => {
  const res = await axiosInstance.get("/admin/referral/codes", {
    params: { storefront, page, limit, search },
  });
  return res.data;
};

/** GET /api/admin/referral/codes/:code?storefront=ecomm */
export const getAdminReferralCodeDetails = async (code, storefront = "ecomm") => {
  const res = await axiosInstance.get(`/admin/referral/codes/${encodeURIComponent(code)}`, {
    params: { storefront },
  });
  return res.data;
};

/** GET /api/admin/referral/redemptions?storefront=ecomm&page=1&limit=20&status=all&search= */
export const getAdminReferralRedemptions = async ({
  storefront = "ecomm",
  page = 1,
  limit = 20,
  status = "",
  search = "",
} = {}) => {
  const normalizedStatus = status === "all" ? "" : status;
  const res = await axiosInstance.get("/admin/referral/redemptions", {
    params: { storefront, page, limit, status: normalizedStatus, search },
  });
  return res.data;
};

// ── Loyalty Badges & Exclusive Offers Admin Endpoints ─────────────────────────

/** GET /api/admin/loyalty-badges/settings?storefront=ecomm */
export const getAdminBadgeSettings = async (storefront = "ecomm") => {
  const res = await axiosInstance.get("/admin/loyalty-badges/settings", {
    params: { storefront },
  });
  return res.data;
};

/** PUT /api/admin/loyalty-badges/settings */
export const updateAdminBadgeSettings = async (payload) => {
  const res = await axiosInstance.put("/admin/loyalty-badges/settings", payload);
  return res.data;
};

/** POST /api/admin/loyalty-badges/recalculate-users */
export const recalculateAdminBadges = async ({ storefront = "ecomm", limit = 500 } = {}) => {
  const res = await axiosInstance.post("/admin/loyalty-badges/recalculate-users", {
    storefront,
    limit,
  });
  return res.data;
};

/** GET /api/admin/loyalty-badges/tiers?storefront=ecomm */
export const getAdminBadgeTiers = async (storefront = "ecomm") => {
  const res = await axiosInstance.get("/admin/loyalty-badges/tiers", {
    params: { storefront },
  });
  return res.data;
};

/** POST /api/admin/loyalty-badges/tiers */
export const createAdminBadgeTier = async (payload) => {
  const res = await axiosInstance.post("/admin/loyalty-badges/tiers", payload);
  return res.data;
};

/** PUT /api/admin/loyalty-badges/tiers/:id */
export const updateAdminBadgeTier = async (id, payload) => {
  const res = await axiosInstance.put(`/admin/loyalty-badges/tiers/${id}`, payload);
  return res.data;
};

/** PATCH /api/admin/loyalty-badges/tiers/:id/toggle */
export const toggleAdminBadgeTier = async (id) => {
  const res = await axiosInstance.patch(`/admin/loyalty-badges/tiers/${id}/toggle`);
  return res.data;
};

/** DELETE /api/admin/loyalty-badges/tiers/:id */
export const deleteAdminBadgeTier = async (id) => {
  const res = await axiosInstance.delete(`/admin/loyalty-badges/tiers/${id}`);
  return res.data;
};

/** GET /api/admin/loyalty-badges/offers */
export const getAdminBadgeOffers = async ({
  storefront = "ecomm",
  badgeId = "",
  status = "",
} = {}) => {
  const res = await axiosInstance.get("/admin/loyalty-badges/offers", {
    params: { storefront, badgeId, status },
  });
  return res.data;
};

/** POST /api/admin/loyalty-badges/offers */
export const createAdminBadgeOffer = async (payload) => {
  const res = await axiosInstance.post("/admin/loyalty-badges/offers", payload);
  return res.data;
};

/** PUT /api/admin/loyalty-badges/offers/:id */
export const updateAdminBadgeOffer = async (id, payload) => {
  const res = await axiosInstance.put(`/admin/loyalty-badges/offers/${id}`, payload);
  return res.data;
};

/** PATCH /api/admin/loyalty-badges/offers/:id/toggle */
export const toggleAdminBadgeOffer = async (id) => {
  const res = await axiosInstance.patch(`/admin/loyalty-badges/offers/${id}/toggle`);
  return res.data;
};

/** DELETE /api/admin/loyalty-badges/offers/:id */
export const deleteAdminBadgeOffer = async (id) => {
  const res = await axiosInstance.delete(`/admin/loyalty-badges/offers/${id}`);
  return res.data;
};

/** GET /api/admin/loyalty-badges/claims */
export const getAdminBadgeClaims = async ({
  storefront = "ecomm",
  offerId = "",
  badgeId = "",
  status = "",
  search = "",
  page = 1,
  limit = 20,
} = {}) => {
  const res = await axiosInstance.get("/admin/loyalty-badges/claims", {
    params: { storefront, offerId, badgeId, status, search, page, limit },
  });
  return res.data;
};

/** PATCH /api/admin/loyalty-badges/claims/:id/status */
export const updateAdminBadgeClaimStatus = async (id, { status, adminNote = "" }) => {
  const res = await axiosInstance.patch(`/admin/loyalty-badges/claims/${id}/status`, {
    status,
    adminNote,
  });
  return res.data;
};
