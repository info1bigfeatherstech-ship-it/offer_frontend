import React, { useState, useEffect, useCallback } from "react";
import { toast } from "react-toastify";
import {
  Award,
  Plus,
  Edit2,
  Trash2,
  RefreshCw,
  Loader2,
  Save,
  Gift,
  CheckCircle2,
  XCircle,
  Search,
  ChevronLeft,
  ChevronRight,
  ToggleLeft,
  ToggleRight,
} from "lucide-react";
import {
  getAdminBadgeSettings,
  updateAdminBadgeSettings,
  recalculateAdminBadges,
  getAdminBadgeTiers,
  createAdminBadgeTier,
  updateAdminBadgeTier,
  toggleAdminBadgeTier,
  deleteAdminBadgeTier,
  getAdminBadgeOffers,
  createAdminBadgeOffer,
  updateAdminBadgeOffer,
  toggleAdminBadgeOffer,
  deleteAdminBadgeOffer,
  getAdminBadgeClaims,
  updateAdminBadgeClaimStatus,
} from "../../../../../SERVICES/adminLoyaltyReferralApi";

const QUALIFICATION_MODES = [
  { value: "spend_only", label: "Total Shopping Spend (₹)" },
  { value: "orders_only", label: "Total Completed Orders" },
  { value: "spend_and_orders", label: "Both Spend AND Orders" },
  { value: "spend_or_orders", label: "Either Spend OR Orders" },
];

const OFFER_TYPES = [
  { value: "percentage_discount", label: "Percentage Discount (%)" },
  { value: "fixed_discount", label: "Fixed Discount (₹)" },
  { value: "free_gift", label: "Free Gift" },
  { value: "free_shipping", label: "Free Shipping" },
  { value: "bonus_points", label: "Bonus Loyalty Points" },
];

const EMPTY_TIER = {
  name: "",
  rank: 1,
  minSpendInr: 5000,
  minOrdersCount: 0,
  badgeColor: "#eab308",
  iconUrl: "",
  description: "",
  perksText: "",
  isActive: true,
};

const EMPTY_OFFER = {
  title: "",
  description: "",
  bannerUrl: "",
  eligibleBadgeIds: [],
  offerType: "percentage_discount",
  claimMode: "order_checkout",
  discountValue: 10,
  maxDiscountAmount: 500,
  minOrderValue: 0,
  giftProductId: "",
  giftVariantId: "",
  giftTitle: "",
  giftDescription: "",
  giftImageUrl: "",
  bonusPoints: 0,
  startsAt: "",
  endsAt: "",
  isActive: true,
  maxClaimsPerUser: 1,
  totalClaimLimit: "",
};

const toDateInput = (iso) => (iso ? String(iso).slice(0, 10) : "");

