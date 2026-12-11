import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loader2, RefreshCw, User, Calendar, Building2, CreditCard } from "lucide-react";
import { partnerDashboardService } from "../services/partnerDashboardService";
import { formatCurrency, formatDate } from "../utils/formatters";

function durationLabel(months) {
  const m = Number(months);
  if (!Number.isFinite(m) || m <= 0) return "—";
  if (m % 12 === 0) {
    const y = m / 12;
    return y === 1 ? "1 year" : `${y} years`;
  }
  return m === 1 ? "1 month" : `${m} months`;
}

function Field({ label, children }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <div className="mt-1 break-words text-sm text-slate-800">{children || "—"}</div>
    </div>
  );
}

export function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [profile, setProfile] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const data = await partnerDashboardService.getProfile();
      setProfile(data?.profile || null);
    } catch (err) {
      setProfile(null);
      setError(err?.message || "Could not load profile");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  if (loading && !profile) {
    return (
      <div className="flex items-center justify-center gap-2 py-24 text-sm text-slate-500">
        <Loader2 className="h-4 w-4 animate-spin" />
        Loading profile…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">My profile</h1>
          <p className="mt-1 text-sm text-slate-500">
            Subscription, business details, and renewal history.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            to="/dropshipper/renew"
            className="rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Renew subscription
          </Link>
          <button
            type="button"
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      {profile ? (
        <>
          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3 sm:col-span-2">
              <div className="flex items-center gap-2 text-slate-900">
                <User className="h-4 w-4 opacity-60" />
                <p className="text-sm font-semibold">{profile.fullName || "—"}</p>
              </div>
              <p className="mt-1 text-xs text-slate-500">{profile.email}</p>
              <p className="text-xs text-slate-500">{profile.phone}</p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <p className="text-[11px] font-semibold uppercase text-slate-400">Status</p>
              <p className="mt-1 text-sm font-bold capitalize text-slate-900">
                {profile.status || "—"}
                {profile.subscriptionActive ? (
                  <span className="ml-2 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                    Active sub
                  </span>
                ) : (
                  <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                    Inactive
                  </span>
                )}
              </p>
            </div>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-3">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                Subscription
              </div>
              <p className="mt-1 text-xs text-slate-600">
                Started {formatDate(profile.subscriptionStartedAt)}
              </p>
              <p className="text-sm font-semibold text-slate-900">
                Expires {formatDate(profile.subscriptionExpiresAt)}
              </p>
            </div>
          </div>

          <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
            <div className="sm:col-span-2 lg:col-span-3 flex items-center gap-2 text-sm font-semibold text-slate-900">
              <Building2 className="h-4 w-4 opacity-60" />
              Business details
            </div>
            <Field label="Business name">{profile.businessName}</Field>
            <Field label="WhatsApp">{profile.whatsappNumber}</Field>
            <Field label="Category">{profile.productCategory}</Field>
            <Field label="Selling from">{profile.sellingPlaceFrom}</Field>
            <Field label="Selling zone">{profile.sellingZoneCity}</Field>
            <Field label="Have shop">{profile.haveShop ? "Yes" : "No"}</Field>
            <Field label="Business address">{profile.businessAddress}</Field>
            <Field label="Delivery address">{profile.deliveryAddress}</Field>
            <Field label="Permanent address">{profile.permanentAddress}</Field>
            <Field label="Account created">{formatDate(profile.createdAt)}</Field>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                  <CreditCard className="h-4 w-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-slate-900">Payment history</p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Joining fee + renewals via Razorpay (newest first).
                  </p>
                </div>
              </div>
              <Link
                to="/dropshipper/renew"
                className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Renew again
              </Link>
            </div>
            {(() => {
              const rows = Array.isArray(profile.paymentHistory)
                ? profile.paymentHistory
                : Array.isArray(profile.renewals)
                  ? profile.renewals
                  : [];
              if (!rows.length) {
                return (
                  <p className="mt-4 rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-sm text-slate-500">
                    No subscription payments recorded yet. Your first renewal will appear here.
                  </p>
                );
              }
              return (
                <div className="mt-4 overflow-x-auto">
                  <table className="min-w-full text-left text-sm">
                    <thead className="border-b border-slate-100 text-[11px] uppercase tracking-wide text-slate-400">
                      <tr>
                        <th className="pb-2 pr-4 font-semibold">Type</th>
                        <th className="pb-2 pr-4 font-semibold">Paid at</th>
                        <th className="pb-2 pr-4 font-semibold">Amount</th>
                        <th className="pb-2 pr-4 font-semibold">Duration</th>
                        <th className="pb-2 pr-4 font-semibold">Previous expiry</th>
                        <th className="pb-2 pr-4 font-semibold">Valid until</th>
                        <th className="pb-2 font-semibold">Payment ID</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((r, idx) => (
                        <tr key={`${r.type || "pay"}-${r.razorpayPaymentId || r.paidAt || idx}`}>
                          <td className="py-2.5 pr-4">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                                r.type === "joining"
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-sky-50 text-sky-800"
                              }`}
                            >
                              {r.label || (r.type === "joining" ? "Joining fee" : "Renewal")}
                            </span>
                          </td>
                          <td className="py-2.5 pr-4 text-slate-700">{formatDate(r.paidAt)}</td>
                          <td className="py-2.5 pr-4 font-medium text-slate-900">
                            {r.amountInr != null ? formatCurrency(r.amountInr) : "—"}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600">
                            {durationLabel(r.durationMonths)}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-700">
                            {formatDate(r.previousExpiresAt)}
                          </td>
                          <td className="py-2.5 pr-4 font-medium text-slate-900">
                            {formatDate(r.nextExpiresAt)}
                          </td>
                          <td className="py-2.5 font-mono text-[11px] text-slate-500">
                            {r.razorpayPaymentId || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </div>
        </>
      ) : null}
    </div>
  );
}

export default ProfilePage;
