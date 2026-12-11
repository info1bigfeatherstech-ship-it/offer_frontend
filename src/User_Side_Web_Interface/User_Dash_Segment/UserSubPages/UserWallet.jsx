import React, { useCallback, useEffect, useState } from "react";
import {
  Wallet,
  Coins,
  Gift,
  Loader2,
  RefreshCw,
  ArrowRight,
  Copy,
  Check,
  Share2,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  getMyLoyaltyPoints,
  getMyReferralDashboard,
  generateMyReferralCode,
} from "../../../SERVICES/loyaltyReferralApi";
import { getMyCreditPoints } from "../../../SERVICES/creditPointsApi";
import UserLoyaltyPoints from "./UserLoyaltyPoints";
import UserCreditPoints from "./UserCreditPoints";
import UserReferral from "./UserReferral";

const SECTIONS = [
  { id: "overview", label: "Overview" },
  { id: "loyalty", label: "Loyalty" },
  { id: "credit", label: "Store Credit" },
  { id: "refer", label: "Refer & Earn" },
];

/** Accept only RF-xxx style codes — never API status strings. */
const pickReferralCode = (payload) => {
  const candidates = [payload?.referralCode, payload?.code];
  for (const value of candidates) {
    if (typeof value === "string" && /^RF-\d+$/i.test(value.trim())) {
      return value.trim().toUpperCase();
    }
    if (
      value &&
      typeof value === "object" &&
      typeof value.code === "string" &&
      /^RF-\d+$/i.test(value.code.trim())
    ) {
      return value.code.trim().toUpperCase();
    }
  }
  return null;
};

/**
 * Unified Wallet UI — composition only.
 * Reuses existing loyalty / credit / referral pages so redeem APIs & checkout stay untouched.
 */
