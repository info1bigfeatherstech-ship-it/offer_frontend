import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Loader2,
  RefreshCw,
  Package,
  ShoppingBag,
  Users,
  IndianRupee,
  Clock,
  CheckCircle2,
  Truck,
  XCircle,
  CalendarRange,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { partnerDashboardService } from "../services/partnerDashboardService";
import { formatCurrency, formatDate } from "../utils/formatters";

function toInputDate(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function daysAgoInput(n) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - n);
  return toInputDate(d);
}

function monthStartInput() {
  const d = new Date();
  return toInputDate(new Date(d.getFullYear(), d.getMonth(), 1));
}

function KpiCard({ label, value, hint, icon: Icon, tone = "slate" }) {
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
    rose: {
      wrap: "border-rose-200/80 bg-gradient-to-br from-rose-50/90 to-white",
      icon: "bg-rose-100 text-rose-700",
      value: "text-rose-950",
    },
  };
  const t = tones[tone] || tones.slate;
  return (
    <div className={`rounded-2xl border px-4 py-4 shadow-sm ${t.wrap}`}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-500">
          {label}
        </p>
        {Icon ? (
          <span
            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${t.icon}`}
          >
            <Icon size={15} />
          </span>
        ) : null}
      </div>
      <p className={`mt-2 text-2xl font-black tracking-tight ${t.value}`}>{value}</p>
      {hint ? <p className="mt-1 text-[11px] leading-snug text-slate-500">{hint}</p> : null}
    </div>
  );
}

function FunnelRow({ label, value, total, color, icon: Icon }) {
  const pct = total > 0 ? Math.round((Number(value) / total) * 100) : 0;
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="inline-flex items-center gap-2 font-medium text-slate-700">
          {Icon ? <Icon className="h-3.5 w-3.5 text-slate-400" /> : null}
          {label}
        </span>
        <span className="tabular-nums text-slate-900">
          <span className="font-bold">{value ?? 0}</span>
          <span className="ml-1.5 text-xs text-slate-400">{pct}%</span>
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </div>
    </div>
  );
}

export function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [applied, setApplied] = useState({ from: "", to: "" });

  const load = useCallback(async (range) => {
    const nextFrom = range?.from ?? "";
    const nextTo = range?.to ?? "";

    if (nextFrom && nextTo && nextFrom > nextTo) {
      setError("“From” date must be on or before “To” date.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const params = {};
      if (nextFrom) params.from = nextFrom;
      if (nextTo) params.to = nextTo;
      const data = await partnerDashboardService.getAnalytics(params);
      setStats(data?.stats || null);
      setApplied({ from: nextFrom, to: nextTo });
    } catch (err) {
      setStats(null);
      setError(err?.message || "Could not load analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load({ from: "", to: "" });
  }, [load]);

  const applyRange = (nextFrom, nextTo) => {
    setFrom(nextFrom);
    setTo(nextTo);
    load({ from: nextFrom, to: nextTo });
  };

  const totalOrders = Number(stats?.totalOrders) || 0;
  const avgOrderValue = useMemo(() => {
    if (!stats || !totalOrders) return null;
    return Number(stats.totalSalesInr || 0) / totalOrders;
  }, [stats, totalOrders]);

  const rangeLabel = useMemo(() => {
    if (!applied.from && !applied.to) return "All time";
    const a = applied.from ? formatDate(applied.from) : "…";
    const b = applied.to ? formatDate(applied.to) : "…";
    return `${a} → ${b}`;
  }, [applied]);

  const presets = [
    { id: "7d", label: "7 days", from: daysAgoInput(6), to: toInputDate(new Date()) },
    { id: "30d", label: "30 days", from: daysAgoInput(29), to: toInputDate(new Date()) },
    { id: "month", label: "This month", from: monthStartInput(), to: toInputDate(new Date()) },
    { id: "all", label: "All time", from: "", to: "" },
  ];

  const activePreset = presets.find(
    (p) => p.from === applied.from && p.to === applied.to
  )?.id;

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-slate-800/10 bg-[#0B1220] px-5 py-5 text-white shadow-sm sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-[#f7a221]">
              <TrendingUp className="h-3 w-3" />
              Performance
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight">My analytics</h1>
            <p className="mt-1 max-w-xl text-sm text-slate-300">
              Orders, sales, customers, and catalog reach for your dropship account.
            </p>
          </div>
          <button
            type="button"
            onClick={() => load({ from: applied.from, to: applied.to })}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/15 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-slate-700">
            <CalendarRange className="h-4 w-4 text-slate-500" />
            <span className="text-sm font-semibold">Date range</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
              {rangeLabel}
            </span>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={loading}
              onClick={() => applyRange(p.from, p.to)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold disabled:opacity-50 ${
                activePreset === p.id
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <label className="block text-xs font-medium text-slate-600">
            From
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
            />
          </label>
          <label className="block text-xs font-medium text-slate-600">
            To
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1.5 block w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-slate-400 focus:bg-white"
            />
          </label>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => load({ from, to })}
              disabled={loading}
              className="inline-flex h-[42px] flex-1 items-center justify-center rounded-xl bg-slate-900 px-5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50 sm:flex-none"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Apply"}
            </button>
            {(from || to || applied.from || applied.to) && (
              <button
                type="button"
                disabled={loading}
                onClick={() => applyRange("", "")}
                className="inline-flex h-[42px] items-center justify-center rounded-xl border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {loading && !stats ? (
        <div className="flex items-center justify-center gap-2 py-20 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading analytics…
        </div>
      ) : stats ? (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <KpiCard
              label="Total orders"
              value={stats.totalOrders ?? 0}
              hint="All statuses in range"
              icon={ShoppingBag}
              tone="blue"
            />
            <KpiCard
              label="Total sales"
              value={formatCurrency(stats.totalSalesInr)}
              hint={
                avgOrderValue != null
                  ? `Avg order ${formatCurrency(avgOrderValue)}`
                  : "Excludes cancelled / failed"
              }
              icon={IndianRupee}
              tone="emerald"
            />
            <KpiCard
              label="Customers"
              value={stats.customerCount ?? 0}
              hint="All-time unique customers"
              icon={Users}
              tone="amber"
            />
            <KpiCard
              label="Listed products"
              value={stats.listedProducts ?? 0}
              hint="Active in dropship catalog"
              icon={Package}
              tone="slate"
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Order pipeline</p>
                  <p className="text-xs text-slate-500">Share of total orders by status</p>
                </div>
              </div>
              <div className="mt-5 space-y-4">
                <FunnelRow
                  label="Pending"
                  value={stats.pendingOrders}
                  total={totalOrders}
                  color="bg-amber-400"
                  icon={Clock}
                />
                <FunnelRow
                  label="Confirmed"
                  value={stats.confirmedOrders}
                  total={totalOrders}
                  color="bg-sky-500"
                  icon={CheckCircle2}
                />
                <FunnelRow
                  label="Shipped"
                  value={stats.shippedOrders}
                  total={totalOrders}
                  color="bg-indigo-500"
                  icon={Truck}
                />
                <FunnelRow
                  label="Delivered"
                  value={stats.deliveredOrders}
                  total={totalOrders}
                  color="bg-emerald-500"
                  icon={CheckCircle2}
                />
                <FunnelRow
                  label="Cancelled"
                  value={stats.cancelledOrders}
                  total={totalOrders}
                  color="bg-rose-400"
                  icon={XCircle}
                />
              </div>
            </div>

            <div className="space-y-4 lg:col-span-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-sm font-semibold text-slate-900">Activity window</p>
                <dl className="mt-4 space-y-3 text-sm">
                  <div className="flex justify-between gap-3 border-b border-slate-100 pb-3">
                    <dt className="text-slate-500">First order</dt>
                    <dd className="font-medium text-slate-900">
                      {stats.firstOrderAt ? formatDate(stats.firstOrderAt) : "—"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-slate-500">Last order</dt>
                    <dd className="font-medium text-slate-900">
                      {stats.lastOrderAt ? formatDate(stats.lastOrderAt) : "—"}
                    </dd>
                  </div>
                </dl>
              </div>

              <Link
                to="/dropshipper/customers"
                className="group flex items-center justify-between rounded-2xl border border-amber-200 bg-gradient-to-br from-amber-50 to-white p-5 shadow-sm transition hover:border-amber-300"
              >
                <div>
                  <p className="text-sm font-semibold text-amber-950">View customers</p>
                  <p className="mt-1 text-xs text-amber-800/80">
                    {stats.customerCount ?? 0} saved — open CRM for details &amp; reorders
                  </p>
                </div>
                <ArrowRight className="h-4 w-4 text-amber-700 transition group-hover:translate-x-0.5" />
              </Link>

              <Link
                to="/dropshipper/orders"
                className="group flex items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
              >
                <div>
                  <p className="text-sm font-semibold text-slate-900">View orders</p>
                  <p className="mt-1 text-xs text-slate-500">Open fulfillment list</p>
                </div>
                <ArrowRight className="h-4 w-4 text-slate-400 transition group-hover:translate-x-0.5" />
              </Link>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}

export default AnalyticsPage;
