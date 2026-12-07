import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  Crown,
  Gem,
  Gift,
  Truck,
  Sparkles,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  ArrowRight,
  PauseCircle,
  Tag,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  getMyLoyaltyBadge,
  getLoyaltyBadgeTiers,
  claimBadgeOffer,
} from "../../../SERVICES/loyaltyReferralApi";

const formatInr = (val) =>
  `₹${Number(val || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })}`;

const formatDate = (iso) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
};

const CLAIM_STATUS_META = {
  claimed: { label: "Claimed", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  reserved: { label: "Reserved", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  fulfilled: { label: "Fulfilled", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  voided: { label: "Voided", cls: "bg-gray-100 text-gray-600 border-gray-200" },
  cancelled: { label: "Cancelled", cls: "bg-rose-50 text-rose-700 border-rose-200" },
};

const OFFER_BADGE_TEXT = (offer) => {
  switch (offer?.offerType) {
    case "percentage_discount":
      return `${offer.discountValue || 0}% OFF`;
    case "fixed_discount":
      return `${formatInr(offer.discountValue)} OFF`;
    case "free_gift":
      return "FREE GIFT";
    case "free_shipping":
      return "FREE SHIPPING";
    case "bonus_points":
      return `+${offer.bonusPoints || 0} BONUS PTS`;
    default:
      return "EXCLUSIVE PERK";
  }
};

const TierIcon = ({ slug, className = "w-5 h-5" }) => {
  const s = String(slug || "").toLowerCase();
  if (s.includes("platinum")) return <Gem className={className} />;
  if (s.includes("gold")) return <Crown className={className} />;
  return <Award className={className} />;
};

const UserLoyaltyBadges = () => {
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [tiersFallback, setTiersFallback] = useState([]);
  const [loading, setLoading] = useState(true);
  const [claimingId, setClaimingId] = useState(null);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [meRes, tiersRes] = await Promise.all([
        getMyLoyaltyBadge(),
        getLoyaltyBadgeTiers().catch(() => null),
      ]);
      setData(meRes || null);
      setTiersFallback(tiersRes?.tiers || []);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load loyalty badges");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleClaim = async (offerId) => {
    if (!offerId || claimingId) return;
    setClaimingId(offerId);
    try {
      const res = await claimBadgeOffer(offerId);
      toast.success(res?.message || "Badge offer claimed successfully!");
      await loadData();
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Could not claim offer");
    } finally {
      setClaimingId(null);
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-3">
        <Loader2 className="animate-spin text-[#F7A221]" size={28} />
        <p className="text-xs font-bold uppercase tracking-widest">Loading loyalty badges...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm font-bold text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            loadData();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold uppercase cursor-pointer"
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  const settings = data?.settings || {};
  if (settings.enabled === false) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-3xl p-10 text-center space-y-3">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 flex items-center justify-center text-[#F7A221]">
          <PauseCircle size={28} />
        </div>
        <h3 className="text-lg font-black text-gray-900">Loyalty Badges Paused</h3>
        <p className="text-sm text-gray-500 max-w-md mx-auto">
          The Loyalty Badge tiers program is currently paused.
        </p>
      </div>
    );
  }

  const currentBadge = data?.currentBadge || null;
  const nextBadge = data?.nextBadge || null;
  const progress = data?.progress || {};
  const metrics = data?.metrics || { spendInr: 0, ordersCount: 0 };
  const allTiers = data?.allTiers?.length ? data.allTiers : tiersFallback;
  const activeOffers = data?.activeOffers || [];
  const myClaims = data?.myClaims || [];
  const qMode = settings.qualificationMode || "spend_only";

  const renderProgressHint = () => {
    if (!nextBadge) return "You have unlocked our highest loyalty tier!";
    const spendRem = formatInr(progress.spendRemainingInr ?? 0);
    const ordRem = Number(progress.ordersRemaining ?? 0);
    const nextName = progress.nextBadgeName || nextBadge.name;
    if (qMode === "orders_only") {
      return `Complete ${ordRem} more order(s) to unlock ${nextName}`;
    }
    if (qMode === "spend_and_orders") {
      return `Shop ${spendRem} more & complete ${ordRem} more order(s) to unlock ${nextName}`;
    }
    if (qMode === "spend_or_orders") {
      return `Shop ${spendRem} more or complete ${ordRem} more order(s) to unlock ${nextName}`;
    }
    return `Shop ${spendRem} more to unlock ${nextName}`;
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
          Loyalty Badges &amp; Exclusive Offers
        </h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Unlock Silver, Gold, and Platinum tiers as you shop and claim exclusive member perks.
        </p>
      </div>

      {/* Top Hero Card */}
      <div className="bg-black text-white rounded-3xl p-6 sm:p-8 shadow-lg space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
              Current Membership Tier
            </span>
            <div className="flex items-center gap-3">
              {currentBadge ? (
                <span
                  className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-black uppercase tracking-wider text-white shadow-sm"
                  style={{ backgroundColor: currentBadge.badgeColor || "#eab308" }}
                >
                  {currentBadge.iconUrl ? (
                    <img
                      src={currentBadge.iconUrl}
                      alt={currentBadge.name}
                      className="w-4 h-4 object-contain rounded-full"
                    />
                  ) : (
                    <TierIcon slug={currentBadge.slug || currentBadge.name} className="w-4 h-4" />
                  )}
                  {currentBadge.name}
                </span>
              ) : (
                <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-black uppercase tracking-wider bg-white/10 text-gray-200 border border-white/15">
                  <Award className="w-4 h-4 text-[#F7A221]" />
                  No Badge Yet
                </span>
              )}
            </div>
          </div>

          <div className="text-left sm:text-right">
            <p className="text-[11px] font-bold uppercase tracking-wider text-gray-400">
              Qualifying Activity
            </p>
            <p className="text-lg sm:text-xl font-black text-[#F7A221] mt-0.5">
              {formatInr(metrics.spendInr)} spent · {Number(metrics.ordersCount || 0)} orders
            </p>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="flex items-center justify-between text-xs">
            <span className="text-gray-300 font-semibold">{renderProgressHint()}</span>
            {nextBadge && (
              <span className="font-black text-[#F7A221]">
                {Math.min(100, Math.round(Number(progress.progressPercent ?? 0)))}%
              </span>
            )}
          </div>
          <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#F7A221] to-amber-300 transition-all duration-500"
              style={{
                width: `${nextBadge ? Math.min(100, Math.max(4, Number(progress.progressPercent ?? 0))) : 100}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* Unlocked Offers */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-900 flex items-center gap-2">
            <Sparkles size={16} className="text-[#F7A221]" />
            Unlocked Member Offers ({activeOffers.length})
          </h3>
        </div>

        {activeOffers.length === 0 ? (
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 text-center text-sm text-gray-500">
            {currentBadge
              ? "No active exclusive offers right now. Check back soon!"
              : "Shop more to unlock your first badge and exclusive member offers."}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeOffers.map((offer) => {
              const isClaiming = claimingId === offer._id;
              const exhaustedText = offer.globalExhausted
                ? "Offer Exhausted"
                : "Already Claimed";

              return (
                <div
                  key={offer._id}
                  className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black uppercase tracking-wider">
                        <Tag size={11} />
                        {OFFER_BADGE_TEXT(offer)}
                      </span>
                      <span className="text-[11px] font-semibold text-gray-400">
                        Valid till {formatDate(offer.endsAt)}
                      </span>
                    </div>

                    <h4 className="text-base font-black text-gray-900">{offer.title}</h4>
                    {offer.description && (
                      <p className="text-xs text-gray-600 leading-relaxed">{offer.description}</p>
                    )}

                    <div className="flex flex-wrap gap-2 text-[11px] text-gray-500 font-semibold">
                      {offer.minOrderValue > 0 && (
                        <span>Min order: {formatInr(offer.minOrderValue)}</span>
                      )}
                      {offer.maxDiscountAmount > 0 && offer.offerType === "percentage_discount" && (
                        <span>· Max discount: {formatInr(offer.maxDiscountAmount)}</span>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 border-t border-gray-100">
                    {!offer.canClaim ? (
                      <button
                        type="button"
                        disabled
                        className="w-full py-2.5 px-4 rounded-xl bg-gray-100 text-gray-400 text-xs font-black uppercase tracking-wider cursor-not-allowed"
                      >
                        {exhaustedText}
                      </button>
                    ) : offer.claimMode === "standalone_claim" ? (
                      <button
                        type="button"
                        disabled={isClaiming}
                        onClick={() => handleClaim(offer._id)}
                        className="w-full py-2.5 px-4 rounded-xl bg-[#F7A221] hover:bg-[#e59316] text-black text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        {isClaiming ? (
                          <Loader2 size={14} className="animate-spin" />
                        ) : (
                          <Gift size={14} />
                        )}
                        <span>{isClaiming ? "Claiming..." : "Claim Now"}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => navigate(`/checkout?badgeOfferId=${offer._id}`)}
                        className="w-full py-2.5 px-4 rounded-xl bg-black hover:bg-gray-800 text-[#F7A221] text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                      >
                        <span>Use at Checkout</span>
                        <ArrowRight size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* All Tiers Showcase */}
      {allTiers.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-900">
            All Loyalty Tiers
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {allTiers.map((tier) => {
              const isCurrent =
                currentBadge &&
                (currentBadge._id === tier._id ||
                  String(currentBadge.slug).toLowerCase() === String(tier.slug).toLowerCase());
              return (
                <div
                  key={tier._id || tier.slug}
                  className={`rounded-2xl border p-4 space-y-2.5 ${
                    isCurrent
                      ? "border-[#F7A221] bg-amber-50/40 ring-1 ring-[#F7A221]/30"
                      : "border-gray-200 bg-white"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase text-white"
                      style={{ backgroundColor: tier.badgeColor || "#64748b" }}
                    >
                      <TierIcon slug={tier.slug || tier.name} className="w-3.5 h-3.5" />
                      {tier.name}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-black uppercase text-amber-700">
                        Current
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-gray-800">
                    {qMode === "orders_only"
                      ? `${tier.minOrdersCount || 0}+ Orders`
                      : qMode === "spend_and_orders"
                      ? `${formatInr(tier.minSpendInr)}+ & ${tier.minOrdersCount || 0}+ Orders`
                      : `${formatInr(tier.minSpendInr)}+ Spend`}
                  </p>
                  {tier.description && (
                    <p className="text-[11px] text-gray-500">{tier.description}</p>
                  )}
                  {Array.isArray(tier.perksSummary) && tier.perksSummary.length > 0 && (
                    <ul className="space-y-1 pt-1">
                      {tier.perksSummary.map((perk, idx) => (
                        <li key={idx} className="text-[11px] text-gray-600 flex items-start gap-1.5">
                          <CheckCircle2 size={12} className="text-emerald-600 mt-0.5 shrink-0" />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* My Claimed Perks History */}
      {myClaims.length > 0 && (
        <div className="space-y-3">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-900">
            My Claimed Perks
          </h3>
          <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100">
            {myClaims.map((claim) => {
              const meta = CLAIM_STATUS_META[claim.status] || {
                label: claim.status || "Claimed",
                cls: "bg-gray-100 text-gray-700 border-gray-200",
              };
              return (
                <div
                  key={claim._id}
                  className="p-4 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-sm font-bold text-gray-900">
                      {claim.offerTitle || claim.offerId?.title || "Badge Offer"}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Claimed on {formatDate(claim.createdAt)}
                      {claim.adminNote ? ` · ${claim.adminNote}` : ""}
                    </p>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${meta.cls}`}
                  >
                    {meta.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default UserLoyaltyBadges;
