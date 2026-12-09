import React, { useEffect, useState, useCallback } from "react";
import {
  Gift,
  Copy,
  Check,
  Share2,
  MessageCircle,
  Users,
  Clock,
  Coins,
  Sparkles,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-toastify";
import {
  getMyReferralDashboard,
  getReferralSettings,
  generateMyReferralCode,
} from "../../../SERVICES/loyaltyReferralApi";

<<<<<<< HEAD
/** Accept only RF-xxx style codes — never API status strings like REFERRAL_ME_OK. */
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

=======
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
const UserReferral = () => {
  const [dashboard, setDashboard] = useState(null);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState(null);

  const loadData = useCallback(async () => {
    setError(null);
    try {
      const [meRes, settingsRes] = await Promise.all([
        getMyReferralDashboard(),
        getReferralSettings().catch(() => null),
      ]);
      setDashboard(meRes);
      setSettings(settingsRes?.settings || null);
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load referral dashboard");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await generateMyReferralCode();
      setDashboard(res);
      toast.success("Your referral code is ready!");
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.message || "Failed to generate code");
    } finally {
      setGenerating(false);
    }
  };

<<<<<<< HEAD
  const referralCode = pickReferralCode(dashboard);
=======
  const referralCode =
    typeof dashboard?.code === "string"
      ? dashboard.code
      : dashboard?.code?.code || null;
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
  const activeSettings = dashboard?.settings || settings;
  const referralEnabled = activeSettings?.enabled !== false;
  const discountValue = activeSettings?.discountValue ?? 8;
  const rewardPoints = activeSettings?.rewardPoints ?? 80;
  const siteUrl = typeof window !== "undefined" ? window.location.origin : "";
  const shareMessage = referralCode
    ? `Use my code ${referralCode} to get ${discountValue}% off your order at ${siteUrl}`
    : "";
<<<<<<< HEAD
  const activity = Array.isArray(dashboard?.activity) ? dashboard.activity : [];
=======
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d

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
        /* User cancelled share sheet */
      }
    } else {
      try {
        await navigator.clipboard.writeText(shareMessage);
        toast.success("Invite message copied to clipboard!");
      } catch {
        toast.error("Sharing not supported on this browser");
      }
    }
  };

  const handleWhatsAppShare = () => {
    if (!shareMessage) return;
    const url = `https://wa.me/?text=${encodeURIComponent(shareMessage)}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-3">
        <Loader2 className="animate-spin text-[#F7A221]" size={28} />
        <p className="text-xs font-bold uppercase tracking-widest">Loading referral hub...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm font-bold text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => { setLoading(true); loadData(); }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold uppercase cursor-pointer"
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  const stats = dashboard?.stats || {};
  const wallet = dashboard?.wallet || {};

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
          Refer &amp; Earn
        </h2>
        <p className="text-xs text-gray-500 mt-0.5">
          Share your code with friends — they save on their order and you earn loyalty points.
        </p>
      </div>

      {/* Code Card */}
      <div className="bg-black text-white rounded-3xl p-6 sm:p-8 shadow-lg relative overflow-hidden">
        <div className="relative z-10 space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-[#F7A221] text-[11px] font-black uppercase tracking-wider">
            <Sparkles size={13} />
            <span>Your Referral Code</span>
          </div>

          {!referralCode ? (
            <div className="space-y-4">
              <p className="text-sm text-gray-300 max-w-md">
                Generate your personal referral code to start inviting friends and earning points.
              </p>
              {referralEnabled ? (
                <button
                  type="button"
                  onClick={handleGenerate}
                  disabled={generating}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-[#F7A221] hover:bg-[#e59316] text-black font-black text-sm uppercase tracking-wider transition-all active:scale-95 cursor-pointer disabled:opacity-60"
                >
                  {generating ? <Loader2 size={16} className="animate-spin" /> : <Gift size={16} />}
                  <span>{generating ? "Generating..." : "Generate My Code"}</span>
                </button>
              ) : (
                <p className="text-xs font-bold text-amber-300">
                  Referral code generation is currently paused.
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                <div className="px-5 py-3 rounded-2xl bg-white/10 border border-white/20 font-mono text-2xl sm:text-3xl font-black tracking-widest text-[#F7A221]">
                  {referralCode}
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="px-4 py-3 rounded-2xl bg-white text-black hover:bg-[#F7A221] font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  {copied ? <Check size={15} /> : <Copy size={15} />}
                  <span>{copied ? "Copied" : "Copy"}</span>
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Share2 size={15} />
                  <span>Share</span>
                </button>
                <button
                  type="button"
                  onClick={handleWhatsAppShare}
                  className="px-4 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-600 text-white font-bold text-xs uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <MessageCircle size={15} />
                  <span>WhatsApp Share</span>
                </button>
              </div>
              <p className="text-xs text-gray-400">
                Message preview: <span className="text-gray-200 italic">&ldquo;{shareMessage}&rdquo;</span>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Referral Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[10px] font-black uppercase tracking-widest">
              Completed Referrals
            </span>
            <Users size={17} className="text-emerald-600" />
          </div>
          <p className="text-2xl font-black text-gray-900 mt-2">
            {Number(stats.completedUses ?? 0)}
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[10px] font-black uppercase tracking-widest">
              Pending Orders
            </span>
            <Clock size={17} className="text-amber-500" />
          </div>
          <p className="text-2xl font-black text-gray-900 mt-2">
            {Number(stats.pendingUses ?? 0)}
          </p>
        </div>

        <div className="bg-white border border-gray-200 rounded-2xl p-5">
          <div className="flex items-center justify-between text-gray-500">
            <span className="text-[10px] font-black uppercase tracking-widest">
              Points Earned
            </span>
            <Coins size={17} className="text-[#F7A221]" />
          </div>
          <p className="text-2xl font-black text-gray-900 mt-2">
            +{Number(stats.pointsAwarded ?? 0).toLocaleString("en-IN")}
          </p>
          {wallet?.balance != null && (
            <p className="text-[11px] text-gray-400 mt-0.5 font-semibold">
              Wallet balance: {wallet.balance} pts (₹{wallet.approxInr ?? wallet.balance})
            </p>
          )}
        </div>
      </div>

<<<<<<< HEAD
      {/* Recent referrals — name only */}
      {activity.length > 0 && (
        <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100">
            <h3 className="text-sm font-black uppercase tracking-wider text-gray-800">
              Recent Referrals
            </h3>
          </div>
          <div className="divide-y divide-gray-100">
            {activity.slice(0, 10).map((row) => {
              const name =
                typeof row.refereeName === "string" && row.refereeName.trim()
                  ? row.refereeName.trim()
                  : "Friend";
              const pts = Number(row.rewardPoints ?? 0);
              const status = String(row.status || "").replace("_", " ");
              return (
                <div
                  key={row._id || `${row.code}-${row.createdAt}`}
                  className="px-5 py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-black text-gray-900 truncate">{name}</p>
                    <p className="text-[11px] text-gray-400 capitalize">{status}</p>
                  </div>
                  <p className="text-sm font-black text-emerald-600 shrink-0">
                    {row.rewardCredited ? `+${pts} pts` : `${pts} pts`}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      )}

=======
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
      {/* Program Rules */}
      <div className="bg-amber-50/60 border border-amber-100 rounded-2xl p-5 space-y-2">
        <h3 className="text-xs font-black uppercase tracking-widest text-amber-900">
          How It Works
        </h3>
        <ul className="text-sm text-amber-950/90 space-y-1.5 list-disc list-inside">
          <li>
            Friends get <strong>{discountValue}% off</strong>. You get{" "}
            <strong>{rewardPoints} points</strong> per order.
          </li>
          <li>
            Prepaid orders award points upon checkout; COD orders award points on delivery.
          </li>
        </ul>
      </div>
    </div>
  );
};

export default UserReferral;
