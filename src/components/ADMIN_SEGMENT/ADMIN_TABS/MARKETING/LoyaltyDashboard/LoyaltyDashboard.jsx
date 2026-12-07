import React, { useEffect, useState, useCallback } from "react";
import {
  ArrowLeft,
  Coins,
  Save,
  Loader2,
  Sliders,
  UserCheck,
  Wrench,
  Search,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  getAdminLoyaltySettings,
  updateAdminLoyaltySettings,
  adjustAdminCustomerLoyalty,
  getAdminCustomerLoyalty,
  repairAdminLoyaltyBalances,
} from "../../../../../SERVICES/adminLoyaltyReferralApi";

const DEFAULT_SETTINGS = {
  enabled: false,
  earnPointsPerRupee: 1,
  minOrderSubtotalToEarn: 0,
  redeemRupeePerPoint: 1,
  minOrderSubtotalToRedeem: 0,
  minRedeemPoints: 1,
  maxRedeemPercentOfPayable: 50,
  maxRedeemPointsPerOrder: "",
  expiryDays: 365,
  earnOnShipping: false,
  earnOnTax: false,
  stackWithCoupon: true,
  termsHtml: "",
};

const LoyaltyDashboard = ({ onBack }) => {
  const [storefront, setStorefront] = useState("ecomm");
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Manual Balance Adjustment
  const [adjustForm, setAdjustForm] = useState({
    userId: "",
    points: "",
    note: "",
  });
  const [adjusting, setAdjusting] = useState(false);

  // Customer Inspector & Ledger
  const [inspectUserId, setInspectUserId] = useState("");
  const [inspectData, setInspectData] = useState(null);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [ledgerPage, setLedgerPage] = useState(1);

  // Repair / Audit Utility
  const [repairing, setRepairing] = useState(false);
  const [repairResult, setRepairResult] = useState(null);

  const fetchSettings = useCallback(async (sf) => {
    setLoadingSettings(true);
    try {
      const res = await getAdminLoyaltySettings(sf);
      const s = res?.settings || {};
      setSettings({
        ...DEFAULT_SETTINGS,
        ...s,
        maxRedeemPointsPerOrder:
          s.maxRedeemPointsPerOrder === null || s.maxRedeemPointsPerOrder === undefined
            ? ""
            : s.maxRedeemPointsPerOrder,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load loyalty settings");
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings(storefront);
  }, [storefront, fetchSettings]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload = {
        storefront,
        enabled: Boolean(settings.enabled),
        earnPointsPerRupee: Number(settings.earnPointsPerRupee) || 0,
        minOrderSubtotalToEarn: Number(settings.minOrderSubtotalToEarn) || 0,
        redeemRupeePerPoint: Number(settings.redeemRupeePerPoint) || 0,
        minOrderSubtotalToRedeem: Number(settings.minOrderSubtotalToRedeem) || 0,
        minRedeemPoints: Math.max(1, Number(settings.minRedeemPoints) || 1),
        maxRedeemPercentOfPayable: Math.min(
          100,
          Math.max(0, Number(settings.maxRedeemPercentOfPayable) || 0)
        ),
        maxRedeemPointsPerOrder:
          settings.maxRedeemPointsPerOrder === "" || settings.maxRedeemPointsPerOrder === null
            ? null
            : Number(settings.maxRedeemPointsPerOrder),
        expiryDays: Math.max(0, Number(settings.expiryDays) || 0),
        earnOnShipping: Boolean(settings.earnOnShipping),
        earnOnTax: Boolean(settings.earnOnTax),
        stackWithCoupon: Boolean(settings.stackWithCoupon),
        termsHtml: String(settings.termsHtml || "").slice(0, 5000),
      };
      const res = await updateAdminLoyaltySettings(payload);
      if (res?.settings) {
        setSettings((prev) => ({
          ...prev,
          ...res.settings,
          maxRedeemPointsPerOrder:
            res.settings.maxRedeemPointsPerOrder ?? "",
        }));
      }
      toast.success("Loyalty points settings saved");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save loyalty settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleInspectCustomer = async (targetUserId, page = 1) => {
    const uid = String(targetUserId || inspectUserId).trim();
    if (!uid) {
      toast.error("Enter a customer User ID");
      return;
    }
    setInspectLoading(true);
    try {
      const res = await getAdminCustomerLoyalty(uid, { page, limit: 20 });
      setInspectData(res);
      setLedgerPage(page);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Customer not found");
      setInspectData(null);
    } finally {
      setInspectLoading(false);
    }
  };

  const handleAdjustBalance = async (e) => {
    e.preventDefault();
    const uid = adjustForm.userId.trim();
    const pts = Number(adjustForm.points);
    if (!uid || !Number.isFinite(pts) || pts === 0) {
      toast.error("Enter valid User ID and non-zero points");
      return;
    }
    setAdjusting(true);
    try {
      const res = await adjustAdminCustomerLoyalty({
        userId: uid,
        points: pts,
        note: adjustForm.note.trim() || "Admin manual adjustment",
        storefront,
      });
      toast.success(`Balance updated to ${res?.balance ?? "—"} pts`);
      setAdjustForm({ userId: uid, points: "", note: "" });
      if (inspectUserId.trim() === uid) {
        handleInspectCustomer(uid, 1);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to adjust balance");
    } finally {
      setAdjusting(false);
    }
  };

  const handleRepairBalances = async (dryRun) => {
    setRepairing(true);
    try {
      const res = await repairAdminLoyaltyBalances({ dryRun });
      setRepairResult({ ...res, dryRun });
      toast.success(
        `${dryRun ? "Dry run" : "Repair"} complete: scanned ${res?.scannedUsers ?? 0} users, ${
          res?.repaired ?? 0
        } repaired`
      );
    } catch (err) {
      toast.error(err?.response?.data?.message || "Balance repair failed");
    } finally {
      setRepairing(false);
    }
  };

  const toggleField = (key) => setSettings((p) => ({ ...p, [key]: !p[key] }));
  const setNumField = (key, val) => setSettings((p) => ({ ...p, [key]: val }));

  const ledger = inspectData?.ledger || { items: [], total: 0, page: 1, limit: 20 };
  const totalLedgerPages = Math.max(1, Math.ceil((ledger.total || 0) / (ledger.limit || 20)));

  return (
    <div className="bg-gray-50 min-h-screen p-4 sm:p-6 font-sans">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-gray-200 rounded-xl p-5 shadow-sm">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="p-2 rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-700 cursor-pointer"
                title="Back to Marketing"
              >
                <ArrowLeft size={18} />
              </button>
            )}
            <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Coins size={20} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-800">Loyalty Points Dashboard</h1>
              <p className="text-xs font-medium text-gray-500">
                Configure earn/redeem rules, caps, manual adjustments &amp; ledger audits
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-xs font-semibold text-gray-500 uppercase">Storefront:</label>
            <select
              value={storefront}
              onChange={(e) => setStorefront(e.target.value)}
              className="px-3 py-1.5 rounded-lg border border-gray-200 text-xs font-semibold text-gray-800 bg-white"
            >
              <option value="ecomm">ecomm</option>
              <option value="b2b">b2b</option>
            </select>
            <button
              type="button"
              onClick={() => fetchSettings(storefront)}
              className="p-2 rounded-lg border border-gray-200 hover:bg-gray-100 text-gray-600 cursor-pointer"
              title="Reload settings"
            >
              <RefreshCw size={15} className={loadingSettings ? "animate-spin" : ""} />
            </button>
          </div>
        </div>

        {/* Master Settings Form */}
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div className="flex items-center gap-2">
              <Sliders size={18} className="text-blue-600" />
              <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-800">
                Master Settings &amp; Rules
              </h2>
            </div>

            <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
              <span className="text-xs font-semibold text-gray-700">
                Program {settings.enabled ? "Enabled" : "Disabled"}
              </span>
              <input
                type="checkbox"
                checked={Boolean(settings.enabled)}
                onChange={() => toggleField("enabled")}
                className="w-4 h-4 accent-blue-600 cursor-pointer"
              />
            </label>
          </div>

          {loadingSettings ? (
            <div className="py-10 flex items-center justify-center text-slate-400 gap-2">
              <Loader2 className="animate-spin" size={20} />
              <span className="text-xs font-bold uppercase">Loading settings...</span>
            </div>
          ) : (
            <>
              {/* 1. Essential Core Fields */}
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
                  1. Essential Core Settings
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Earn Points Per ₹1 <span className="text-gray-400 font-normal">(e.g. 0.25)</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={settings.earnPointsPerRupee}
                      onChange={(e) => setNumField("earnPointsPerRupee", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Redeem Rupee Per Point (₹) <span className="text-gray-400 font-normal">(e.g. 0.5)</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={settings.redeemRupeePerPoint}
                      onChange={(e) => setNumField("redeemRupeePerPoint", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Expiry Days <span className="text-gray-400 font-normal">(e.g. 365, 0 = never)</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={settings.expiryDays}
                      onChange={(e) => setNumField("expiryDays", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                    />
                  </div>
                </div>
              </div>

              {/* 2. Margin & Fraud Protection */}
              <div className="border-t border-gray-100 pt-5">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-3">
                  2. Margin &amp; Fraud Protection
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Max Redeem % of Payable <span className="text-gray-400 font-normal">(0–100%, e.g. 50%)</span>
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={settings.maxRedeemPercentOfPayable}
                      onChange={(e) => setNumField("maxRedeemPercentOfPayable", e.target.value)}
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                    />
                  </div>
                  <div className="pt-4 sm:pt-5">
                    <label className="inline-flex items-center gap-2.5 text-xs font-semibold text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.stackWithCoupon)}
                        onChange={() => toggleField("stackWithCoupon")}
                        className="w-4 h-4 accent-blue-600 cursor-pointer"
                      />
                      <span>Stack with Coupon Codes (allow combining points + coupon)</span>
                    </label>
                  </div>
                </div>
              </div>

              {/* 3. Optional / Advanced Rules */}
              <details className="border-t border-gray-100 pt-4 group">
                <summary className="text-xs font-semibold uppercase tracking-wider text-blue-600 cursor-pointer select-none list-none flex items-center gap-1.5">
                  <span>3. Optional &amp; Advanced Rules</span>
                  <span className="text-gray-400 font-normal lowercase">(shipping/tax earn, min thresholds, hard cap, terms)</span>
                </summary>
                <div className="mt-4 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Min Order Subtotal To Earn (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={settings.minOrderSubtotalToEarn}
                        onChange={(e) => setNumField("minOrderSubtotalToEarn", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Min Order To Redeem (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={settings.minOrderSubtotalToRedeem}
                        onChange={(e) => setNumField("minOrderSubtotalToRedeem", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Min Redeem Points
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={settings.minRedeemPoints}
                        onChange={(e) => setNumField("minRedeemPoints", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">
                        Max Redeem Points / Order
                      </label>
                      <input
                        type="number"
                        min="0"
                        placeholder="No hard cap"
                        value={settings.maxRedeemPointsPerOrder}
                        onChange={(e) => setNumField("maxRedeemPointsPerOrder", e.target.value)}
                        className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6">
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.earnOnShipping)}
                        onChange={() => toggleField("earnOnShipping")}
                        className="w-4 h-4 accent-blue-600"
                      />
                      Earn on Shipping
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs font-semibold text-gray-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(settings.earnOnTax)}
                        onChange={() => toggleField("earnOnTax")}
                        className="w-4 h-4 accent-blue-600"
                      />
                      Earn on GST / Tax
                    </label>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1">
                      Terms &amp; Policy HTML (max 5000 chars)
                    </label>
                    <textarea
                      rows={3}
                      maxLength={5000}
                      value={settings.termsHtml}
                      onChange={(e) => setNumField("termsHtml", e.target.value)}
                      placeholder="Optional customer-facing loyalty program terms..."
                      className="w-full px-3 py-2 rounded-lg border border-gray-200 text-xs font-mono"
                    />
                  </div>
                </div>
              </details>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {savingSettings ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
                  <span>{savingSettings ? "Saving..." : "Save Loyalty Settings"}</span>
                </button>
              </div>
            </>
          )}
        </form>

        {/* Bottom Grid: Manual Adjustment + Balance Repair */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Manual Balance Adjustment Tool */}
          <form
            onSubmit={handleAdjustBalance}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4"
          >
            <div className="flex items-center gap-2">
              <UserCheck size={18} className="text-emerald-600" />
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
                Manual Balance Adjustment
              </h2>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Customer User ID</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 673f1a2b90123..."
                  value={adjustForm.userId}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, userId: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Points (+ to credit, − to debit)
                </label>
                <input
                  type="number"
                  required
                  placeholder="e.g. 100 or -50"
                  value={adjustForm.points}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, points: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Reason / Note</label>
                <input
                  type="text"
                  placeholder="Customer support compensation..."
                  value={adjustForm.note}
                  onChange={(e) => setAdjustForm((p) => ({ ...p, note: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={adjusting}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {adjusting && <Loader2 size={14} className="animate-spin" />}
                <span>Apply Adjustment</span>
              </button>
            </div>
          </form>

          {/* Balance Repair / Audit Utility */}
          <div className="bg-white border border-gray-200 rounded-xl p-6 shadow-sm flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <Wrench size={18} className="text-blue-600" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-800">
                  Balance Repair &amp; Ledger Audit
                </h2>
              </div>
              <p className="text-xs font-medium text-gray-500 leading-relaxed">
                Recomputes <code className="bg-gray-100 px-1 rounded">User.loyalty.pointsBalance</code>{" "}
                from the immutable ledger history across all customers. Run a dry scan first to inspect discrepancies.
              </p>
              {repairResult && (
                <div className="p-3 rounded-lg bg-blue-50 border border-blue-100 text-xs text-blue-900 font-medium">
                  {repairResult.dryRun ? "Dry Run" : "Repair"} Result: Scanned{" "}
                  <strong>{repairResult.scannedUsers}</strong> users • Repaired{" "}
                  <strong>{repairResult.repaired}</strong> balances.
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                disabled={repairing}
                onClick={() => handleRepairBalances(true)}
                className="px-4 py-2 rounded-lg border border-gray-300 hover:bg-gray-100 text-gray-800 text-xs font-semibold uppercase cursor-pointer disabled:opacity-50"
              >
                Dry Run Scan
              </button>
              <button
                type="button"
                disabled={repairing}
                onClick={() => handleRepairBalances(false)}
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold uppercase inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {repairing && <Loader2 size={14} className="animate-spin" />}
                <span>Repair Balances</span>
              </button>
            </div>
          </div>
        </div>

        {/* Inspect Single Customer Points & Ledger */}
        <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
            Inspect Customer Wallet &amp; Ledger
          </h2>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              placeholder="Enter customer User ID..."
              value={inspectUserId}
              onChange={(e) => setInspectUserId(e.target.value)}
              className="flex-1 min-w-[220px] px-3 py-2 rounded-xl border border-slate-200 text-sm"
            />
            <button
              type="button"
              onClick={() => handleInspectCustomer(inspectUserId, 1)}
              disabled={inspectLoading}
              className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-black uppercase inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {inspectLoading ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
              <span>Inspect</span>
            </button>
          </div>

          {inspectData && (
            <div className="space-y-4 pt-2">
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-4 rounded-xl border border-slate-100 text-xs">
                <div>
                  <span className="text-slate-400 font-bold uppercase block">Customer</span>
                  <span className="font-bold text-slate-900">{inspectData.user?.name || "—"}</span>
                  <span className="block text-slate-500">{inspectData.user?.email}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase block">Balance</span>
                  <span className="text-lg font-black text-amber-600">
                    {inspectData.points?.balance ?? 0} pts
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase block">Lifetime Earned</span>
                  <span className="text-lg font-black text-emerald-600">
                    +{inspectData.points?.lifetimeEarned ?? 0}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 font-bold uppercase block">Lifetime Redeemed</span>
                  <span className="text-lg font-black text-slate-800">
                    {inspectData.points?.lifetimeRedeemed ?? 0}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-xl">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Type</th>
                      <th className="px-4 py-2.5">Points</th>
                      <th className="px-4 py-2.5">Balance After</th>
                      <th className="px-4 py-2.5">Order</th>
                      <th className="px-4 py-2.5">Note</th>
                      <th className="px-4 py-2.5">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {ledger.items.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                          No ledger entries found.
                        </td>
                      </tr>
                    ) : (
                      ledger.items.map((row) => (
                        <tr key={row.id || row._id}>
                          <td className="px-4 py-2.5 font-bold">{row.type}</td>
                          <td
                            className={`px-4 py-2.5 font-black ${
                              Number(row.points) >= 0 ? "text-emerald-600" : "text-red-500"
                            }`}
                          >
                            {Number(row.points) > 0 ? `+${row.points}` : row.points}
                          </td>
                          <td className="px-4 py-2.5 font-semibold">{row.balanceAfter ?? "—"}</td>
                          <td className="px-4 py-2.5 font-mono">{row.orderId || "—"}</td>
                          <td className="px-4 py-2.5 text-slate-600">{row.note || "—"}</td>
                          <td className="px-4 py-2.5 text-slate-400">
                            {row.createdAt ? new Date(row.createdAt).toLocaleString("en-IN") : "—"}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {ledger.total > ledger.limit && (
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Page {ledgerPage} of {totalLedgerPages}
                  </span>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={ledgerPage <= 1 || inspectLoading}
                      onClick={() => handleInspectCustomer(inspectUserId, ledgerPage - 1)}
                      className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <ChevronLeft size={13} /> Prev
                    </button>
                    <button
                      type="button"
                      disabled={ledgerPage >= totalLedgerPages || inspectLoading}
                      onClick={() => handleInspectCustomer(inspectUserId, ledgerPage + 1)}
                      className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      Next <ChevronRight size={13} />
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default LoyaltyDashboard;
