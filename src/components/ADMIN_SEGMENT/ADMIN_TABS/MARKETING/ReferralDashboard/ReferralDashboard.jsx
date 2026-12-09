import React, { useEffect, useState, useCallback } from "react";
import {
  ArrowLeft,
  Gift,
  Save,
  Loader2,
  Search,
  Eye,
  X,
  ChevronLeft,
  ChevronRight,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  getAdminReferralSettings,
  updateAdminReferralSettings,
  getAdminReferralCodes,
  getAdminReferralCodeDetails,
  getAdminReferralRedemptions,
} from "../../../../../SERVICES/adminLoyaltyReferralApi";

const DEFAULT_REFERRAL_SETTINGS = {
  enabled: true,
  discountType: "percentage",
  discountValue: 8,
  maxDiscountAmount: "",
  minOrderValue: 0,
  rewardPoints: 80,
  redeemRupeePerPoint: 1,
};

const STATUS_BADGE = {
  reserved: "bg-amber-100 text-amber-800",
  completed: "bg-emerald-100 text-emerald-800",
  voided: "bg-slate-100 text-slate-600",
  clawed_back: "bg-red-100 text-red-700",
};

const ReferralDashboard = ({ onBack }) => {
  const [storefront, setStorefront] = useState("ecomm");
  const [subView, setSubView] = useState("settings"); // settings | codes | redemptions

  // Settings
  const [settings, setSettings] = useState(DEFAULT_REFERRAL_SETTINGS);
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);

  // Codes browser
  const [codesData, setCodesData] = useState({ items: [], total: 0, page: 1, limit: 20 });
  const [codesSearch, setCodesSearch] = useState("");
  const [codesPage, setCodesPage] = useState(1);
  const [codesLoading, setCodesLoading] = useState(false);

  // Code deep-dive modal
  const [codeDetail, setCodeDetail] = useState(null);
  const [codeDetailLoading, setCodeDetailLoading] = useState(false);

  // Redemptions & Fraud Audit
  const [redemptionsData, setRedemptionsData] = useState({ items: [], total: 0, page: 1, limit: 20 });
  const [redemptionStatus, setRedemptionStatus] = useState("all");
  const [redemptionSearch, setRedemptionSearch] = useState("");
  const [redemptionPage, setRedemptionPage] = useState(1);
  const [redemptionsLoading, setRedemptionsLoading] = useState(false);

  const loadSettings = useCallback(async (sf) => {
    setLoadingSettings(true);
    try {
      const res = await getAdminReferralSettings(sf);
      const s = res?.settings || {};
      setSettings({
        ...DEFAULT_REFERRAL_SETTINGS,
        ...s,
        maxDiscountAmount:
          s.maxDiscountAmount === null || s.maxDiscountAmount === undefined
            ? ""
            : s.maxDiscountAmount,
      });
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load referral settings");
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  const loadCodes = useCallback(
    async (page = 1, search = codesSearch) => {
      setCodesLoading(true);
      try {
        const res = await getAdminReferralCodes({ storefront, page, limit: 20, search });
        setCodesData({
          items: res?.codes || res?.items || [],
          total: res?.pagination?.total ?? res?.total ?? 0,
          page: res?.pagination?.page ?? res?.page ?? page,
          limit: res?.pagination?.limit ?? res?.limit ?? 20,
        });
        setCodesPage(page);
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to load referral codes");
      } finally {
        setCodesLoading(false);
      }
    },
    [storefront, codesSearch]
  );

  const loadRedemptions = useCallback(
    async (page = 1, status = redemptionStatus, search = redemptionSearch) => {
      setRedemptionsLoading(true);
      try {
        const res = await getAdminReferralRedemptions({
          storefront,
          page,
          limit: 20,
          status,
          search,
        });
        setRedemptionsData({
          items: res?.redemptions || res?.items || [],
          total: res?.pagination?.total ?? res?.total ?? 0,
          page: res?.pagination?.page ?? res?.page ?? page,
          limit: res?.pagination?.limit ?? res?.limit ?? 20,
        });
        setRedemptionPage(page);
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to load referral redemptions");
      } finally {
        setRedemptionsLoading(false);
      }
    },
    [storefront, redemptionStatus, redemptionSearch]
  );

  useEffect(() => {
    loadSettings(storefront);
  }, [storefront, loadSettings]);

  useEffect(() => {
    if (subView === "codes") loadCodes(1, codesSearch);
    if (subView === "redemptions") loadRedemptions(1, redemptionStatus, redemptionSearch);
  }, [subView, storefront]);

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const payload = {
        storefront,
        enabled: Boolean(settings.enabled),
        discountType: settings.discountType === "fixed" ? "fixed" : "percentage",
        discountValue: Math.max(0, Number(settings.discountValue) || 0),
        maxDiscountAmount:
          settings.maxDiscountAmount === "" || settings.maxDiscountAmount === null
            ? null
            : Math.max(0, Number(settings.maxDiscountAmount)),
        minOrderValue: Math.max(0, Number(settings.minOrderValue) || 0),
        rewardPoints: Math.max(0, Number(settings.rewardPoints) || 0),
        redeemRupeePerPoint: Math.max(0, Number(settings.redeemRupeePerPoint) || 0),
      };
      const res = await updateAdminReferralSettings(payload);
      if (res?.settings) {
        setSettings((prev) => ({
          ...prev,
          ...res.settings,
          maxDiscountAmount: res.settings.maxDiscountAmount ?? "",
        }));
      }
      toast.success("Referral settings saved");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save referral settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleOpenCodeDetail = async (code) => {
    setCodeDetailLoading(true);
    setCodeDetail({ code, loading: true });
    try {
      const res = await getAdminReferralCodeDetails(code, storefront);
      setCodeDetail(res);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load code details");
      setCodeDetail(null);
    } finally {
      setCodeDetailLoading(false);
    }
  };

  const codesTotalPages = Math.max(1, Math.ceil((codesData.total || 0) / (codesData.limit || 20)));
  const redemptionsTotalPages = Math.max(
    1,
    Math.ceil((redemptionsData.total || 0) / (redemptionsData.limit || 20))
  );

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
              <Gift size={20} />
            </div>
            <div>
              <h1 className="text-lg font-semibold text-gray-800">Referral Engine Dashboard</h1>
              <p className="text-xs font-medium text-gray-500">
                Manage referral discounts, browse customer codes &amp; audit redemption lifecycle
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
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: "settings", label: "Referral Settings" },
            { id: "codes", label: "Customer Referral Codes" },
            { id: "redemptions", label: "Redemptions & Fraud Audit" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubView(tab.id)}
              className={`px-4 py-2 rounded-lg text-xs font-semibold uppercase tracking-wider transition-colors cursor-pointer ${
                subView === tab.id
                  ? "bg-blue-600 text-white shadow-sm"
                  : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-100"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* View 1: Settings Form */}
        {subView === "settings" && (
          <form
            onSubmit={handleSaveSettings}
            className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
                Master Referral Settings
              </h2>
              <label className="inline-flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <span>Program {settings.enabled ? "Enabled" : "Disabled"}</span>
                <input
                  type="checkbox"
                  checked={Boolean(settings.enabled)}
                  onChange={() => setSettings((p) => ({ ...p, enabled: !p.enabled }))}
                  className="w-4 h-4 accent-purple-600"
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
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Discount Type
                    </label>
                    <select
                      value={settings.discountType}
                      onChange={(e) => setSettings((p) => ({ ...p, discountType: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                    >
                      <option value="percentage">Percentage (%)</option>
                      <option value="fixed">Fixed (₹)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Discount Value ({settings.discountType === "fixed" ? "₹" : "%"})
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={settings.discountValue}
                      onChange={(e) => setSettings((p) => ({ ...p, discountValue: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Max Discount Cap (₹, blank = no cap)
                    </label>
                    <input
                      type="number"
                      min="0"
                      placeholder="e.g. 200"
                      value={settings.maxDiscountAmount}
                      onChange={(e) =>
                        setSettings((p) => ({ ...p, maxDiscountAmount: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Min Order Value (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={settings.minOrderValue}
                      onChange={(e) => setSettings((p) => ({ ...p, minOrderValue: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Referrer Reward Points
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={settings.rewardPoints}
                      onChange={(e) => setSettings((p) => ({ ...p, rewardPoints: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      Redeem Rupee Per Point (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      value={settings.redeemRupeePerPoint}
                      onChange={(e) =>
                        setSettings((p) => ({ ...p, redeemRupeePerPoint: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={savingSettings}
                    className="px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold uppercase tracking-wider inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
                  >
                    {savingSettings ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Save size={15} />
                    )}
                    <span>{savingSettings ? "Saving..." : "Save Referral Settings"}</span>
                  </button>
                </div>
              </>
            )}
          </form>
        )}

        {/* View 2: Customer Referral Codes Browser */}
        {subView === "codes" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
                Customer Referral Codes ({codesData.total})
              </h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Search name, email, code..."
                  value={codesSearch}
                  onChange={(e) => setCodesSearch(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && loadCodes(1, codesSearch)}
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs min-w-[210px]"
                />
                <button
                  type="button"
                  onClick={() => loadCodes(1, codesSearch)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Search size={13} /> Search
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Code</th>
                    <th className="px-4 py-2.5">Owner</th>
                    <th className="px-4 py-2.5">Completed</th>
                    <th className="px-4 py-2.5">Pending</th>
                    <th className="px-4 py-2.5">Points Awarded</th>
                    <th className="px-4 py-2.5">Created</th>
                    <th className="px-4 py-2.5 text-right">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {codesLoading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        <Loader2 className="animate-spin inline mr-2" size={16} /> Loading codes...
                      </td>
                    </tr>
                  ) : codesData.items.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                        No referral codes found.
                      </td>
                    </tr>
                  ) : (
                    codesData.items.map((item) => {
                      const ownerName = item.owner?.name || item.ownerName || "—";
                      const ownerEmail = item.owner?.email || item.ownerEmail || "";
                      const ownerPhone = item.owner?.phone || item.ownerPhone || "";
                      const completed = item.completedUses ?? item.stats?.completedUses ?? 0;
                      const pending = item.pendingUses ?? item.stats?.pendingUses ?? 0;
<<<<<<< HEAD
                      const awarded =
                        item.pointsAwarded ??
                        item.stats?.pointsAwarded ??
                        item.stats?.totalRewardPoints ??
                        0;
                      const dateStr = item.generatedAt || item.createdAt;

                      return (
                        <tr key={item._id || item.id || item.code} className="hover:bg-gray-50/70">
=======
                      const awarded = item.pointsAwarded ?? item.stats?.pointsAwarded ?? 0;
                      const dateStr = item.generatedAt || item.createdAt;

                      return (
                        <tr key={item.id || item.code} className="hover:bg-gray-50/70">
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
                          <td className="px-4 py-2.5 font-mono font-semibold text-blue-600">
                            {item.code}
                          </td>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-gray-900">{ownerName}</div>
                            {ownerEmail && (
                              <div className="text-[11px] text-gray-500">{ownerEmail}</div>
                            )}
                            {ownerPhone && (
                              <div className="text-[11px] text-gray-400">{ownerPhone}</div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-emerald-700">
                            {completed}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-amber-600">
                            {pending}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-gray-800">
                            {awarded} pts
                          </td>
                          <td className="px-4 py-2.5 text-gray-500">
                            {dateStr
                              ? new Date(dateStr).toLocaleDateString("en-IN")
                              : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleOpenCodeDetail(item.code)}
                              className="px-2.5 py-1 rounded-lg border border-gray-200 hover:bg-blue-600 hover:text-white hover:border-blue-600 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Eye size={13} /> Inspect
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {codesData.total > codesData.limit && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Page {codesPage} of {codesTotalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={codesPage <= 1 || codesLoading}
                    onClick={() => loadCodes(codesPage - 1, codesSearch)}
                    className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={codesPage >= codesTotalPages || codesLoading}
                    onClick={() => loadCodes(codesPage + 1, codesSearch)}
                    className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* View 3: Redemptions & Fraud Audit Log */}
        {subView === "redemptions" && (
          <div className="bg-white border border-slate-200 rounded-2xl p-6 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ShieldAlert size={18} className="text-amber-600" />
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-800">
                  Referral Redemptions &amp; Fraud Audit ({redemptionsData.total})
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="text"
                  placeholder="Search order ID, code..."
                  value={redemptionSearch}
                  onChange={(e) => setRedemptionSearch(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && loadRedemptions(1, redemptionStatus, redemptionSearch)
                  }
                  className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                />
                <button
                  type="button"
                  onClick={() => loadRedemptions(1, redemptionStatus, redemptionSearch)}
                  className="px-3 py-1.5 rounded-xl bg-slate-900 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw size={12} /> Filter
                </button>
              </div>
            </div>

            {/* Status filter pills */}
            <div className="flex flex-wrap gap-2">
              {["all", "reserved", "completed", "voided", "clawed_back"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    setRedemptionStatus(st);
                    loadRedemptions(1, st, redemptionSearch);
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold uppercase cursor-pointer ${
                    redemptionStatus === st
                      ? "bg-slate-900 text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {st.replace("_", " ")}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Code</th>
<<<<<<< HEAD
                    <th className="px-4 py-2.5">Owner (Referrer)</th>
                    <th className="px-4 py-2.5">Referee (Used By)</th>
=======
                    <th className="px-4 py-2.5">Referee</th>
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
                    <th className="px-4 py-2.5">Order ID</th>
                    <th className="px-4 py-2.5">Order Total</th>
                    <th className="px-4 py-2.5">Discount</th>
                    <th className="px-4 py-2.5">Reward Pts</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {redemptionsLoading ? (
                    <tr>
<<<<<<< HEAD
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
=======
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
                        <Loader2 className="animate-spin inline mr-2" size={16} /> Loading redemptions...
                      </td>
                    </tr>
                  ) : redemptionsData.items.length === 0 ? (
                    <tr>
<<<<<<< HEAD
                      <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
=======
                      <td colSpan={8} className="px-4 py-8 text-center text-slate-400">
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
                        No redemption records found.
                      </td>
                    </tr>
                  ) : (
<<<<<<< HEAD
                    redemptionsData.items.map((row) => {
                      const codeLabel = row.code || row.referralCode || "—";
                      const ownerName =
                        row.owner?.name || row.ownerName || "—";
                      const ownerEmail = row.owner?.email || "";
                      const refereeName =
                        row.refereeName ||
                        row.refereeUserId?.name ||
                        row.refereeUserId?.email ||
                        "—";
                      const refereeEmail =
                        row.refereeUserId?.email && row.refereeUserId?.name
                          ? row.refereeUserId.email
                          : "";
                      const discount = Number(
                        row.discountGiven ?? row.discountInr ?? 0
                      );
                      const orderTotal =
                        row.orderTotal != null && row.orderTotal !== ""
                          ? Number(row.orderTotal)
                          : null;

                      return (
                        <tr key={row.id || row._id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-2.5 font-mono font-black text-purple-700">
                            {codeLabel}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-800">
                            <div>{ownerName}</div>
                            {ownerEmail && (
                              <div className="text-[11px] font-normal text-slate-400">
                                {ownerEmail}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-semibold text-slate-800">
                            <div>{refereeName}</div>
                            {refereeEmail && (
                              <div className="text-[11px] font-normal text-slate-400">
                                {refereeEmail}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono">{row.orderId || "—"}</td>
                          <td className="px-4 py-2.5 font-bold">
                            {orderTotal != null ? `₹${orderTotal}` : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-emerald-700 font-bold">
                            −₹{discount}
                          </td>
                          <td className="px-4 py-2.5 font-bold">{row.rewardPoints ?? 0} pts</td>
                          <td className="px-4 py-2.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                                STATUS_BADGE[row.status] || "bg-slate-100 text-slate-700"
                              }`}
                            >
                              {String(row.status || "").replace("_", " ")}
                            </span>
                          </td>
                          <td className="px-4 py-2.5 text-slate-400">
                            {row.createdAt
                              ? new Date(row.createdAt).toLocaleDateString("en-IN")
                              : "—"}
                          </td>
                        </tr>
                      );
                    })
