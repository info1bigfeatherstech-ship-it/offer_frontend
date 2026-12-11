import React, { useEffect, useState, useCallback } from "react";
import {
  Coins,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  ChevronLeft,
  ChevronRight,
  Loader2,
  PauseCircle,
  RefreshCw,
} from "lucide-react";
import {
  getMyLoyaltyPoints,
  getMyLoyaltyLedger,
} from "../../../SERVICES/loyaltyReferralApi";

const LEDGER_META = {
  earn: { label: "Order Earned", credit: true },
  redeem: { label: "Redeemed at Checkout", credit: false },
  redeem_restore: { label: "Points Restored", credit: true },
  earn_clawback: { label: "Order Return Adjustment", credit: false },
  referral_reward: { label: "Referral Reward", credit: true },
  referral_clawback: { label: "Referral Reversed", credit: false },
  expire: { label: "Points Expired", credit: false },
  adjust: { label: "Wallet Adjustment", credit: null },
};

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

const UserLoyaltyPoints = ({ embedded = false } = {}) => {
  const [wallet, setWallet] = useState(null);
  const [ledger, setLedger] = useState({ items: [], total: 0, page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);

  const loadData = useCallback(async (targetPage = 1) => {
    setError(null);
    try {
      const [meRes, ledgerRes] = await Promise.all([
        getMyLoyaltyPoints(),
        getMyLoyaltyLedger({ page: targetPage, limit: 20 }),
      ]);
      setWallet(meRes?.points || null);
      setLedger({
        items: ledgerRes?.entries || ledgerRes?.items || [],
        total: ledgerRes?.pagination?.total ?? ledgerRes?.total ?? 0,
        page: ledgerRes?.pagination?.page ?? ledgerRes?.page ?? targetPage,
        limit: ledgerRes?.pagination?.limit ?? ledgerRes?.limit ?? 20,
      });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load loyalty points");
    } finally {
      setLoading(false);
      setLedgerLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData(1);
  }, [loadData]);

  const handlePageChange = (nextPage) => {
    setPage(nextPage);
    setLedgerLoading(true);
    loadData(nextPage);
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-400 gap-3">
        <Loader2 className="animate-spin text-[#F7A221]" size={28} />
        <p className="text-xs font-bold uppercase tracking-widest">Loading wallet...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-100 rounded-2xl p-6 text-center space-y-3">
        <p className="text-sm font-bold text-red-700">{error}</p>
        <button
          type="button"
          onClick={() => { setLoading(true); loadData(page); }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold uppercase cursor-pointer"
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  const balance = Number(wallet?.balance ?? 0);
  const enabled = wallet?.settings?.enabled !== false;
  if (!enabled && balance <= 0) {
    return (
      <div className="bg-gray-50 border border-gray-200 rounded-3xl p-10 text-center space-y-3">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 flex items-center justify-center text-[#F7A221]">
          <PauseCircle size={28} />
        </div>
        <h3 className="text-lg font-black text-gray-900">Points Program Paused</h3>
        <p className="text-sm text-gray-500 max-w-md mx-auto">
          Points program is currently paused. Your existing balance remains safe in your wallet.
        </p>
      </div>
    );
  }

  const rupeePerPoint = Number(wallet?.settings?.redeemRupeePerPoint ?? 1);
  const currencyEstimate = balance * rupeePerPoint;
  const lifetimeEarned = Number(wallet?.lifetimeEarned ?? 0);
  const lifetimeRedeemed = Number(wallet?.lifetimeRedeemed ?? 0);
  const totalPages = Math.max(1, Math.ceil((ledger.total || 0) / (ledger.limit || 20)));

  return (
    <div className="space-y-6">
      {/* Header — hidden when shown inside unified Wallet */}
      {!embedded ? (
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
              Loyalty Points Wallet
            </h2>
            <p className="text-xs text-gray-500 mt-0.5">
              Earn points on every order &amp; referral, redeem directly at checkout.
            </p>
          </div>
          <button
            type="button"
            onClick={() => { setLedgerLoading(true); loadData(page); }}
            className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:text-black hover:border-gray-300 transition-colors cursor-pointer"
            title="Refresh wallet"
          >
            <RefreshCw size={16} className={ledgerLoading ? "animate-spin" : ""} />
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-800">
            Loyalty activity
          </h3>
          <button
            type="button"
            onClick={() => { setLedgerLoading(true); loadData(page); }}
            className="p-2 rounded-xl border border-gray-200 text-gray-500 hover:text-black hover:border-gray-300 transition-colors cursor-pointer"
            title="Refresh"
          >
            <RefreshCw size={16} className={ledgerLoading ? "animate-spin" : ""} />
          </button>
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-black text-white rounded-2xl p-5 shadow-md flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-gray-400">
              Available Balance
            </span>
            <Coins size={18} className="text-[#F7A221]" />
          </div>
          <div className="mt-3">
            <p className="text-3xl font-black text-[#F7A221]">{balance.toLocaleString("en-IN")}</p>
            <p className="text-xs text-gray-300 mt-1 font-semibold">
              Worth ₹{currencyEstimate.toLocaleString("en-IN")} at checkout
            </p>
          </div>
        </div>

        <div className="bg-emerald-50/70 border border-emerald-100 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
              Lifetime Earned
            </span>
            <TrendingUp size={18} className="text-emerald-600" />
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-emerald-900">
              +{lifetimeEarned.toLocaleString("en-IN")}
            </p>
            <p className="text-xs text-emerald-700/80 mt-1">Purchases &amp; referrals</p>
          </div>
        </div>

        <div className="bg-amber-50/70 border border-amber-100 rounded-2xl p-5 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black uppercase tracking-widest text-amber-800">
              Lifetime Redeemed
            </span>
            <ArrowUpRight size={18} className="text-amber-700" />
          </div>
          <div className="mt-3">
            <p className="text-2xl font-black text-amber-950">
              {lifetimeRedeemed.toLocaleString("en-IN")}
            </p>
            <p className="text-xs text-amber-800/80 mt-1">Saved on orders</p>
          </div>
        </div>
      </div>

      {/* Ledger History */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-sm font-black uppercase tracking-wider text-gray-800">
            Points Activity History
          </h3>
          <span className="text-xs font-bold text-gray-400">
            {ledger.total} {ledger.total === 1 ? "entry" : "entries"}
          </span>
        </div>

        {ledger.items.length === 0 ? (
          <div className="p-10 text-center text-gray-400 space-y-2">
            <Clock size={28} className="mx-auto opacity-50" />
            <p className="text-sm font-semibold">No points activity yet</p>
            <p className="text-xs">Place an order or refer a friend to start earning points.</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {ledger.items.map((item) => {
              const meta = LEDGER_META[item.type] || { label: item.type, credit: null };
              const pts = Number(item.points ?? 0);
              const isCredit = meta.credit !== null ? meta.credit : pts >= 0;
              const isReferralRow =
                item.type === "referral_reward" || item.type === "referral_clawback";
              const refereeName =
                typeof item.refereeName === "string" && item.refereeName.trim()
                  ? item.refereeName.trim()
                  : null;

              return (
                <div
                  key={item.id || item._id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4 hover:bg-gray-50/60 transition-colors"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isCredit
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-red-50 text-red-500"
                      }`}
                    >
                      {isCredit ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900 truncate">
                        {meta.label}
                      </p>
                      <p className="text-xs text-gray-500 truncate">
                        {isReferralRow && refereeName ? (
                          item.type === "referral_reward" ? (
                            <>
                              <span className="font-bold text-gray-800">{refereeName}</span>
                              {" used your referral code"}
                            </>
                          ) : (
                            <>
                              {"Referral reversed · "}
                              <span className="font-bold text-gray-800">{refereeName}</span>
                            </>
                          )
                        ) : (
                          <>
                            {item.note || "Wallet transaction"}
                            {!isReferralRow && item.orderId
                              ? ` • Order ${item.orderId}`
                              : ""}
                          </>
                        )}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {formatDate(item.createdAt)}
                        {item.balanceAfter != null ? ` • Balance: ${item.balanceAfter}` : ""}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-black ${
                        isCredit ? "text-emerald-600" : "text-red-500"
                      }`}
                    >
                      {pts > 0 ? `+${pts}` : pts} pts
                    </p>
                    {item.rupeeValue != null && (
                      <p className="text-[11px] text-gray-400 font-semibold">
                        ₹{Number(item.rupeeValue).toLocaleString("en-IN")}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {ledger.total > ledger.limit && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between bg-gray-50/50">
            <span className="text-xs font-semibold text-gray-500">
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || ledgerLoading}
                onClick={() => handlePageChange(page - 1)}
                className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                <ChevronLeft size={14} /> Prev
              </button>
              <button
                type="button"
                disabled={page >= totalPages || ledgerLoading}
                onClick={() => handlePageChange(page + 1)}
                className="px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-100 disabled:opacity-40 inline-flex items-center gap-1 cursor-pointer"
              >
                Next <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserLoyaltyPoints;