const LoyaltyBadgesDashboard = () => {
  const [storefront, setStorefront] = useState("ecomm");
  const [activeSubTab, setActiveSubTab] = useState("tiers");
<<<<<<< HEAD
  const [giftImageError, setGiftImageError] = useState(false);
=======
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d

  // Settings
  const [settings, setSettings] = useState({
    enabled: true,
    qualificationMode: "spend_only",
    evaluationWindowDays: 0,
  });
  const [loadingSettings, setLoadingSettings] = useState(true);
  const [savingSettings, setSavingSettings] = useState(false);
  const [recalculating, setRecalculating] = useState(false);

  // Tiers
  const [tiers, setTiers] = useState([]);
  const [tiersLoading, setTiersLoading] = useState(false);
  const [tierFormOpen, setTierFormOpen] = useState(false);
  const [editingTierId, setEditingTierId] = useState(null);
  const [tierForm, setTierForm] = useState(EMPTY_TIER);
  const [savingTier, setSavingTier] = useState(false);

  // Offers
  const [offers, setOffers] = useState([]);
  const [offersLoading, setOffersLoading] = useState(false);
  const [offerStatusFilter, setOfferStatusFilter] = useState("");
  const [offerBadgeFilter, setOfferBadgeFilter] = useState("");
  const [offerFormOpen, setOfferFormOpen] = useState(false);
  const [editingOfferId, setEditingOfferId] = useState(null);
  const [offerForm, setOfferForm] = useState(EMPTY_OFFER);
  const [savingOffer, setSavingOffer] = useState(false);

  // Claims
  const [claims, setClaims] = useState([]);
  const [claimsLoading, setClaimsLoading] = useState(false);
  const [claimStatus, setClaimStatus] = useState("");
  const [claimSearch, setClaimSearch] = useState("");
  const [claimPage, setClaimPage] = useState(1);
  const [claimTotal, setClaimTotal] = useState(0);
  const [updatingClaimId, setUpdatingClaimId] = useState(null);

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const res = await getAdminBadgeSettings(storefront);
      if (res?.settings) {
        setSettings({
          enabled: res.settings.enabled !== false,
          qualificationMode: res.settings.qualificationMode || "spend_only",
          evaluationWindowDays: Number(res.settings.evaluationWindowDays ?? 0),
        });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load badge settings");
    } finally {
      setLoadingSettings(false);
    }
  }, [storefront]);

  const loadTiers = useCallback(async () => {
    setTiersLoading(true);
    try {
      const res = await getAdminBadgeTiers(storefront);
      setTiers(res?.tiers || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load badge tiers");
    } finally {
      setTiersLoading(false);
    }
  }, [storefront]);

  const loadOffers = useCallback(async () => {
    setOffersLoading(true);
    try {
      const res = await getAdminBadgeOffers({
        storefront,
        badgeId: offerBadgeFilter,
        status: offerStatusFilter,
      });
      setOffers(res?.offers || []);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to load badge offers");
    } finally {
      setOffersLoading(false);
    }
  }, [storefront, offerBadgeFilter, offerStatusFilter]);

  const loadClaims = useCallback(
    async (page = 1) => {
      setClaimsLoading(true);
      try {
        const res = await getAdminBadgeClaims({
          storefront,
          status: claimStatus,
          search: claimSearch,
          page,
          limit: 20,
        });
        setClaims(res?.claims || []);
        setClaimTotal(res?.pagination?.total ?? 0);
        setClaimPage(page);
      } catch (err) {
        toast.error(err?.response?.data?.message || "Failed to load claims");
      } finally {
        setClaimsLoading(false);
      }
    },
    [storefront, claimStatus, claimSearch]
  );

  useEffect(() => {
    loadSettings();
    loadTiers();
  }, [loadSettings, loadTiers]);

  useEffect(() => {
    if (activeSubTab === "offers") loadOffers();
    if (activeSubTab === "claims") loadClaims(1);
  }, [activeSubTab, loadOffers, loadClaims]);

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    try {
      await updateAdminBadgeSettings({ storefront, ...settings });
      toast.success("Badge program settings saved!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to save settings");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRecalculate = async () => {
    setRecalculating(true);
    try {
      const res = await recalculateAdminBadges({ storefront, limit: 500 });
      toast.success(res?.message || "User badges recalculated!");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Recalculation failed");
    } finally {
      setRecalculating(false);
    }
  };

  // Tier CRUD
  const openCreateTier = () => {
    setEditingTierId(null);
    setTierForm({ ...EMPTY_TIER, rank: tiers.length + 1 });
    setTierFormOpen(true);
  };

  const openEditTier = (t) => {
    setEditingTierId(t._id);
    setTierForm({
      name: t.name || "",
      rank: Number(t.rank ?? 1),
      minSpendInr: Number(t.minSpendInr ?? 0),
      minOrdersCount: Number(t.minOrdersCount ?? 0),
      badgeColor: t.badgeColor || "#eab308",
      iconUrl: t.iconUrl || "",
      description: t.description || "",
      perksText: Array.isArray(t.perksSummary) ? t.perksSummary.join("\n") : "",
      isActive: t.isActive !== false,
    });
    setTierFormOpen(true);
  };

  const handleSaveTier = async (e) => {
    e.preventDefault();
    setSavingTier(true);
    try {
      const payload = {
        storefront,
        name: tierForm.name.trim(),
        rank: Number(tierForm.rank),
        minSpendInr: Number(tierForm.minSpendInr || 0),
        minOrdersCount: Number(tierForm.minOrdersCount || 0),
        badgeColor: tierForm.badgeColor,
        iconUrl: tierForm.iconUrl.trim(),
        description: tierForm.description.trim(),
        perksSummary: tierForm.perksText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
        isActive: tierForm.isActive,
      };
      if (editingTierId) {
        await updateAdminBadgeTier(editingTierId, payload);
        toast.success("Badge tier updated!");
      } else {
        await createAdminBadgeTier(payload);
        toast.success("Badge tier created!");
      }
      setTierFormOpen(false);
      await loadTiers();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not save badge tier");
    } finally {
      setSavingTier(false);
    }
  };

  const handleToggleTier = async (id) => {
    try {
      await toggleAdminBadgeTier(id);
      await loadTiers();
      toast.success("Tier status updated");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not toggle tier");
    }
  };

  const handleDeleteTier = async (id) => {
    if (!window.confirm("Delete this badge tier?")) return;
    try {
      await deleteAdminBadgeTier(id);
      await loadTiers();
      toast.success("Badge tier deleted");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Cannot delete tier (may be in use by an active offer)");
    }
  };

  // Offer CRUD
  const openCreateOffer = () => {
    setEditingOfferId(null);
    setOfferForm({
      ...EMPTY_OFFER,
      eligibleBadgeIds: tiers[0]?._id ? [tiers[0]._id] : [],
    });
    setOfferFormOpen(true);
  };

  const openEditOffer = (o) => {
    setEditingOfferId(o._id);
    setOfferForm({
      title: o.title || "",
      description: o.description || "",
      bannerUrl: o.bannerUrl || "",
      eligibleBadgeIds: Array.isArray(o.eligibleBadgeIds)
        ? o.eligibleBadgeIds.map((x) => (typeof x === "object" ? x._id : x))
        : [],
      offerType: o.offerType || "percentage_discount",
      claimMode: o.claimMode || "order_checkout",
      discountValue: Number(o.discountValue ?? 0),
      maxDiscountAmount: Number(o.maxDiscountAmount ?? 0),
      minOrderValue: Number(o.minOrderValue ?? 0),
      giftProductId: o.giftProductId || "",
      giftVariantId: o.giftVariantId || "",
      giftTitle: o.giftTitle || "",
      giftDescription: o.giftDescription || "",
      giftImageUrl: o.giftImageUrl || "",
      bonusPoints: Number(o.bonusPoints ?? 0),
      startsAt: toDateInput(o.startsAt),
      endsAt: toDateInput(o.endsAt),
      isActive: o.isActive !== false,
      maxClaimsPerUser: Number(o.maxClaimsPerUser ?? 1),
      totalClaimLimit: o.totalClaimLimit != null ? String(o.totalClaimLimit) : "",
    });
    setOfferFormOpen(true);
  };

  const handleSaveOffer = async (e) => {
    e.preventDefault();
    setSavingOffer(true);
    try {
      const payload = {
        storefront,
        title: offerForm.title.trim(),
        description: offerForm.description.trim(),
        bannerUrl: offerForm.bannerUrl.trim(),
        eligibleBadgeIds: offerForm.eligibleBadgeIds,
        offerType: offerForm.offerType,
        claimMode: offerForm.claimMode,
        discountValue: Number(offerForm.discountValue || 0),
        maxDiscountAmount: Number(offerForm.maxDiscountAmount || 0),
        minOrderValue: Number(offerForm.minOrderValue || 0),
        giftProductId: offerForm.giftProductId.trim() || null,
        giftVariantId: offerForm.giftVariantId.trim() || null,
        giftTitle: offerForm.giftTitle.trim(),
        giftDescription: offerForm.giftDescription.trim(),
        giftImageUrl: offerForm.giftImageUrl.trim(),
        bonusPoints: Number(offerForm.bonusPoints || 0),
        startsAt: offerForm.startsAt ? new Date(offerForm.startsAt).toISOString() : undefined,
        endsAt: offerForm.endsAt
          ? new Date(`${offerForm.endsAt}T23:59:59.999Z`).toISOString()
          : undefined,
        isActive: offerForm.isActive,
        maxClaimsPerUser: Number(offerForm.maxClaimsPerUser || 1),
        totalClaimLimit: offerForm.totalClaimLimit ? Number(offerForm.totalClaimLimit) : null,
      };
      if (editingOfferId) {
        await updateAdminBadgeOffer(editingOfferId, payload);
        toast.success("Badge offer updated!");
      } else {
        await createAdminBadgeOffer(payload);
        toast.success("Badge offer created!");
      }
      setOfferFormOpen(false);
      await loadOffers();
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not save badge offer");
    } finally {
      setSavingOffer(false);
    }
  };

  const handleToggleOffer = async (id) => {
    try {
      await toggleAdminBadgeOffer(id);
      await loadOffers();
      toast.success("Offer status updated");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Could not toggle offer");
    }
  };

  const handleDeleteOffer = async (id) => {
    if (!window.confirm("Delete this badge offer?")) return;
    try {
      await deleteAdminBadgeOffer(id);
      await loadOffers();
      toast.success("Badge offer deleted");
    } catch (err) {
      toast.error(err?.response?.data?.message || "Cannot delete offer with existing claims — toggle OFF instead");
    }
  };

  const handleClaimStatus = async (claimId, nextStatus) => {
    const adminNote =
      nextStatus === "fulfilled"
        ? window.prompt("Optional fulfillment note (e.g. Dispatched gift hamper):", "") ?? ""
        : "";
    setUpdatingClaimId(claimId);
    try {
      await updateAdminBadgeClaimStatus(claimId, { status: nextStatus, adminNote });
      toast.success(`Claim marked as ${nextStatus}`);
      await loadClaims(claimPage);
    } catch (err) {
      toast.error(err?.response?.data?.message || "Failed to update claim status");
    } finally {
      setUpdatingClaimId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-gray-900 flex items-center gap-2">
            <Award className="text-[#F7A221]" size={22} />
            Loyalty Badges &amp; Exclusive Offers
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Configure Silver / Gold / Platinum tiers, qualification rules, and member-only festival perks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={storefront}
            onChange={(e) => setStorefront(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-700"
          >
            <option value="ecomm">Storefront: E-Comm</option>
            <option value="wholesale">Storefront: Wholesale</option>
          </select>
          <button
            type="button"
            onClick={handleRecalculate}
            disabled={recalculating}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold hover:bg-gray-800 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw size={13} className={recalculating ? "animate-spin" : ""} />
            <span>Sync User Badges</span>
          </button>
        </div>
      </div>

      {/* Section A: Badge Program Settings Card */}
      <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-800">
            Badge Program Settings
          </h3>
          <button
            type="button"
            onClick={handleSaveSettings}
            disabled={savingSettings || loadingSettings}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F7A221] hover:bg-[#e59316] text-black text-xs font-black uppercase cursor-pointer disabled:opacity-50"
          >
            {savingSettings ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
            <span>Save Settings</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex items-center justify-between p-3.5 rounded-xl border border-gray-200 bg-gray-50 cursor-pointer">
            <div>
              <p className="text-xs font-bold text-gray-900">Program Enabled</p>
              <p className="text-[11px] text-gray-500">Show badges &amp; perks to customers</p>
            </div>
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => setSettings((s) => ({ ...s, enabled: e.target.checked }))}
              className="w-4 h-4 accent-[#F7A221]"
            />
          </label>

          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
              Qualification Mode
            </label>
            <select
              value={settings.qualificationMode}
              onChange={(e) => setSettings((s) => ({ ...s, qualificationMode: e.target.value }))}
              className="w-full px-3 py-2.5 rounded-xl border border-gray-200 text-xs font-semibold bg-white"
            >
              {QUALIFICATION_MODES.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-gray-500 mb-1">
              Evaluation Window (Days, 0 = Lifetime)
            </label>
            <input
              type="number"
              min={0}
              value={settings.evaluationWindowDays}
              onChange={(e) =>
                setSettings((s) => ({ ...s, evaluationWindowDays: Number(e.target.value || 0) }))
              }
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold"
            />
          </div>
        </div>
      </div>

      {/* Sub-tabs: Tiers / Offers / Claims */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 pb-2">
        {[
          { id: "tiers", label: `Badge Tiers (${tiers.length})` },
          { id: "offers", label: "Badge Offers & Campaigns" },
          { id: "claims", label: "Claims & Gift Fulfillment" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveSubTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer transition-colors ${
              activeSubTab === tab.id
                ? "bg-black text-[#F7A221]"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Section B: Tiers Manager */}
      {activeSubTab === "tiers" && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={openCreateTier}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-[#F7A221] text-xs font-black uppercase cursor-pointer"
            >
              <Plus size={14} /> Add Badge Tier
            </button>
          </div>

          {tierFormOpen && (
            <form
              onSubmit={handleSaveTier}
              className="bg-white border border-amber-200 rounded-2xl p-5 space-y-4 shadow-sm"
            >
              <h4 className="text-sm font-black text-gray-900">
                {editingTierId ? "Edit Badge Tier" : "Create Badge Tier"}
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Tier Name *</label>
                  <input
                    required
                    value={tierForm.name}
                    onChange={(e) => setTierForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Gold"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Rank *</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={tierForm.rank}
                    onChange={(e) => setTierForm((f) => ({ ...f, rank: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Badge Color</label>
                  <input
                    type="color"
                    value={tierForm.badgeColor}
                    onChange={(e) => setTierForm((f) => ({ ...f, badgeColor: e.target.value }))}
                    className="w-full h-9 rounded-xl border border-gray-200 cursor-pointer"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Min Spend (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={tierForm.minSpendInr}
                    onChange={(e) => setTierForm((f) => ({ ...f, minSpendInr: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Min Orders</label>
                  <input
                    type="number"
                    min={0}
                    value={tierForm.minOrdersCount}
                    onChange={(e) => setTierForm((f) => ({ ...f, minOrdersCount: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Icon URL (optional)</label>
                  <input
                    value={tierForm.iconUrl}
                    onChange={(e) => setTierForm((f) => ({ ...f, iconUrl: e.target.value }))}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Description</label>
                  <textarea
                    rows={2}
                    value={tierForm.description}
                    onChange={(e) => setTierForm((f) => ({ ...f, description: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Perks Summary (1 per line)
                  </label>
                  <textarea
                    rows={2}
                    value={tierForm.perksText}
                    onChange={(e) => setTierForm((f) => ({ ...f, perksText: e.target.value }))}
                    placeholder={"Festival exclusive discounts\nFree gift drops"}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setTierFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTier}
                  className="px-4 py-2 rounded-xl bg-[#F7A221] text-black text-xs font-black uppercase"
                >
                  {savingTier ? "Saving..." : "Save Tier"}
                </button>
              </div>
            </form>
          )}

          {tiersLoading ? (
            <div className="py-12 text-center text-gray-400">
              <Loader2 className="mx-auto animate-spin" size={24} />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {tiers.map((tier) => (
                <div
                  key={tier._id}
                  className="bg-white border border-gray-200 rounded-2xl p-4 space-y-3 shadow-xs"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="px-3 py-1 rounded-full text-xs font-black uppercase text-white"
                      style={{ backgroundColor: tier.badgeColor || "#64748b" }}
                    >
                      #{tier.rank} {tier.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleToggleTier(tier._id)}
                      className="text-gray-500 hover:text-black cursor-pointer"
                      title="Toggle Active"
                    >
                      {tier.isActive !== false ? (
                        <ToggleRight size={22} className="text-emerald-600" />
                      ) : (
                        <ToggleLeft size={22} className="text-gray-400" />
                      )}
                    </button>
                  </div>
                  <p className="text-xs font-bold text-gray-800">
                    Min Spend: ₹{Number(tier.minSpendInr || 0).toLocaleString("en-IN")} · Min Orders:{" "}
                    {tier.minOrdersCount || 0}
                  </p>
                  {tier.description && <p className="text-[11px] text-gray-500">{tier.description}</p>}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100">
                    <button
                      type="button"
                      onClick={() => openEditTier(tier)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 cursor-pointer"
                    >
                      <Edit2 size={12} /> Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTier(tier._id)}
                      className="inline-flex items-center gap-1 text-xs font-bold text-rose-600 cursor-pointer"
                    >
                      <Trash2 size={12} /> Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Section C: Offers Manager */}
      {activeSubTab === "offers" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={offerStatusFilter}
                onChange={(e) => setOfferStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white"
              >
                <option value="">All Statuses</option>
                <option value="active">Active</option>
                <option value="upcoming">Upcoming</option>
                <option value="expired">Expired</option>
                <option value="inactive">Inactive</option>
              </select>
              <select
                value={offerBadgeFilter}
                onChange={(e) => setOfferBadgeFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white"
              >
                <option value="">All Badges</option>
                {tiers.map((t) => (
                  <option key={t._id} value={t._id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={openCreateOffer}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black text-[#F7A221] text-xs font-black uppercase cursor-pointer"
            >
              <Plus size={14} /> Create Badge Offer
            </button>
          </div>

          {offerFormOpen && (
            <form
              onSubmit={handleSaveOffer}
              className="bg-white border border-amber-200 rounded-2xl p-5 space-y-4 shadow-sm"
            >
              <h4 className="text-sm font-black text-gray-900">
                {editingOfferId ? "Edit Badge Offer" : "Create Badge Offer"}
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Offer Title *</label>
                  <input
                    required
                    value={offerForm.title}
                    onChange={(e) => setOfferForm((f) => ({ ...f, title: e.target.value }))}
                    placeholder="Diwali Gold Special — 15% Off"
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Offer Type *</label>
                  <select
                    value={offerForm.offerType}
                    onChange={(e) => setOfferForm((f) => ({ ...f, offerType: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                  >
                    {OFFER_TYPES.map((ot) => (
                      <option key={ot.value} value={ot.value}>
                        {ot.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1">Description</label>
                <textarea
                  rows={2}
                  value={offerForm.description}
                  onChange={(e) => setOfferForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-600 mb-1.5">
                  Eligible Badges *
                </label>
                <div className="flex flex-wrap gap-2">
                  {tiers.map((t) => {
                    const checked = offerForm.eligibleBadgeIds.includes(t._id);
                    return (
                      <label
                        key={t._id}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${
                          checked ? "border-black bg-amber-50 text-black" : "border-gray-200 text-gray-600"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setOfferForm((f) => ({
                              ...f,
                              eligibleBadgeIds: e.target.checked
                                ? [...f.eligibleBadgeIds, t._id]
                                : f.eligibleBadgeIds.filter((id) => id !== t._id),
                            }));
                          }}
                        />
                        {t.name}
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Claim Mode</label>
                  <select
                    value={offerForm.claimMode}
                    onChange={(e) => setOfferForm((f) => ({ ...f, claimMode: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
                  >
                    <option value="order_checkout">Apply at Checkout (with an order)</option>
                    <option value="standalone_claim">Standalone Claim (Customer clicks Claim Now)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Min Order Value (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={offerForm.minOrderValue}
                    onChange={(e) => setOfferForm((f) => ({ ...f, minOrderValue: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
              </div>

              {/* Conditional Fields by offerType */}
              {(offerForm.offerType === "percentage_discount" ||
                offerForm.offerType === "fixed_discount") && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      {offerForm.offerType === "percentage_discount"
                        ? "Discount Value (%)"
                        : "Discount Value (₹)"}
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={offerForm.discountValue}
                      onChange={(e) => setOfferForm((f) => ({ ...f, discountValue: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                  </div>
                  {offerForm.offerType === "percentage_discount" && (
                    <div>
                      <label className="block text-[11px] font-bold text-gray-600 mb-1">
                        Max Discount Cap (₹)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={offerForm.maxDiscountAmount}
                        onChange={(e) =>
                          setOfferForm((f) => ({ ...f, maxDiscountAmount: e.target.value }))
                        }
                        className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                      />
                    </div>
                  )}
                </div>
              )}

              {offerForm.offerType === "free_gift" && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">Gift Title *</label>
                    <input
                      required
                      value={offerForm.giftTitle}
                      onChange={(e) => setOfferForm((f) => ({ ...f, giftTitle: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      Gift Description
                    </label>
                    <input
                      value={offerForm.giftDescription}
                      onChange={(e) =>
                        setOfferForm((f) => ({ ...f, giftDescription: e.target.value }))
                      }
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      Gift Image URL
                    </label>
                    <input
                      value={offerForm.giftImageUrl}
<<<<<<< HEAD
                      onChange={(e) => {
                        setGiftImageError(false);
                        setOfferForm((f) => ({ ...f, giftImageUrl: e.target.value }));
                      }}
                      placeholder="https://..."
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
                    {offerForm.giftImageUrl?.trim() && (
                      <div className="mt-2 flex items-center gap-2.5 p-2 rounded-xl border border-gray-200 bg-white">
                        {!giftImageError ? (
                          <img
                            src={offerForm.giftImageUrl.trim()}
                            alt={offerForm.giftTitle || "Gift preview"}
                            onLoad={() => setGiftImageError(false)}
                            onError={() => setGiftImageError(true)}
                            className="w-12 h-12 rounded-lg object-cover border border-gray-200 shrink-0 bg-gray-50"
                          />
                        ) : (
                          <div className="w-12 h-12 rounded-lg border border-rose-200 bg-rose-50 flex items-center justify-center text-[10px] font-bold text-rose-600 shrink-0">
                            Error
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-[11px] font-bold text-gray-700">
                            {giftImageError ? "Could not load image from this URL" : "Image Preview"}
                          </p>
                          <p className="text-[10px] text-gray-400 truncate">
                            {offerForm.giftTitle?.trim() || "Free gift thumbnail"}
                          </p>
                        </div>
                      </div>
                    )}
=======
                      onChange={(e) => setOfferForm((f) => ({ ...f, giftImageUrl: e.target.value }))}
                      className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                    />
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
                  </div>
                </div>
              )}

              {offerForm.offerType === "bonus_points" && (
                <div className="max-w-xs">
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Bonus Points</label>
                  <input
                    type="number"
                    min={1}
                    value={offerForm.bonusPoints}
                    onChange={(e) => setOfferForm((f) => ({ ...f, bonusPoints: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Starts At</label>
                  <input
                    type="date"
                    value={offerForm.startsAt}
                    onChange={(e) => setOfferForm((f) => ({ ...f, startsAt: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">Ends At</label>
                  <input
                    type="date"
                    value={offerForm.endsAt}
                    onChange={(e) => setOfferForm((f) => ({ ...f, endsAt: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Max Claims / User
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={offerForm.maxClaimsPerUser}
                    onChange={(e) =>
                      setOfferForm((f) => ({ ...f, maxClaimsPerUser: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-600 mb-1">
                    Total Claim Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    placeholder="Unlimited"
                    value={offerForm.totalClaimLimit}
                    onChange={(e) => setOfferForm((f) => ({ ...f, totalClaimLimit: e.target.value }))}
                    className="w-full px-3 py-2 rounded-xl border border-gray-200 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOfferFormOpen(false)}
                  className="px-4 py-2 rounded-xl border border-gray-200 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingOffer}
                  className="px-4 py-2 rounded-xl bg-[#F7A221] text-black text-xs font-black uppercase"
                >
                  {savingOffer ? "Saving..." : "Save Offer"}
                </button>
              </div>
            </form>
          )}

          {offersLoading ? (
            <div className="py-12 text-center text-gray-400">
              <Loader2 className="mx-auto animate-spin" size={24} />
            </div>
          ) : offers.length === 0 ? (
            <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center text-sm text-gray-500">
              No badge offers found. Create a campaign for your Silver, Gold, or Platinum members.
            </div>
          ) : (
            <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
              <table className="min-w-full text-left text-xs">
                <thead className="bg-gray-50 text-[11px] font-bold uppercase text-gray-400">
                  <tr>
                    <th className="px-4 py-3">Campaign</th>
                    <th className="px-4 py-3">Type / Mode</th>
                    <th className="px-4 py-3">Validity</th>
                    <th className="px-4 py-3">Active</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {offers.map((o) => (
                    <tr key={o._id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900">{o.title}</p>
                        <p className="text-[11px] text-gray-500">{o.description}</p>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-gray-800">{o.offerType}</span>
                        <p className="text-[11px] text-gray-400">{o.claimMode}</p>
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {toDateInput(o.startsAt) || "—"} → {toDateInput(o.endsAt) || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleToggleOffer(o._id)}
                          className="cursor-pointer"
                        >
                          {o.isActive ? (
                            <ToggleRight size={22} className="text-emerald-600" />
                          ) : (
                            <ToggleLeft size={22} className="text-gray-400" />
                          )}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right space-x-3">
                        <button
                          type="button"
                          onClick={() => openEditOffer(o)}
                          className="font-bold text-blue-600 cursor-pointer"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOffer(o._id)}
                          className="font-bold text-rose-600 cursor-pointer"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Section D: Claims & Free Gift Fulfillment Table */}
      {activeSubTab === "claims" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                value={claimSearch}
                onChange={(e) => setClaimSearch(e.target.value)}
                placeholder="Search customer, offer, order ID..."
                className="w-full pl-8 pr-3 py-2 rounded-xl border border-gray-200 text-xs bg-white"
              />
            </div>
            <select
              value={claimStatus}
              onChange={(e) => setClaimStatus(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold bg-white"
            >
              <option value="">All Statuses</option>
              <option value="claimed">Claimed</option>
              <option value="reserved">Reserved</option>
              <option value="fulfilled">Fulfilled</option>
              <option value="voided">Voided</option>
              <option value="cancelled">Cancelled</option>
            </select>
            <button
              type="button"
              onClick={() => loadClaims(1)}
              className="px-4 py-2 rounded-xl bg-black text-white text-xs font-bold cursor-pointer"
            >
              Search
            </button>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
            {claimsLoading ? (
              <div className="py-12 text-center text-gray-400">
                <Loader2 className="mx-auto animate-spin" size={24} />
              </div>
            ) : claims.length === 0 ? (
              <div className="py-10 text-center text-sm text-gray-500">No badge claims found.</div>
            ) : (
              <table className="min-w-full text-left text-xs">
                <thead className="bg-gray-50 text-[11px] font-bold uppercase text-gray-400">
                  <tr>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Offer</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {claims.map((c) => (
                    <tr key={c._id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-gray-900">{c.userId?.name || "Customer"}</p>
                        <p className="text-[11px] text-gray-500">{c.userId?.email || c.userId?.phone}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-gray-800">{c.offerTitle || c.offerId?.title}</p>
                        {c.adminNote && <p className="text-[11px] text-gray-400">{c.adminNote}</p>}
                      </td>
                      <td className="px-4 py-3">
                        <span className="px-2.5 py-1 rounded-full bg-gray-100 font-bold uppercase text-[10px] text-gray-700">
                          {c.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        {c.status === "claimed" && (
                          <>
                            <button
                              type="button"
                              disabled={updatingClaimId === c._id}
                              onClick={() => handleClaimStatus(c._id, "fulfilled")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600 text-white font-bold cursor-pointer disabled:opacity-50"
                            >
                              <CheckCircle2 size={12} /> Fulfill
                            </button>
                            <button
                              type="button"
                              disabled={updatingClaimId === c._id}
                              onClick={() => handleClaimStatus(c._id, "cancelled")}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 font-bold cursor-pointer disabled:opacity-50"
                            >
                              <XCircle size={12} /> Cancel
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 text-xs text-gray-500">
              <span>{claimTotal} total claims</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={claimPage <= 1 || claimsLoading}
                  onClick={() => loadClaims(claimPage - 1)}
                  className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40"
                >
                  <ChevronLeft size={14} />
                </button>
                <span>Page {claimPage}</span>
                <button
                  type="button"
                  disabled={claimPage * 20 >= claimTotal || claimsLoading}
                  onClick={() => loadClaims(claimPage + 1)}
                  className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LoyaltyBadgesDashboard;
