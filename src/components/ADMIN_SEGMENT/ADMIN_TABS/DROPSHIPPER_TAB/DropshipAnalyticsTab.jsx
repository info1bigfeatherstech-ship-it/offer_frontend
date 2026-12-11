import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import {
  Loader2,
  RefreshCw,
  Search,
  Users,
  Package,
  Clock,
  CheckCircle2,
  IndianRupee,
  CalendarRange,
  ChevronRight,
} from "lucide-react";
import { getDropshipperAnalytics } from "../../../../SERVICES/adminDropshipperApi";
import {
  apiErrorMessage,
  formatDateTime,
  formatInr,
  partnerDisplayName,
} from "./dropshipperFormat";
import DropshipperPartnerDetail from "./DropshipperPartnerDetail";

function StatCard({ label, value, hint, icon: Icon, tone = "slate" }) {
  const tones = {
    slate: {
      wrap: "border-slate-200/90 bg-gradient-to-br from-white to-slate-50",
      icon: "bg-slate-100 text-slate-600",
      value: "text-slate-900",
    },
    amber: {
      wrap: "border-amber-200/80 bg-gradient-to-br from-amber-50/90 to-white",
      icon: "bg-amber-100 text-amber-700",
      value: "text-amber-950",
    },
    blue: {
      wrap: "border-sky-200/80 bg-gradient-to-br from-sky-50/90 to-white",
      icon: "bg-sky-100 text-sky-700",
      value: "text-sky-950",
    },
    emerald: {
      wrap: "border-emerald-200/80 bg-gradient-to-br from-emerald-50/90 to-white",
      icon: "bg-emerald-100 text-emerald-700",
      value: "text-emerald-950",
    },
  };
  const t = tones[tone] || tones.slate;

  return (
    <div className={`rounded-2xl border px-4 py-3.5 shadow-sm ${t.wrap}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-gray-500">
          {label}
        </p>
        {Icon ? (
          <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg ${t.icon}`}>
            <Icon size={14} />
          </span>
        ) : null}
      </div>
      <p className={`mt-2 text-2xl font-black tracking-tight ${t.value}`}>{value}</p>
      {hint ? <p className="mt-1 text-[10px] leading-snug text-gray-500">{hint}</p> : null}
    </div>
  );
}

