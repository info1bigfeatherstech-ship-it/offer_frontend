import axiosInstance from "./axiosInstance";

/**
 * Store Credit Points API client (separate from Loyalty Points).
 * 1 Credit Point = ₹1. Granted by admin on return settlement; redeemable at checkout.
 */

/** GET /api/credit-points/me */
export const getMyCreditPoints = async () => {
  const res = await axiosInstance.get("/credit-points/me");
  return res.data;
};

/** GET /api/credit-points/me/ledger?page=1&limit=20 */
export const getMyCreditLedger = async ({ page = 1, limit = 20 } = {}) => {
  const res = await axiosInstance.get("/credit-points/me/ledger", {
    params: { page, limit },
  });
  return res.data;
};