=======
                    redemptionsData.items.map((row) => (
                      <tr key={row.id || row._id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-2.5 font-mono font-black text-purple-700">
                          {row.referralCode}
                        </td>
                        <td className="px-4 py-2.5 font-semibold text-slate-800">
                          {typeof row.refereeUserId === "object" && row.refereeUserId !== null ? (
                            <div>
                              <div>
                                {row.refereeName ||
                                  row.refereeUserId.name ||
                                  row.refereeUserId.email ||
                                  row.refereeUserId._id ||
                                  "—"}
                              </div>
                              {row.refereeUserId.email && row.refereeUserId.name && (
                                <div className="text-[11px] font-normal text-slate-400">
                                  {row.refereeUserId.email}
                                </div>
                              )}
                            </div>
                          ) : (
                            row.refereeName || row.refereeUserId || "—"
                          )}
                        </td>
                        <td className="px-4 py-2.5 font-mono">{row.orderId || "—"}</td>
                        <td className="px-4 py-2.5 font-bold">₹{row.orderTotal ?? 0}</td>
                        <td className="px-4 py-2.5 text-emerald-700 font-bold">
                          −₹{row.discountGiven ?? 0}
                        </td>
                        <td className="px-4 py-2.5 font-bold">{row.rewardPoints ?? 0} pts</td>
                        <td className="px-4 py-2.5">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                              STATUS_BADGE[row.status] || "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {String(row.status || "").replace("_", " ")}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-slate-400">
                          {row.createdAt
                            ? new Date(row.createdAt).toLocaleDateString("en-IN")
                            : "—"}
                        </td>
                      </tr>
                    ))
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
                  )}
                </tbody>
              </table>
            </div>

            {redemptionsData.total > redemptionsData.limit && (
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500">
                  Page {redemptionPage} of {redemptionsTotalPages}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={redemptionPage <= 1 || redemptionsLoading}
                    onClick={() => loadRedemptions(redemptionPage - 1)}
                    className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ChevronLeft size={13} /> Prev
                  </button>
                  <button
                    type="button"
                    disabled={redemptionPage >= redemptionsTotalPages || redemptionsLoading}
                    onClick={() => loadRedemptions(redemptionPage + 1)}
                    className="px-3 py-1 rounded-lg border border-slate-200 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
                  >
                    Next <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Code Deep-Dive Modal */}
        {codeDetail && (
          <div
            className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
            onClick={() => setCodeDetail(null)}
          >
            <div
              className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="text-base font-black text-slate-900">
<<<<<<< HEAD
                  Code Analytics:{" "}
                  <span className="font-mono text-purple-700">
                    {codeDetail.referralCode?.code ||
                      codeDetail.code?.code ||
                      codeDetail.code ||
                      "—"}
                  </span>
=======
                  Code Analytics: <span className="font-mono text-purple-700">{codeDetail.code?.code || codeDetail.code}</span>
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
                </h3>
                <button
                  type="button"
                  onClick={() => setCodeDetail(null)}
                  className="p-1.5 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <X size={16} />
                </button>
              </div>

              {codeDetailLoading ? (
                <div className="py-10 text-center text-slate-400">
                  <Loader2 className="animate-spin inline mr-2" size={18} /> Loading analytics...
                </div>
              ) : (
<<<<<<< HEAD
                (() => {
                  const detailCode =
                    codeDetail.referralCode?.code ||
                    codeDetail.code?.code ||
                    codeDetail.code ||
                    "—";
                  const detailOwner =
                    codeDetail.owner || codeDetail.referralCode?.owner || null;
                  const detailRows = Array.isArray(codeDetail.users)
                    ? codeDetail.users
                    : Array.isArray(codeDetail.redemptions)
                      ? codeDetail.redemptions
                      : [];
                  const totalDiscount =
                    codeDetail.totalDiscountRedeemed ??
                    detailRows.reduce(
                      (sum, u) => sum + Number(u.discountInr ?? u.discountGiven ?? 0),
                      0
                    );

                  return (
                    <div className="space-y-4 text-xs">
                      <div className="bg-slate-50 p-3 rounded-xl">
                        <span className="text-slate-400 font-bold uppercase block">Code</span>
                        <span className="font-mono font-black text-purple-700">{detailCode}</span>
                      </div>
                      {detailOwner && (
                        <div className="bg-slate-50 p-3 rounded-xl">
                          <span className="text-slate-400 font-bold uppercase block">Owner</span>
                          <span className="font-bold text-slate-900">
                            {detailOwner.name || "—"}
                          </span>{" "}
                          {detailOwner.email && (
                            <span className="text-slate-500">({detailOwner.email})</span>
                          )}
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-3">
                        <div className="bg-emerald-50 p-3 rounded-xl">
                          <span className="text-emerald-700 font-bold uppercase block">
                            Total Discount Redeemed
                          </span>
                          <span className="text-lg font-black text-emerald-900">
                            ₹{totalDiscount}
                          </span>
                        </div>
                        <div className="bg-purple-50 p-3 rounded-xl">
                          <span className="text-purple-700 font-bold uppercase block">
                            Total Uses
                          </span>
                          <span className="text-lg font-black text-purple-900">
                            {detailRows.length}
                          </span>
                        </div>
                      </div>
                      {detailRows.length > 0 && (
                        <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                          {detailRows.map((u, idx) => (
                            <div
                              key={u._id || idx}
                              className="px-3 py-2 flex items-center justify-between"
                            >
                              <div>
                                <p className="font-bold text-slate-800">
                                  {u.refereeName ||
                                    u.name ||
                                    (typeof u.refereeUserId === "object"
                                      ? u.refereeUserId?.name || u.refereeUserId?.email
                                      : u.refereeUserId) ||
                                    "Customer"}
                                </p>
                                <p className="text-[11px] text-slate-400">{u.orderId || ""}</p>
                              </div>
                              <span className="font-bold text-slate-700 capitalize">
                                {u.status
                                  ? String(u.status).replace("_", " ")
                                  : u.discountGiven != null || u.discountInr != null
                                    ? `−₹${u.discountGiven ?? u.discountInr}`
                                    : ""}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()
=======
                <div className="space-y-4 text-xs">
                  {codeDetail.owner && (
                    <div className="bg-slate-50 p-3 rounded-xl">
                      <span className="text-slate-400 font-bold uppercase block">Owner</span>
                      <span className="font-bold text-slate-900">{codeDetail.owner.name}</span>{" "}
                      <span className="text-slate-500">({codeDetail.owner.email})</span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-emerald-50 p-3 rounded-xl">
                      <span className="text-emerald-700 font-bold uppercase block">
                        Total Discount Redeemed
                      </span>
                      <span className="text-lg font-black text-emerald-900">
                        ₹{codeDetail.totalDiscountRedeemed ?? 0}
                      </span>
                    </div>
                    <div className="bg-purple-50 p-3 rounded-xl">
                      <span className="text-purple-700 font-bold uppercase block">
                        Total Uses
                      </span>
                      <span className="text-lg font-black text-purple-900">
                        {Array.isArray(codeDetail.users)
                          ? codeDetail.users.length
                          : Array.isArray(codeDetail.redemptions)
                            ? codeDetail.redemptions.length
                            : 0}
                      </span>
                    </div>
                  </div>
                  {Array.isArray(codeDetail.users || codeDetail.redemptions) && (
                    <div className="border border-slate-200 rounded-xl divide-y divide-slate-100">
                      {(codeDetail.users || codeDetail.redemptions).map((u, idx) => (
                        <div key={idx} className="px-3 py-2 flex items-center justify-between">
                          <div>
                            <p className="font-bold text-slate-800">
                              {u.name ||
                                u.refereeName ||
                                (typeof u.refereeUserId === "object"
                                  ? u.refereeUserId?.name || u.refereeUserId?.email
                                  : u.refereeUserId) ||
                                u.email ||
                                "Customer"}
                            </p>
                            <p className="text-[11px] text-slate-400">{u.orderId || ""}</p>
                          </div>
                          <span className="font-bold text-slate-700">
                            {u.status || (u.discountGiven != null ? `−₹${u.discountGiven}` : "")}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ReferralDashboard;
