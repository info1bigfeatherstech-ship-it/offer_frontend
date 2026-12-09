import React, { useCallback, useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
  Loader2,
  RefreshCw,
  X,
  Package,
  Truck,
  CheckCircle2,
  Clock,
  XCircle,
  IndianRupee,
} from "lucide-react";
import { getDropshipperPartnerDetail } from "../../../../SERVICES/adminDropshipperApi";
import { ListPager, StatusPill } from "./dropshipperUi";
import {
  apiErrorMessage,
  formatDateTime,
  formatInr,
  labelize,
} from "./dropshipperFormat";

const ORDER_STATUS_TABS = [
  { id: "all", label: "All" },
  { id: "pending", label: "Pending" },
  { id: "confirmed", label: "Confirmed" },
  { id: "shipped", label: "Shipped" },
  { id: "delivered", label: "Delivered" },
  { id: "cancelled", label: "Cancelled" },
];

function StatCard({ label, value, icon: Icon, tone = "slate" }) {
  const tones = {
    slate: "border-slate-200 bg-white text-slate-900",
    amber: "border-amber-200 bg-amber-50/80 text-amber-950",
    emerald: "border-emerald-200 bg-emerald-50/80 text-emerald-950",
    blue: "border-blue-200 bg-blue-50/80 text-blue-950",
    rose: "border-rose-200 bg-rose-50/80 text-rose-950",
  };
  return (
    <div className={`rounded-2xl border px-4 py-3 shadow-sm ${tones[tone] || tones.slate}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase tracking-wide opacity-60">{label}</p>
        {Icon ? <Icon size={15} className="opacity-50" /> : null}
      </div>
      <p className="mt-1 text-xl font-bold">{value}</p>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-gray-400">{label}</p>
      <div className="mt-1 break-words text-sm text-gray-800">{children || "—"}</div>
    </div>
  );
}

/**
 * Full-screen style panel for one dropshipper: profile, analytics, order history.
 * Read-only — does not mutate partner/orders.
 */
export default function DropshipperPartnerDetail({ dropshipperId, onClose }) {
  const [loading, setLoading] = useState(true);
  const [partner, setPartner] = useState(null);
  const [stats, setStats] = useState(null);
  const [orders, setOrders] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [orderStatus, setOrderStatus] = useState("all");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    if (!dropshipperId) return;
    setLoading(true);
    try {
      const params = { page, limit: 20 };
      if (orderStatus !== "all") params.orderStatus = orderStatus;
      if (from) params.from = from;
      if (to) params.to = to;
      if (search) params.q = search;
      const res = await getDropshipperPartnerDetail(dropshipperId, params);
      const data = res?.data || {};
      setPartner(data.partner || null);
      setStats(data.stats || null);
      setOrders(Array.isArray(data.orders) ? data.orders : []);
      setPagination(
        data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 }
      );
    } catch (err) {
      setPartner(null);
      setStats(null);
      setOrders([]);
      toast.error(apiErrorMessage(err, "Could not load dropshipper detail"));
    } finally {
      setLoading(false);
    }
  }, [dropshipperId, from, orderStatus, page, search, to]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const title =
    partner?.displayName ||
    partner?.businessName ||
    partner?.fullName ||
    "Dropshipper";

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-black/60 p-2 sm:p-4"
      onClick={() => onClose?.()}
      role="dialog"
      aria-modal="true"
      aria-label={`${title} analytics`}
    >
      <div
        className="my-0 flex h-full w-full max-w-6xl flex-col overflow-hidden rounded-2xl bg-gray-50 shadow-2xl sm:my-2 sm:h-[min(94vh,920px)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex shrink-0 items-start justify-between gap-3 border-b border-gray-200 bg-white px-5 py-4">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-700">
              Dropshipper analytics
            </p>
            <h3 className="truncate text-xl font-bold text-gray-900">{title}</h3>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-gray-500">
              {partner?.email ? <span>{partner.email}</span> : null}
              {partner?.phone ? <span>· {partner.phone}</span> : null}
              {partner?.status ? (
                <StatusPill status={partner.status}>{labelize(partner.status)}</StatusPill>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={load}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3 py-2 text-xs font-bold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
            >
              <RefreshCw size={14} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
            <button
              type="button"
              onClick={() => onClose?.()}
              className="rounded-lg p-2 text-gray-400 hover:bg-gray-100"
              aria-label="Close"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {loading && !partner ? (
            <div className="flex items-center justify-center gap-2 py-24 text-sm text-gray-500">
              <Loader2 size={18} className="animate-spin" />
              Loading partner detail…
            </div>
          ) : !partner ? (
            <p className="py-16 text-center text-sm text-gray-500">
              Partner not found or failed to load.
            </p>
          ) : (
            <>
              {/* Stats */}
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4 xl:grid-cols-7">
                <StatCard
                  label="Total orders"
                  value={stats?.totalOrders ?? 0}
                  icon={Package}
                />
                <StatCard
                  label="Pending"
                  value={stats?.pendingOrders ?? 0}
                  icon={Clock}
                  tone="amber"
                />
                <StatCard
                  label="Confirmed"
                  value={stats?.confirmedOrders ?? 0}
                  icon={CheckCircle2}
                  tone="blue"
                />
                <StatCard
                  label="Shipped"
                  value={stats?.shippedOrders ?? 0}
                  icon={Truck}
                  tone="blue"
                />
                <StatCard
                  label="Delivered"
                  value={stats?.deliveredOrders ?? 0}
                  icon={CheckCircle2}
                  tone="emerald"
                />
                <StatCard
                  label="Cancelled"
                  value={stats?.cancelledOrders ?? 0}
                  icon={XCircle}
                  tone="rose"
                />
                <StatCard
                  label="Total sales"
                  value={formatInr(stats?.totalSalesInr)}
                  icon={IndianRupee}
                  tone="emerald"
                />
              </div>

              <div className="grid gap-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
                <Field label="Business">{partner.businessName}</Field>
                <Field label="Full name">{partner.fullName}</Field>
                <Field label="WhatsApp">{partner.whatsappNumber}</Field>
                <Field label="Category">{partner.productCategory}</Field>
                <Field label="Selling from">{partner.sellingPlaceFrom}</Field>
                <Field label="Selling zone">{partner.sellingZoneCity}</Field>
                <Field label="First order">{formatDateTime(stats?.firstOrderAt)}</Field>
                <Field label="Last order">{formatDateTime(stats?.lastOrderAt)}</Field>
                <Field label="Subscription ends">
                  {formatDateTime(partner.subscriptionExpiresAt)}
                </Field>
                <Field label="Account created">{formatDateTime(partner.createdAt)}</Field>
                <Field label="Business address">{partner.businessAddress}</Field>
                <Field label="Delivery address">{partner.deliveryAddress}</Field>
              </div>

              {/* Filters */}
              <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
                <div className="flex flex-wrap items-end gap-3">
                  <label className="text-xs text-gray-600">
                    From
                    <input
                      type="date"
                      value={from}
                      onChange={(e) => {
                        setPage(1);
                        setFrom(e.target.value);
                      }}
                      className="mt-1 block rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="text-xs text-gray-600">
                    To
                    <input
                      type="date"
                      value={to}
                      onChange={(e) => {
                        setPage(1);
                        setTo(e.target.value);
                      }}
                      className="mt-1 block rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm"
                    />
                  </label>
                  <div className="flex min-w-[200px] flex-1 gap-2">
                    <input
                      type="text"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          setPage(1);
                          setSearch(searchInput.trim());
                        }
                      }}
                      placeholder="Search order ID, phone, ref…"
                      className="w-full rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setPage(1);
                        setSearch(searchInput.trim());
                      }}
                      className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-bold text-white"
                    >
                      Search
                    </button>
                  </div>
                  {(from || to || search) && (
                    <button
                      type="button"
                      onClick={() => {
                        setFrom("");
                        setTo("");
                        setSearch("");
                        setSearchInput("");
                        setPage(1);
                      }}
                      className="rounded-lg border border-gray-200 px-3 py-2 text-xs font-bold text-gray-600"
                    >
                      Clear filters
                    </button>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {ORDER_STATUS_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => {
                        setOrderStatus(tab.id);
                        setPage(1);
                      }}
                      className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                        orderStatus === tab.id
                          ? "border-blue-200 bg-blue-50 text-blue-700"
                          : "border-gray-200 bg-white text-gray-600"
                      }`}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Orders table */}
              <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm">
                <div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
                  <h4 className="text-sm font-bold uppercase tracking-wider text-gray-800">
                    Orders ({pagination.total ?? 0})
                  </h4>
                  {loading ? (
                    <span className="inline-flex items-center gap-1 text-xs text-gray-400">
                      <Loader2 size={12} className="animate-spin" /> Updating…
                    </span>
                  ) : null}
                </div>
                <div className="overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="border-b border-gray-100 bg-gray-50/80 text-[11px] uppercase tracking-wide text-gray-500">
                      <tr>
                        <th className="px-4 py-3 font-semibold">Order</th>
                        <th className="px-4 py-3 font-semibold">Date</th>
                        <th className="px-4 py-3 font-semibold">Customer</th>
                        <th className="px-4 py-3 font-semibold">Status</th>
                        <th className="px-4 py-3 font-semibold">Payment</th>
                        <th className="px-4 py-3 font-semibold">AWB</th>
                        <th className="px-4 py-3 font-semibold">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50">
                      {orders.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-4 py-12 text-center text-sm text-gray-500"
                          >
                            No orders for this filter.
                          </td>
                        </tr>
                      ) : (
                        orders.map((order) => (
                          <tr key={order.orderId} className="hover:bg-amber-50/30">
                            <td className="px-4 py-3">
                              <p className="font-mono text-xs font-semibold text-blue-700">
                                {order.orderId}
                              </p>
                              {order.dropshipMeta?.ref ? (
                                <p className="text-[11px] text-gray-400">
                                  Ref: {order.dropshipMeta.ref}
                                </p>
                              ) : null}
                            </td>
                            <td className="px-4 py-3 whitespace-nowrap text-xs text-gray-600">
                              {formatDateTime(order.createdAt)}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-medium text-gray-900">
                                {order.dropshipMeta?.customerName ||
                                  order.addressSnapshot?.fullName ||
                                  "—"}
                              </p>
                              <p className="text-[11px] text-gray-500">
                                {order.dropshipMeta?.customerPhone ||
                                  order.addressSnapshot?.phone ||
                                  "—"}
                              </p>
                            </td>
                            <td className="px-4 py-3">
                              <StatusPill status={order.orderStatus}>
                                {labelize(order.orderStatus)}
                              </StatusPill>
                            </td>
                            <td className="px-4 py-3">
                              <StatusPill status={order.paymentStatus}>
                                {labelize(order.paymentStatus)}
                              </StatusPill>
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-gray-600">
                              {order.shipmentInfo?.awbCode ||
                                order.shipmentInfo?.trackingNumber ||
                                "—"}
                            </td>
                            <td className="px-4 py-3 font-semibold text-gray-900">
                              {formatInr(order.totalAmount)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                {(pagination.totalPages || 1) > 1 ? (
                  <ListPager
                    page={page}
                    totalPages={pagination.totalPages}
                    total={pagination.total}
                    disabled={loading}
                    onChange={setPage}
                  />
                ) : null}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
