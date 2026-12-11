import React, { useEffect, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Award,
  Crown,
  Gem,
  Gift,
  Sparkles,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ArrowRight,
  PauseCircle,
  Tag,
  ShoppingBag,
  Lock,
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

const tierRequirementText = (tier, qMode) => {
  if (qMode === "orders_only") return `${tier.minOrdersCount || 0}+ orders`;
  if (qMode === "spend_and_orders") {
    return `${formatInr(tier.minSpendInr)}+ spend & ${tier.minOrdersCount || 0}+ orders`;
  }
  if (qMode === "spend_or_orders") {
    return `${formatInr(tier.minSpendInr)}+ spend or ${tier.minOrdersCount || 0}+ orders`;
  }
  return `${formatInr(tier.minSpendInr)}+ spend`;
};

/** Parse #rgb / #rrggbb → {r,g,b} or null. */
const parseHexColor = (raw) => {
  const hex = String(raw || "").trim();
  const short = /^#([0-9a-f]{3})$/i.exec(hex);
  if (short) {
    const [r, g, b] = short[1].split("").map((c) => parseInt(c + c, 16));
    return { r, g, b };
  }
  const full = /^#([0-9a-f]{6})$/i.exec(hex);
  if (full) {
    return {
      r: parseInt(full[1].slice(0, 2), 16),
      g: parseInt(full[1].slice(2, 4), 16),
      b: parseInt(full[1].slice(4, 6), 16),
    };
  }
  return null;
};

/** Softer solid for light tier cards (still readable, not neon). */
const getSoftTierPillStyle = (badgeColor) => {
  const rgb = parseHexColor(badgeColor) || { r: 100, g: 116, b: 139 };
  const mix = (c) => Math.round(c * 0.72 + 40 * 0.28);
  return {
    backgroundColor: `rgb(${mix(rgb.r)}, ${mix(rgb.g)}, ${mix(rgb.b)})`,
  };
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
  const progressPct = Math.min(100, Math.round(Number(progress.progressPercent ?? 0)));
  const nextName = progress.nextBadgeName || nextBadge?.name || "next tier";

  const renderProgressHint = () => {
    if (!nextBadge) return "You've unlocked the top tier — enjoy your perks!";
    const spendRem = formatInr(progress.spendRemainingInr ?? 0);
    const ordRem = Number(progress.ordersRemaining ?? 0);
    if (qMode === "orders_only") {
      return `${ordRem} more order${ordRem === 1 ? "" : "s"} to unlock ${nextName}`;
    }
    if (qMode === "spend_and_orders") {
      return `${spendRem} more spend & ${ordRem} more order${ordRem === 1 ? "" : "s"} for ${nextName}`;
    }
    if (qMode === "spend_or_orders") {
      return `${spendRem} more spend or ${ordRem} more order${ordRem === 1 ? "" : "s"} for ${nextName}`;
    }
    return `${spendRem} more shopping to unlock ${nextName}`;
  };

  const isTierCurrent = (tier) =>
    currentBadge &&
    (String(currentBadge._id) === String(tier._id) ||
      String(currentBadge.slug || "").toLowerCase() === String(tier.slug || "").toLowerCase());

  const isTierUnlocked = (tier) => {
    if (isTierCurrent(tier)) return true;
    if (!currentBadge || !Array.isArray(allTiers)) return false;
    const currentIdx = allTiers.findIndex(
      (t) =>
        String(t._id) === String(currentBadge._id) ||
        String(t.slug || "").toLowerCase() === String(currentBadge.slug || "").toLowerCase()
    );
    const tierIdx = allTiers.findIndex((t) => String(t._id) === String(tier._id));
    return currentIdx >= 0 && tierIdx >= 0 && tierIdx <= currentIdx;
  };

  return (
    // <div className="space-y-6">
    //   {/* Header */}
    //   <div className="flex items-start justify-between gap-3">
    //     <div>
    //       <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
    //         Loyalty Badges
    //       </h2>
    //       <p className="text-xs sm:text-sm text-gray-500 mt-1 max-w-xl leading-relaxed">
    //         Shop to unlock member tiers and exclusive offers. Your progress updates with every
    //         qualifying order.
    //       </p>
    //     </div>
    //     <button
    //       type="button"
    //       onClick={() => {
    //         setLoading(true);
    //         loadData();
    //       }}
    //       className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:text-black hover:border-gray-300 transition-colors cursor-pointer shrink-0"
    //       title="Refresh"
    //     >
    //       <RefreshCw size={16} />
    //     </button>
    //   </div>

    //   {/* Current tier + progress — black card, white text, yellow accents */}
    //   <div
    //     className="relative overflow-hidden rounded-2xl p-5 sm:p-6 space-y-5"
    //     style={{
    //       background: "#0f0f0f",
    //       border: "1px solid rgba(247,162,33,0.22)",
    //       boxShadow: "0 14px 32px -18px rgba(0,0,0,0.55)",
    //     }}
    //   >
    //     <div
    //       className="pointer-events-none absolute -right-6 -top-10 h-28 w-28 rounded-full"
    //       style={{
    //         background:
    //           "radial-gradient(circle, rgba(247,162,33,0.16) 0%, transparent 72%)",
    //       }}
    //       aria-hidden
    //     />

    //     <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
    //       <div className="min-w-0 space-y-1.5">
    //         <p className="text-[11px] font-semibold uppercase tracking-wide text-[#F7A221]">
    //           Current tier
    //         </p>
    //         {currentBadge ? (
    //           <div className="flex items-center gap-2.5 flex-wrap">
    //             {currentBadge.iconUrl ? (
    //               <img
    //                 src={currentBadge.iconUrl}
    //                 alt=""
    //                 className="h-9 w-9 rounded-xl object-contain bg-white/10 p-1.5 ring-1 ring-[#F7A221]/35"
    //               />
    //             ) : (
    //               <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F7A221] text-black">
    //                 <TierIcon
    //                   slug={currentBadge.slug || currentBadge.name}
    //                   className="h-4 w-4"
    //                 />
    //               </span>
    //             )}
    //             <p className="text-xl font-black tracking-tight text-white sm:text-2xl">
    //               {currentBadge.name}
    //             </p>
    //             <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300 ring-1 ring-emerald-400/25">
    //               Active
    //             </span>
    //           </div>
    //         ) : (
    //           <>
    //             <p className="text-xl font-black tracking-tight text-white">
    //               No badge yet
    //             </p>
    //             <p className="text-sm text-white/60">
    //               Keep shopping — your first badge unlocks automatically.
    //             </p>
    //           </>
    //         )}
    //       </div>

    //       <div className="relative flex gap-3 shrink-0">
    //         <div
    //           className="min-w-[6.5rem] rounded-xl px-3.5 py-2.5"
    //           style={{
    //             background: "rgba(255,255,255,0.05)",
    //             border: "1px solid rgba(247,162,33,0.2)",
    //           }}
    //         >
    //           <p className="text-[10px] font-semibold uppercase tracking-wide text-[#F7A221]">
    //             Spent
    //           </p>
    //           <p className="mt-0.5 text-base font-black tabular-nums text-white">
    //             {formatInr(metrics.spendInr)}
    //           </p>
    //         </div>
    //         <div
    //           className="min-w-[6.5rem] rounded-xl px-3.5 py-2.5"
    //           style={{
    //             background: "rgba(255,255,255,0.05)",
    //             border: "1px solid rgba(247,162,33,0.2)",
    //           }}
    //         >
    //           <p className="text-[10px] font-semibold uppercase tracking-wide text-[#F7A221]">
    //             Orders
    //           </p>
    //           <p className="mt-0.5 text-base font-black tabular-nums text-white">
    //             {Number(metrics.ordersCount || 0)}
    //           </p>
    //         </div>
    //       </div>
    //     </div>

    //     <div
    //       className="relative rounded-xl px-4 py-3.5 space-y-2.5"
    //       style={{
    //         background: "rgba(255,255,255,0.04)",
    //         border: "1px solid rgba(255,255,255,0.08)",
    //       }}
    //     >
    //       <div className="flex items-start justify-between gap-3">
    //         <div className="min-w-0">
    //           <p className="text-sm font-bold text-white">
    //             {nextBadge ? `Next tier: ${nextName}` : "Top tier unlocked"}
    //           </p>
    //           <p className="mt-0.5 text-xs text-white/55 leading-snug">
    //             {renderProgressHint()}
    //           </p>
    //         </div>
    //         {nextBadge ? (
    //           <span className="shrink-0 text-sm font-black tabular-nums text-[#F7A221]">
    //             {progressPct}%
    //           </span>
    //         ) : (
    //           <CheckCircle2 size={18} className="shrink-0 text-[#F7A221]" />
    //         )}
    //       </div>

    //       <div
    //         className="h-2 w-full overflow-hidden rounded-full"
    //         style={{ background: "rgba(255,255,255,0.1)" }}
    //       >
    //         <div
    //           className="h-full rounded-full transition-all duration-500"
    //           style={{
    //             width: `${nextBadge ? Math.min(100, Math.max(4, progressPct)) : 100}%`,
    //             background: "linear-gradient(90deg, #C47A0A 0%, #F7A221 100%)",
    //           }}
    //         />
    //       </div>

    //       {!currentBadge && nextBadge ? (
    //         <button
    //           type="button"
    //           onClick={() => navigate("/")}
    //           className="inline-flex items-center gap-1.5 pt-0.5 text-xs font-bold text-[#F7A221] hover:text-amber-200 cursor-pointer"
    //         >
    //           <ShoppingBag size={14} />
    //           Continue shopping
    //           <ArrowRight size={13} />
    //         </button>
    //       ) : null}
    //     </div>
    //   </div>

    //   {/* Offers */}
    //   <div className="space-y-3">
    //     <div className="flex items-center justify-between gap-2">
    //       <h3 className="text-sm font-black text-gray-900 flex items-center gap-2">
    //         <Sparkles size={16} className="text-[#F7A221]" />
    //         Your member offers
    //         {activeOffers.length > 0 ? (
    //           <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
    //             {activeOffers.length}
    //           </span>
    //         ) : null}
    //       </h3>
    //     </div>

    //     {activeOffers.length === 0 ? (
    //       <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-5 py-8 text-center space-y-3">
    //         <div className="w-12 h-12 mx-auto rounded-2xl bg-gray-50 flex items-center justify-center text-gray-400">
    //           <Gift size={22} />
    //         </div>
    //         <div className="space-y-1">
    //           <p className="text-sm font-bold text-gray-800">
    //             {currentBadge ? "No offers right now" : "Offers unlock with your first badge"}
    //           </p>
    //           <p className="text-xs text-gray-500 max-w-sm mx-auto leading-relaxed">
    //             {currentBadge
    //               ? "Check back soon — new member perks are added regularly."
    //               : `Reach ${nextName} to unlock exclusive discounts, gifts, and more.`}
    //           </p>
    //         </div>
    //         {!currentBadge ? (
    //           <button
    //             type="button"
    //             onClick={() => navigate("/")}
    //             className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-black text-[#F7A221] text-xs font-black uppercase tracking-wider cursor-pointer"
    //           >
    //             Shop now <ArrowRight size={14} />
    //           </button>
    //         ) : null}
    //       </div>
    //     ) : (
    //       <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
    //         {activeOffers.map((offer) => {
    //           const isClaiming = claimingId === offer._id;
    //           const exhaustedText = offer.globalExhausted
    //             ? "Offer exhausted"
    //             : "Already claimed";

    //           return (
    //             <div
    //               key={offer._id}
    //               className="bg-white border border-gray-200 rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-amber-200 transition-colors"
    //             >
    //               <div className="space-y-2.5">
    //                 <div className="flex items-center justify-between gap-2">
    //                   <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-[10px] font-black uppercase tracking-wider">
    //                     <Tag size={11} />
    //                     {OFFER_BADGE_TEXT(offer)}
    //                   </span>
    //                   <span className="text-[11px] font-semibold text-gray-400 shrink-0">
    //                     Till {formatDate(offer.endsAt)}
    //                   </span>
    //                 </div>

    //                 <h4 className="text-base font-black text-gray-900 leading-snug">
    //                   {offer.title}
    //                 </h4>
    //                 {offer.description ? (
    //                   <p className="text-xs text-gray-600 leading-relaxed">{offer.description}</p>
    //                 ) : null}

    //                 <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-500 font-semibold">
    //                   {offer.minOrderValue > 0 ? (
    //                     <span>Min order {formatInr(offer.minOrderValue)}</span>
    //                   ) : null}
    //                   {offer.maxDiscountAmount > 0 &&
    //                   offer.offerType === "percentage_discount" ? (
    //                     <span>Max save {formatInr(offer.maxDiscountAmount)}</span>
    //                   ) : null}
    //                 </div>
    //               </div>

    //               <div className="pt-1">
    //                 {!offer.canClaim ? (
    //                   <button
    //                     type="button"
    //                     disabled
    //                     className="w-full py-2.5 px-4 rounded-xl bg-gray-100 text-gray-400 text-xs font-black uppercase tracking-wider cursor-not-allowed"
    //                   >
    //                     {exhaustedText}
    //                   </button>
    //                 ) : offer.claimMode === "standalone_claim" ? (
    //                   <button
    //                     type="button"
    //                     disabled={isClaiming}
    //                     onClick={() => handleClaim(offer._id)}
    //                     className="w-full py-2.5 px-4 rounded-xl bg-[#F7A221] hover:bg-[#e59316] text-black text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
    //                   >
    //                     {isClaiming ? (
    //                       <Loader2 size={14} className="animate-spin" />
    //                     ) : (
    //                       <Gift size={14} />
    //                     )}
    //                     <span>{isClaiming ? "Claiming..." : "Claim now"}</span>
    //                   </button>
    //                 ) : (
    //                   <button
    //                     type="button"
    //                     onClick={() => navigate(`/checkout?badgeOfferId=${offer._id}`)}
    //                     className="w-full py-2.5 px-4 rounded-xl bg-black hover:bg-gray-800 text-[#F7A221] text-xs font-black uppercase tracking-wider inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
    //                   >
    //                     <span>Use at checkout</span>
    //                     <ArrowRight size={14} />
    //                   </button>
    //                 )}
    //               </div>
    //             </div>
    //           );
    //         })}
    //       </div>
    //     )}
    //   </div>

    //   {/* Tier roadmap */}
    //   {allTiers.length > 0 ? (
    //     <div className="space-y-3">
    //       <div>
    //         <h3 className="text-sm font-black text-gray-900">How tiers work</h3>
    //         <p className="text-xs text-gray-500 mt-0.5">
    //           Unlock the next badge by meeting its requirement. Higher tiers keep earlier benefits
    //           where offered.
    //         </p>
    //       </div>

    //       <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
    //         {allTiers.map((tier, idx) => {
    //           const current = isTierCurrent(tier);
    //           const unlocked = isTierUnlocked(tier);
    //           const isNext =
    //             nextBadge &&
    //             (String(nextBadge._id) === String(tier._id) ||
    //               String(nextBadge.slug || "").toLowerCase() ===
    //                 String(tier.slug || "").toLowerCase());

    //           return (
    //             <div
    //               key={tier._id || tier.slug || idx}
    //               className={`relative rounded-2xl border p-4 space-y-3 transition-shadow ${
    //                 current
    //                   ? "border-[#F7A221] bg-amber-50/50 shadow-sm ring-1 ring-[#F7A221]/25"
    //                   : isNext
    //                     ? "border-amber-200 bg-white"
    //                     : unlocked
    //                       ? "border-emerald-100 bg-emerald-50/30"
    //                       : "border-gray-200 bg-white"
    //               }`}
    //             >
    //               <div className="flex items-start justify-between gap-2">
    //                 <span
    //                   className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-black uppercase text-white"
    //                   style={getSoftTierPillStyle(tier.badgeColor || "#64748b")}
    //                 >
    //                   <TierIcon slug={tier.slug || tier.name} className="w-3.5 h-3.5" />
    //                   {tier.name}
    //                 </span>
    //                 {current ? (
    //                   <span className="text-[10px] font-black uppercase text-amber-800 bg-amber-100 px-2 py-0.5 rounded-full">
    //                     You
    //                   </span>
    //                 ) : unlocked ? (
    //                   <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase text-emerald-700">
    //                     <CheckCircle2 size={12} /> Unlocked
    //                   </span>
    //                 ) : (
    //                   <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-gray-400">
    //                     <Lock size={11} /> Locked
    //                   </span>
    //                 )}
    //               </div>

    //               <p className="text-sm font-bold text-gray-900">
    //                 {tierRequirementText(tier, qMode)}
    //               </p>

    //               {tier.description ? (
    //                 <p className="text-[11px] text-gray-500 leading-relaxed">{tier.description}</p>
    //               ) : null}

    //               {Array.isArray(tier.perksSummary) && tier.perksSummary.length > 0 ? (
    //                 <ul className="space-y-1.5 pt-1 border-t border-black/5">
    //                   {tier.perksSummary.map((perk, perkIdx) => (
    //                     <li
    //                       key={perkIdx}
    //                       className="text-[11px] text-gray-600 flex items-start gap-1.5"
    //                     >
    //                       <CheckCircle2
    //                         size={12}
    //                         className="text-emerald-600 mt-0.5 shrink-0"
    //                       />
    //                       <span>{perk}</span>
    //                     </li>
    //                   ))}
    //                 </ul>
    //               ) : null}

    //               {isNext && !current ? (
    //                 <p className="text-[11px] font-bold text-amber-800 bg-amber-50 border border-amber-100 rounded-xl px-2.5 py-1.5">
    //                   {renderProgressHint()}
    //                 </p>
    //               ) : null}
    //             </div>
    //           );
    //         })}
    //       </div>
    //     </div>
    //   ) : null}

    //   {/* Claim history */}
    //   {myClaims.length > 0 ? (
    //     <div className="space-y-3">
    //       <h3 className="text-sm font-black text-gray-900">Claim history</h3>
    //       <div className="bg-white border border-gray-200 rounded-2xl divide-y divide-gray-100 overflow-hidden">
    //         {myClaims.map((claim) => {
    //           const meta = CLAIM_STATUS_META[claim.status] || {
    //             label: claim.status || "Claimed",
    //             cls: "bg-gray-100 text-gray-700 border-gray-200",
    //           };
    //           return (
    //             <div
    //               key={claim._id}
    //               className="p-4 flex flex-wrap items-center justify-between gap-3"
    //             >
    //               <div className="min-w-0">
    //                 <p className="text-sm font-bold text-gray-900 truncate">
    //                   {claim.offerTitle || claim.offerId?.title || "Badge offer"}
    //                 </p>
    //                 <p className="text-[11px] text-gray-500 mt-0.5">
    //                   {formatDate(claim.createdAt)}
    //                   {claim.adminNote ? ` · ${claim.adminNote}` : ""}
    //                 </p>
    //               </div>
    //               <span
    //                 className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border shrink-0 ${meta.cls}`}
    //               >
    //                 {meta.label}
    //               </span>
    //             </div>
    //           );
    //         })}
    //       </div>
    //     </div>
    //   ) : null}
    // </div>
    <div className="py-6">
      <div className="rounded-3xl border border-amber-200/80 bg-gradient-to-b from-[#FFFDF7] to-white p-8 sm:p-10 text-center shadow-sm space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-black text-[#F7A221] shadow-sm">
          <Award size={22} />
        </div>
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-amber-800">
            <Sparkles size={12} className="text-[#F7A221]" />
            Launching Soon
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-gray-900">
          Loyalty Badges
        </h2>
        <p className="mx-auto max-w-md text-sm text-gray-500 leading-relaxed">
          Loyalty badges and exclusive member perks are launching soon. Stay tuned!
        </p>
      </div>
    </div>
  );
};

export default UserLoyaltyBadges;