const UserWallet = ({ initialSection = "overview" } = {}) => {
  const [section, setSection] = useState(
    SECTIONS.some((s) => s.id === initialSection) ? initialSection : "overview"
  );
  const [summary, setSummary] = useState(null);
  const [referralPayload, setReferralPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (SECTIONS.some((s) => s.id === initialSection)) {
      setSection(initialSection);
    }
  }, [initialSection]);

  const loadSummary = useCallback(async () => {
    setError(null);
    try {
      const [loyaltyRes, creditRes, referralRes] = await Promise.all([
        getMyLoyaltyPoints().catch(() => null),
        getMyCreditPoints().catch(() => null),
        getMyReferralDashboard().catch(() => null),
      ]);

      const loyalty = loyaltyRes?.points || null;
      const credit = creditRes?.points || null;
      const referralStats = referralRes?.stats || {};
      const referralSettings = referralRes?.settings || null;

      const loyaltyBalance = Number(loyalty?.balance ?? 0);
      const loyaltyRate = Number(loyalty?.settings?.redeemRupeePerPoint ?? 1);
      const loyaltyInr = loyaltyBalance * loyaltyRate;

      const creditBalance = Number(credit?.balance ?? 0);
      const creditRate = Number(credit?.rupeePerPoint ?? 1);
      const creditInr = Number(
        credit?.approxInr ?? creditBalance * creditRate
      );

      setReferralPayload(referralRes);
      setSummary({
        loyaltyBalance,
        loyaltyInr,
        loyaltyRate,
        creditBalance,
        creditInr,
        creditRate,
        totalInr: loyaltyInr + creditInr,
        referralPointsAwarded: Number(referralStats.pointsAwarded ?? 0),
        completedReferrals: Number(referralStats.completedUses ?? 0),
        referralEnabled: referralSettings?.enabled !== false,
        discountValue: referralSettings?.discountValue ?? 8,
        rewardPoints: referralSettings?.rewardPoints ?? 80,
      });
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to load wallet"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const referralCode = pickReferralCode(referralPayload);
  const siteUrl = typeof window !== "undefined" ? window.location.origin : "";
  const discountValue = summary?.discountValue ?? 8;
  const rewardPoints = summary?.rewardPoints ?? 80;
  const referralEnabled = summary?.referralEnabled !== false;
  const shareMessage = referralCode
    ? `Use my code ${referralCode} to get ${discountValue}% off your order at ${siteUrl}`
    : "";

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await generateMyReferralCode();
      setReferralPayload(res);
      toast.success("Your referral code is ready!");
      loadSummary();
    } catch (err) {
      toast.error(
        err?.response?.data?.message ||
          err?.message ||
          "Failed to generate code"
      );
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!referralCode) return;
    try {
      await navigator.clipboard.writeText(referralCode);
      setCopied(true);
      toast.success("Referral code copied!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Could not copy code");
    }
  };

  const handleNativeShare = async () => {
    if (!shareMessage) return;
    if (navigator.share) {
      try {
        await navigator.share({
          title: "Refer & Earn",
          text: shareMessage,
          url: siteUrl,
        });
      } catch {
        /* cancelled */
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareMessage);
        toast.success("Invite message copied!");
      } catch {
        toast.error("Sharing not supported on this browser");
      }
    }
  };

  const handleWhatsAppShare = () => {
    if (!shareMessage) return;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-3">
        <Loader2 className="animate-spin text-[#F7A221]" size={28} />
        <p className="text-xs font-bold uppercase tracking-widest">
          Loading wallet...
        </p>
      </div>
    );
  }

  if (error && !summary) {
    return (
      <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm font-bold text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => {
            setLoading(true);
            loadSummary();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold uppercase cursor-pointer"
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  const s = summary || {
    loyaltyBalance: 0,
    loyaltyInr: 0,
    creditBalance: 0,
    creditInr: 0,
    totalInr: 0,
    referralPointsAwarded: 0,
    completedReferrals: 0,
  };

  const referPromoCard = (
    <div className="bg-gradient-to-br from-amber-50 to-orange-50 border border-amber-200/80 rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-amber-800">
            <Sparkles size={13} className="text-[#F7A221]" />
            Refer &amp; earn
          </div>
          <h3 className="text-base sm:text-lg font-black text-gray-900 mt-1">
            Invite friends, earn points
          </h3>
          <p className="text-xs text-gray-600 mt-1 max-w-xl">
            Friends get <strong>{discountValue}% off</strong>. You get{" "}
            <strong>{rewardPoints} loyalty points</strong> per successful order.
            Share your code anytime.
          </p>
        </div>
        <Gift size={22} className="text-[#F7A221] shrink-0 hidden sm:block" />
      </div>

      {!referralCode ? (
        <div className="flex flex-wrap items-center gap-2">
          {referralEnabled ? (
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-black text-white text-xs font-black uppercase tracking-wider hover:bg-gray-900 disabled:opacity-60 cursor-pointer"
            >
              {generating ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                <Gift size={14} />
              )}
              {generating ? "Generating..." : "Generate my code"}
            </button>
          ) : (
            <p className="text-xs font-bold text-amber-800">
              Referral code generation is currently paused.
            </p>
          )}
          <button
            type="button"
            onClick={() => setSection("refer")}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl border border-amber-200 bg-white text-xs font-bold text-gray-700 hover:bg-amber-50 cursor-pointer"
          >
            How it works <ArrowRight size={13} />
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="px-4 py-2.5 rounded-2xl bg-black font-mono text-lg sm:text-xl font-black tracking-widest text-[#F7A221]">
              {referralCode}
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="px-3.5 py-2.5 rounded-2xl bg-white border border-gray-200 text-black hover:border-[#F7A221] font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copied ? <Check size={14} /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy"}
            </button>
            <button
              type="button"
              onClick={handleNativeShare}
              className="px-3.5 py-2.5 rounded-2xl bg-white border border-gray-200 text-gray-800 hover:bg-gray-50 font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Share2 size={14} />
              Share
            </button>
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="px-3.5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 cursor-pointer"
            >
              <MessageCircle size={14} />
              WhatsApp
            </button>
          </div>
          <button
            type="button"
            onClick={() => setSection("refer")}
            className="text-xs font-bold text-amber-900/80 hover:text-amber-950 inline-flex items-center gap-1 cursor-pointer"
          >
            View referral stats &amp; activity <ArrowRight size={12} />
          </button>
        </div>
      )}
    </div>
  );

  return (
    // <div className="space-y-5">
    //   <div className="flex items-start justify-between gap-3">
    //     <div>
    //       <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
    //         My Wallet
    //       </h2>
    //       <p className="text-xs text-gray-500 mt-0.5">
    //         Loyalty, store credit &amp; referrals — all in one place. Redeem at
    //         checkout.
    //       </p>
    //     </div>
    //     <button
    //       type="button"
    //       onClick={() => {
    //         setLoading(true);
    //         loadSummary();
    //       }}
    //       className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:text-black hover:border-gray-300 transition-colors cursor-pointer shrink-0"
    //       title="Refresh wallet"
    //     >
    //       <RefreshCw size={16} />
    //     </button>
    //   </div>

    //   {/* Total redeemable */}
    //   <div className="bg-black text-white rounded-3xl p-5 sm:p-6 shadow-md">
    //     <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-gray-400">
    //       <Wallet size={14} className="text-[#F7A221]" />
    //       Total redeemable
    //     </div>
    //     <p className="mt-2 text-3xl sm:text-4xl font-black text-[#F7A221] tabular-nums">
    //       ₹{Number(s.totalInr).toLocaleString("en-IN")}
    //     </p>
    //     <p className="text-xs text-gray-400 mt-1">
    //       Loyalty ₹{Number(s.loyaltyInr).toLocaleString("en-IN")} + Store credit
    //       ₹{Number(s.creditInr).toLocaleString("en-IN")}
    //     </p>
    //   </div>

    //   {/* Refer promo — always visible so users discover share/code */}
    //   {section !== "refer" ? referPromoCard : null}

    //   <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
    //     <button
    //       type="button"
    //       onClick={() => setSection("loyalty")}
    //       className="text-left bg-white border border-gray-200 rounded-2xl p-4 hover:border-[#F7A221]/60 hover:shadow-sm transition-all cursor-pointer"
    //     >
    //       <div className="flex items-center justify-between gap-2">
    //         <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
    //           Loyalty points
    //         </span>
    //         <Coins size={16} className="text-[#F7A221]" />
    //       </div>
    //       <p className="text-xl font-black text-gray-900 mt-2 tabular-nums">
    //         {Number(s.loyaltyBalance).toLocaleString("en-IN")} pts
    //       </p>
    //       <p className="text-xs text-gray-500 mt-0.5">
    //         ≈ ₹{Number(s.loyaltyInr).toLocaleString("en-IN")} · orders &amp;
    //         referrals
    //       </p>
    //     </button>

    //     <button
    //       type="button"
    //       onClick={() => setSection("refer")}
    //       className="text-left bg-white border border-gray-200 rounded-2xl p-4 hover:border-[#F7A221]/60 hover:shadow-sm transition-all cursor-pointer"
    //     >
    //       <div className="flex items-center justify-between gap-2">
    //         <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
    //           Referral earned
    //         </span>
    //         <Gift size={16} className="text-emerald-600" />
    //       </div>
    //       <p className="text-xl font-black text-gray-900 mt-2 tabular-nums">
    //         +{Number(s.referralPointsAwarded).toLocaleString("en-IN")} pts
    //       </p>
    //       <p className="text-xs text-gray-500 mt-0.5">
    //         {Number(s.completedReferrals)} successful · goes to loyalty balance
    //       </p>
    //     </button>

    //     <button
    //       type="button"
    //       onClick={() => setSection("credit")}
    //       className="text-left bg-white border border-gray-200 rounded-2xl p-4 hover:border-emerald-400/60 hover:shadow-sm transition-all cursor-pointer"
    //     >
    //       <div className="flex items-center justify-between gap-2">
    //         <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
    //           Store credit
    //         </span>
    //         <Wallet size={16} className="text-emerald-600" />
    //       </div>
    //       <p className="text-xl font-black text-gray-900 mt-2 tabular-nums">
    //         {Number(s.creditBalance).toLocaleString("en-IN")} pts
    //       </p>
    //       <p className="text-xs text-gray-500 mt-0.5">
    //         ≈ ₹{Number(s.creditInr).toLocaleString("en-IN")} · returns &amp;
    //         settlements
    //       </p>
    //     </button>
    //   </div>

    //   {/* Section switcher */}
    //   <div className="flex gap-1.5 overflow-x-auto pb-0.5 -mx-0.5 px-0.5 scrollbar-none">
    //     {SECTIONS.map((item) => {
    //       const active = section === item.id;
    //       return (
    //         <button
    //           key={item.id}
    //           type="button"
    //           onClick={() => setSection(item.id)}
    //           className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-bold uppercase tracking-wide transition-colors cursor-pointer ${
    //             active
    //               ? "bg-black text-white"
    //               : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
    //           }`}
    //         >
    //           {item.label}
    //         </button>
    //       );
    //     })}
    //   </div>

    //   {section === "overview" ? (
    //     <div className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
    //       <h3 className="text-sm font-black text-gray-900">Activity history</h3>
    //       <p className="text-xs text-gray-500">
    //         See full loyalty or store-credit ledger. Referral code is already
    //         above — use Copy / WhatsApp anytime.
    //       </p>
    //       <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
    //         {[
    //           { id: "loyalty", label: "Loyalty history" },
    //           { id: "credit", label: "Store credit history" },
    //         ].map((action) => (
    //           <button
    //             key={action.id}
    //             type="button"
    //             onClick={() => setSection(action.id)}
    //             className="flex items-center justify-between gap-2 px-4 py-3 rounded-xl border border-gray-200 text-sm font-bold text-gray-800 hover:bg-gray-50 cursor-pointer"
    //           >
    //             <span>{action.label}</span>
    //             <ArrowRight size={14} className="text-gray-400" />
    //           </button>
    //         ))}
    //       </div>
    //     </div>
    //   ) : null}

    //   {section === "loyalty" ? <UserLoyaltyPoints embedded /> : null}
    //   {section === "credit" ? <UserCreditPoints embedded /> : null}
    //   {section === "refer" ? <UserReferral embedded /> : null}
    // </div>
    <div className="py-6">
      <div className="rounded-3xl border border-amber-200/80 bg-gradient-to-b from-[#FFFDF7] to-white p-8 sm:p-10 text-center shadow-sm space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-black text-[#F7A221] shadow-sm">
          <Wallet size={22} />
        </div>
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-amber-800">
            <Sparkles size={12} className="text-[#F7A221]" />
            Launching Soon
          </span>
        </div>
        <h2 className="text-xl sm:text-2xl font-black tracking-tight text-gray-900">
          My Wallet
        </h2>
        <p className="mx-auto max-w-md text-sm text-gray-500 leading-relaxed">
          Loyalty points, store credit, and referral rewards are launching soon. Stay tuned!
        </p>
      </div>
    </div>
  );
};

export default UserWallet;
