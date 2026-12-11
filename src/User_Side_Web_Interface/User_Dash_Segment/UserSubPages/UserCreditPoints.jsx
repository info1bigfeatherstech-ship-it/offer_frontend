import React, { useEffect, useState, useCallback } from "react";
import {
  Wallet,
  TrendingUp,
  ArrowDownLeft,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
} from "lucide-react";
import {
  getMyCreditPoints,
  getMyCreditLedger,
} from "../../../SERVICES/creditPointsApi";

const CREDIT_LEDGER_META = {
  return_credit: { label: "Return Settlement Credit", credit: true },
  redeem: { label: "Redeemed at Checkout", credit: false },
  redeem_restore: { label: "Credit Restored (Cancelled/Failed Order)", credit: true },
  clawback: { label: "Credit Reversed", credit: false },
  adjust: { label: "Admin Adjustment", credit: null },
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

const UserCreditPoints = ({ embedded = false } = {}) => {
  const [wallet, setWallet] = useState(null);
  const [ledger, setLedger] = useState({ entries: [], total: 0, page: 1, limit: 20, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [ledgerLoading, setLedgerLoading] = useState(false);
  const [error, setError] = useState(null);
  const [page, setPage] = useState(1);

  const loadData = useCallback(async (targetPage = 1) => {
    setError(null);
    try {
      const [meRes, ledgerRes] = await Promise.all([
        getMyCreditPoints(),
        getMyCreditLedger({ page: targetPage, limit: 20 }),
      ]);
      setWallet(meRes?.points || null);
      setLedger({
        entries: ledgerRes?.entries || [],
        total: ledgerRes?.pagination?.total ?? 0,
        page: ledgerRes?.pagination?.page ?? targetPage,
        limit: ledgerRes?.pagination?.limit ?? 20,
        totalPages: ledgerRes?.pagination?.totalPages ?? 1,
      });
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to load credit points");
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
        <Loader2 className="animate-spin text-emerald-600" size={28} />
        <p className="text-xs font-bold uppercase tracking-widest">Loading store credit...</p>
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
            loadData(page);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-black text-white text-xs font-bold uppercase cursor-pointer"
        >
          <RefreshCw size={14} /> Retry
        </button>
      </div>
    );
  }

  const balance = Number(wallet?.balance ?? 0);
  const rupeePerPoint = Number(wallet?.rupeePerPoint ?? 1);
  const approxInr = Number(wallet?.approxInr ?? balance * rupeePerPoint);
  const lifetimeEarned = Number(wallet?.lifetimeEarned ?? 0);
  const lifetimeRedeemed = Number(wallet?.lifetimeRedeemed ?? 0);
  const totalPages = Math.max(1, Number(ledger.totalPages || 1));

  return (
    <div className="space-y-6">
      {!embedded ? (
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 tracking-tight">
            Credit Points (Store Credit)
          </h2>
          <p className="text-xs text-gray-500 mt-0.5">
            Store credit from return settlements (1 Credit Point = ₹{rupeePerPoint}). Redeemable at checkout.
          </p>
        </div>
      ) : (
        <h3 className="text-sm font-black uppercase tracking-wider text-gray-800">
          Store credit activity
        </h3>
      )}

      {/* Balance Hero + Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 bg-gradient-to-br from-emerald-950 to-slate-900 text-white rounded-3xl p-6 shadow-md flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-emerald-300 text-[11px] font-black uppercase tracking-wider">
              <Wallet size={13} />
              Available Store Credit
            </span>
            <span className="text-[11px] font-bold text-gray-300">₹1 = 1 Credit Pt</span>
          </div>
          <div>
            <p className="text-4xl font-black tracking-tight text-emerald-400">
              {balance.toLocaleString("en-IN")} <span className="text-lg text-white">pts</span>
            </p>
            <p className="text-xs text-gray-300 mt-1">
              Equivalent to <strong className="text-white">₹{approxInr.toLocaleString("en-IN")}</strong> at checkout
            </p>
          </div>
        </div>

        <div className="bg-white border border-gray-200 rounded-3xl p-5 flex flex-col justify-between gap-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400 flex items-center gap-1.5">
              <TrendingUp size={13} className="text-emerald-600" />
              Lifetime Credited
            </p>
            <p className="text-2xl font-black text-gray-900 mt-1">
              +{lifetimeEarned.toLocaleString("en-IN")} pts
            </p>
          </div>
          <div className="pt-3 border-t border-gray-100">
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">
              Lifetime Redeemed
            </p>
            <p className="text-lg font-black text-gray-700 mt-0.5">
              {lifetimeRedeemed.toLocaleString("en-IN")} pts
            </p>
          </div>
        </div>
      </div>

      {/* Ledger */}
      <div className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="text-xs font-black uppercase tracking-widest text-gray-700">
            Credit Point Activity ({ledger.total})
          </h3>
          {ledgerLoading && <Loader2 size={15} className="animate-spin text-emerald-600" />}
        </div>

        {ledger.entries.length === 0 ? (
          <div className="p-8 text-center text-sm text-gray-500">
            No credit point activity yet.
          </div>
        ) : (
          <div className="divide-y divide-gray-100">
            {ledger.entries.map((entry) => {
              const meta = CREDIT_LEDGER_META[entry.type] || {
                label: entry.type || "Credit Activity",
                credit: Number(entry.points) >= 0,
              };
              const pts = Number(entry.points || 0);
              const isCredit = meta.credit === null ? pts >= 0 : meta.credit;

              return (
                <div
                  key={entry._id}
                  className="px-5 py-3.5 flex items-center justify-between gap-4"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                        isCredit
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-rose-50 text-rose-600"
                      }`}
                    >
                      {isCredit ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-gray-900">{meta.label}</p>
                      <p className="text-xs text-gray-500 truncate">
                        {entry.note || (entry.orderId ? `Order ${entry.orderId}` : "—")}
                      </p>
                      <p className="text-[11px] text-gray-400 mt-0.5">
                        {formatDate(entry.createdAt)}
                        {entry.orderId ? ` · Order: ${entry.orderId}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-black ${
                        isCredit ? "text-emerald-600" : "text-rose-600"
                      }`}
                    >
                      {isCredit ? "+" : "-"}
                      {Math.abs(pts).toLocaleString("en-IN")} pts
                    </p>
                    <p className="text-[11px] text-gray-400">
                      Bal: {Number(entry.balanceAfter ?? 0).toLocaleString("en-IN")}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {totalPages > 1 && (
          <div className="px-5 py-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>
              Page {page} of {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={page <= 1 || ledgerLoading}
                onClick={() => handlePageChange(page - 1)}
                className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronLeft size={14} />
              </button>
              <button
                type="button"
                disabled={page >= totalPages || ledgerLoading}
                onClick={() => handlePageChange(page + 1)}
                className="p-1.5 rounded-lg border border-gray-200 disabled:opacity-40 cursor-pointer"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default UserCreditPoints;