function partnerInitials(name) {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ""}${parts[1][0] || ""}`.toUpperCase();
}

export default function DropshipAnalyticsTab() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [loading, setLoading] = useState(true);
  const [summary, setSummary] = useState(null);
  const [partners, setPartners] = useState([]);
  const [dateRange, setDateRange] = useState(null);
  const [detailId, setDetailId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.q = search;
      if (from) params.from = from;
      if (to) params.to = to;
      const res = await getDropshipperAnalytics(params);
      const data = res?.data || {};
      setSummary(data.summary || null);
      setPartners(Array.isArray(data.partners) ? data.partners : []);
      setDateRange(data.dateRange || null);
    } catch (err) {
      setSummary(null);
      setPartners([]);
      toast.error(apiErrorMessage(err, "Could not load dropship analytics"));
    } finally {
      setLoading(false);
    }
  }, [from, search, to]);

  useEffect(() => {
    load();
  }, [load]);

  const rangeLabel = useMemo(() => {
    if (!dateRange?.from && !dateRange?.to) return "All time";
    const a = dateRange.from ? formatDateTime(dateRange.from) : "…";
    const b = dateRange.to ? formatDateTime(dateRange.to) : "…";
    return `${a} → ${b}`;
  }, [dateRange]);

  const hasFilters = Boolean(search || from || to);

  const applySearch = () => setSearch(searchInput.trim());

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setFrom("");
    setTo("");
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-xl font-black tracking-tight text-gray-900">
              Dropship analytics
            </h2>
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
              <CalendarRange size={11} />
              {rangeLabel}
            </span>
          </div>
          <p className="mt-1 max-w-2xl text-xs text-gray-500">
            Partner-wise orders &amp; sales for dropship storefront. Click a row for full
            order history, statuses, and dates.
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-bold text-gray-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-900 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      {/* Unified filters */}
      <div className="rounded-2xl border border-gray-200/90 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
          <label className="min-w-0 flex-1 text-[11px] font-bold uppercase tracking-wide text-gray-400">
            Search partners
            <div className="relative mt-1.5">
              <Search
                size={14}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applySearch();
                }}
                placeholder="Name, email, or phone…"
                className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pl-9 pr-3 text-sm text-gray-900 outline-none transition focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-400/20"
              />
            </div>
          </label>

          <label className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
            From
            <input
              type="date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1.5 block w-full min-w-[150px] rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none transition focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-400/20 lg:w-[150px]"
            />
          </label>

          <label className="text-[11px] font-bold uppercase tracking-wide text-gray-400">
            To
            <input
              type="date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1.5 block w-full min-w-[150px] rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 text-sm outline-none transition focus:border-amber-400 focus:bg-white focus:ring-2 focus:ring-amber-400/20 lg:w-[150px]"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={applySearch}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-gray-900 px-4 py-2.5 text-xs font-bold text-white transition hover:bg-black lg:flex-none"
            >
              <Search size={13} />
              Search
            </button>
            {hasFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="rounded-xl border border-gray-200 px-3.5 py-2.5 text-xs font-bold text-gray-600 hover:bg-gray-50"
              >
                Clear
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-5">
        <StatCard
          label="Partners"
          value={summary?.partnerCount ?? "—"}
          icon={Users}
          tone="slate"
        />
        <StatCard
          label="Total orders"
          value={summary?.totalOrders ?? "—"}
          icon={Package}
          tone="blue"
        />
        <StatCard
          label="Pending"
          value={summary?.pendingOrders ?? "—"}
          icon={Clock}
          tone="amber"
        />
        <StatCard
          label="Delivered"
          value={summary?.deliveredOrders ?? "—"}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          label="Total sales"
          value={summary ? formatInr(summary.totalSalesInr) : "—"}
          hint="Excludes cancelled / payment-failed"
          icon={IndianRupee}
          tone="emerald"
        />
      </div>

      {/* Partners table */}
      <div className="overflow-hidden rounded-2xl border border-gray-200/90 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
          <div>
            <h3 className="text-sm font-bold text-gray-900">Partners</h3>
            <p className="text-[11px] text-gray-500">
              {loading ? "Updating…" : `${partners.length} shown`}
            </p>
          </div>
        </div>

        {loading && partners.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-20 text-sm text-gray-500">
            <Loader2 size={18} className="animate-spin text-amber-500" />
            Loading analytics…
          </div>
        ) : partners.length === 0 ? (
          <div className="px-4 py-16 text-center">
            <p className="text-sm font-semibold text-gray-700">No partners found</p>
            <p className="mt-1 text-xs text-gray-500">
              Try clearing filters or widening the date range.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-gray-100 bg-slate-50/90 text-[10px] uppercase tracking-[0.12em] text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-bold">Dropshipper</th>
                  <th className="px-4 py-3 font-bold">Orders</th>
                  <th className="px-4 py-3 font-bold">Pending</th>
                  <th className="px-4 py-3 font-bold">Delivered</th>
                  <th className="px-4 py-3 font-bold">Cancelled</th>
                  <th className="px-4 py-3 font-bold">Sales</th>
                  <th className="px-4 py-3 font-bold">Last order</th>
                  <th className="px-4 py-3 font-bold text-right"> </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {partners.map((row) => {
                  const name = partnerDisplayName(row, row.displayName || "Partner");
                  return (
                  <tr
                    key={row.dropshipperId || name}
                    className="group cursor-pointer transition hover:bg-amber-50/40"
                    onClick={() => {
                      if (row.dropshipperId) setDetailId(row.dropshipperId);
                    }}
                  >
                    <td className="px-4 py-3.5">
                      <div className="flex items-center gap-3">
                        <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-[11px] font-black text-amber-900 ring-1 ring-amber-200/60">
                          {partnerInitials(name)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-gray-900">
                            {name}
                          </p>
                          <p className="truncate text-[11px] text-gray-500">
                            {[row.email, row.phone].filter(Boolean).join(" · ") || "—"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-gray-800">
                      {row.totalOrders}
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex min-w-[1.75rem] justify-center rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800">
                        {row.pendingOrders}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex min-w-[1.75rem] justify-center rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-800">
                        {row.deliveredOrders}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-500">{row.cancelledOrders}</td>
                    <td className="px-4 py-3.5 font-bold text-gray-900">
                      {formatInr(row.totalSalesInr)}
                    </td>
                    <td className="px-4 py-3.5 whitespace-nowrap text-xs text-gray-500">
                      {row.lastOrderAt ? formatDateTime(row.lastOrderAt) : "—"}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        disabled={!row.dropshipperId}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (row.dropshipperId) setDetailId(row.dropshipperId);
                        }}
                        className="inline-flex items-center gap-0.5 rounded-lg border border-transparent px-2.5 py-1.5 text-xs font-bold text-amber-800 transition group-hover:border-amber-200 group-hover:bg-amber-50 disabled:opacity-40"
                      >
                        Open
                        <ChevronRight size={14} />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detailId ? (
        <DropshipperPartnerDetail
          dropshipperId={detailId}
          onClose={() => setDetailId(null)}
        />
      ) : null}
    </div>
  );
}
