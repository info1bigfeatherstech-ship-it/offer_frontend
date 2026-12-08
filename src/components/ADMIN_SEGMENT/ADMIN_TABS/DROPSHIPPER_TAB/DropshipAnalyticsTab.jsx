import React, { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import { Loader2, RefreshCw } from "lucide-react";
import { getDropshipperAnalytics } from "../../../../SERVICES/adminDropshipperApi";
import { SearchRow } from "./dropshipperUi";
import { apiErrorMessage, formatDateTime, formatInr } from "./dropshipperFormat";

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-2xl border border-gray-200/80 bg-white px-4 py-3 shadow-sm">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{label}</p>
      <p className="mt-1 text-xl font-bold text-gray-900">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-gray-500">{hint}</p> : null}
    </div>
  );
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-gray-900">Dropship analytics</h2>
          <p className="mt-0.5 text-xs text-gray-500">
            Per-partner orders and sales for <span className="font-mono">storefront=dropship</span>.{" "}
            Range: {rangeLabel}
          </p>
        </div>
        <button
          type="button"
          onClick={load}
          disabled={loading}
          className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
        >
          <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
          Refresh
        </button>
      </div>

      <SearchRow
        value={searchInput}
        onChange={setSearchInput}
        onSubmit={() => {
          setSearch(searchInput.trim());
        }}
        onClear={() => {
          setSearchInput("");
          setSearch("");
        }}
        placeholder="Filter partners by name, email, or phone…"
      />

      <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-gray-200/80 bg-white p-4 shadow-sm">
        <label className="text-xs text-gray-600">
          From
          <input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 block rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm"
          />
        </label>
        <label className="text-xs text-gray-600">
          To
          <input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 block rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm"
          />
        </label>
        {(from || to) && (
          <button
            type="button"
            onClick={() => {
              setFrom("");
              setTo("");
            }}
            className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-600"
          >
            Clear dates
          </button>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Partners" value={summary?.partnerCount ?? "—"} />
        <StatCard label="Total orders" value={summary?.totalOrders ?? "—"} />
        <StatCard label="Pending" value={summary?.pendingOrders ?? "—"} />
        <StatCard label="Delivered" value={summary?.deliveredOrders ?? "—"} />
        <StatCard
          label="Total sales"
          value={summary ? formatInr(summary.totalSalesInr) : "—"}
          hint="Excludes cancelled / payment-failed"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-gray-200/80 bg-white shadow-sm">
        {loading ? (
          <div className="flex items-center justify-center gap-2 py-16 text-sm text-gray-500">
            <Loader2 size={18} className="animate-spin" />
            Loading analytics…
          </div>
        ) : partners.length === 0 ? (
          <p className="py-16 text-center text-sm text-gray-500">
            No dropship orders found for this filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="border-b border-gray-100 bg-gray-50/80 text-[11px] uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3 font-semibold">Dropshipper</th>
                  <th className="px-4 py-3 font-semibold">Orders</th>
                  <th className="px-4 py-3 font-semibold">Pending</th>
                  <th className="px-4 py-3 font-semibold">Delivered</th>
                  <th className="px-4 py-3 font-semibold">Cancelled</th>
                  <th className="px-4 py-3 font-semibold">Sales</th>
                  <th className="px-4 py-3 font-semibold">Last order</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {partners.map((row) => (
                  <tr key={row.dropshipperId || row.displayName} className="hover:bg-amber-50/30">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-gray-900">{row.displayName}</p>
                      <p className="text-[11px] text-gray-500">
                        {[row.email, row.phone].filter(Boolean).join(" · ") || "—"}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-medium text-gray-800">{row.totalOrders}</td>
                    <td className="px-4 py-3 text-amber-700">{row.pendingOrders}</td>
                    <td className="px-4 py-3 text-emerald-700">{row.deliveredOrders}</td>
                    <td className="px-4 py-3 text-slate-500">{row.cancelledOrders}</td>
                    <td className="px-4 py-3 font-semibold text-gray-900">
                      {formatInr(row.totalSalesInr)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-500">
                      {row.lastOrderAt ? formatDateTime(row.lastOrderAt) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
