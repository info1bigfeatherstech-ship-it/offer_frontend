import axiosInstance from "./axiosInstance";

/**
 * Loyalty Points & Referral Engine API client
 * Shares a single unified User Points Wallet on the backend.
 */

export const isReferralCodeFormat = (code) =>
  /^RF-\d+$/i.test(String(code || "").trim());

// ── A. Loyalty Points Endpoints ───────────────────────────────────────────────

/** GET /api/loyalty-points/settings */
export const getLoyaltySettings = async () => {
  const res = await axiosInstance.get("/loyalty-points/settings");
  return res.data;
};

/** GET /api/loyalty-points/me */
export const getMyLoyaltyPoints = async () => {
  const res = await axiosInstance.get("/loyalty-points/me");
  return res.data;
};

/** GET /api/loyalty-points/me/ledger?page=1&limit=20 */
export const getMyLoyaltyLedger = async ({ page = 1, limit = 20 } = {}) => {
  const res = await axiosInstance.get("/loyalty-points/me/ledger", {
    params: { page, limit },
  });
  return res.data;
};

// ── B. Referral Code Endpoints ────────────────────────────────────────────────

/** GET /api/referral/settings */
export const getReferralSettings = async () => {
  const res = await axiosInstance.get("/referral/settings");
  return res.data;
};

/** GET /api/referral/me */
export const getMyReferralDashboard = async () => {
  const res = await axiosInstance.get("/referral/me");
  return res.data;
};

/** POST /api/referral/generate */
export const generateMyReferralCode = async () => {
  const res = await axiosInstance.post("/referral/generate", {});
  return res.data;
};

/** POST /api/referral/validate */
export const validateReferralCode = async ({
  code,
  useServercart = true,
  subtotal,
}) => {
  const body = { code, useServercart };
  if (!useServercart && subtotal != null) {
    body.subtotal = subtotal;
  }
  const res = await axiosInstance.post("/referral/validate", body);
  return res.data;
};

// ── C. Loyalty Badges & Exclusive Offers Endpoints ────────────────────────────

/** GET /api/loyalty-badges/tiers */
export const getLoyaltyBadgeTiers = async () => {
  const res = await axiosInstance.get("/loyalty-badges/tiers");
  return res.data;
};

/** GET /api/loyalty-badges/me */
export const getMyLoyaltyBadge = async () => {
  const res = await axiosInstance.get("/loyalty-badges/me");
  return res.data;
};

/** POST /api/loyalty-badges/offers/:offerId/claim */
export const claimBadgeOffer = async (offerId) => {
  const res = await axiosInstance.post(`/loyalty-badges/offers/${offerId}/claim`, {});
  return res.data;
};

/** POST /api/loyalty-badges/offers/:offerId/validate */
export const validateBadgeOffer = async (offerId, { useServercart = true, subtotal } = {}) => {
  const body = { useServercart };
  if (!useServercart && subtotal != null) {
    body.subtotal = subtotal;
  }
  const res = await axiosInstance.post(`/loyalty-badges/offers/${offerId}/validate`, body);
  return res.data;
};
