import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2,
  Clock,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { dropshipperAuthService } from "../services/dropshipperAuthService";
import { getDropshipperUser, setDropshipperSession } from "../lib/api";
import { loadRazorpayScript } from "../utils/razorpay";

function formatDate(value) {
  if (value == null || value === "") return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime()) || d.getTime() === 0) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

/**
 * Subscription renewal via existing Razorpay renew APIs.
 * Works for active (early renew) and expired partners with a valid JWT.
 */
export function RenewPage() {
  const navigate = useNavigate();
  const user = getDropshipperUser();
  const [quote, setQuote] = useState(null);
  const [loadingQuote, setLoadingQuote] = useState(true);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await dropshipperAuthService.renewQuote();
        if (!cancelled) setQuote(data?.quote || null);
      } catch (err) {
        if (!cancelled) setError(err?.message || "Could not load renewal quote");
      } finally {
        if (!cancelled) setLoadingQuote(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const openRazorpayRenewal = (payData) =>
    new Promise(async (resolve, reject) => {
      const ok = await loadRazorpayScript();
      if (!ok || !window.Razorpay) {
        reject(new Error("Could not load Razorpay Checkout script"));
        return;
      }
      const rz = payData?.razorpay || {};
      if (!rz.keyId || !rz.orderId) {
        reject(new Error("Payment order configuration missing from server"));
        return;
      }
      const durationLabel =
        payData?.quote?.subscriptionDurationLabel ||
        (payData?.quote?.subscriptionDurationMonths
          ? `${payData.quote.subscriptionDurationMonths} months`
          : `${payData?.quote?.subscriptionYears || 1} year`);

      const rzp = new window.Razorpay({
        key: rz.keyId,
        amount: rz.amount,
        currency: rz.currency || "INR",
        name: "Offer Wale Baba Dropship",
        description: `Subscription renewal — ${durationLabel}`,
        order_id: rz.orderId,
        prefill: {
          name: user?.fullName || "",
          email: user?.email || "",
          contact: user?.phone || "",
        },
        theme: { color: "#0f172a" },
        handler: async (response) => {
          try {
            const verified = await dropshipperAuthService.renewVerifyPayment({
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            resolve(verified);
          } catch (err) {
            reject(err);
          }
        },
        modal: {
          ondismiss: () => reject(new Error("Payment cancelled")),
        },
      });
      rzp.on("payment.failed", (resp) => {
        reject(new Error(resp?.error?.description || "Payment failed"));
      });
      rzp.open();
    });

  const handlePay = async () => {
    setError("");
    setSuccessMessage("");
    setPaying(true);
    try {
      const payData = await dropshipperAuthService.renewCreatePayment();
      const verified = await openRazorpayRenewal(payData);
      if (verified?.dropshipper) {
        setDropshipperSession({ dropshipper: verified.dropshipper });
      }
      setSuccessMessage(verified?.message || "Subscription renewed successfully.");
      setTimeout(() => navigate("/dropshipper/products", { replace: true }), 900);
    } catch (err) {
      const msg = err?.message || "Renewal payment failed";
      if (msg !== "Payment cancelled") setError(msg);
    } finally {
      setPaying(false);
    }
  };

  const amount = quote?.subscriptionAmountInr;
  const durationLabel =
    quote?.subscriptionDurationLabel ||
    (quote?.subscriptionDurationMonths
      ? `${quote.subscriptionDurationMonths} months`
      : `${quote?.subscriptionYears || 1} year`);

  const hasFutureExpiry =
    quote?.subscriptionExpiresAt &&
    new Date(quote.subscriptionExpiresAt).getTime() > Date.now();
  const isEarlyRenew =
    hasFutureExpiry &&
    quote?.renewsFrom &&
    quote?.subscriptionExpiresAt &&
    new Date(quote.renewsFrom).getTime() >=
      new Date(quote.subscriptionExpiresAt).getTime() - 1000;

  return (
    <div className="mx-auto w-full max-w-lg space-y-5">
      <div className="space-y-2 text-center">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">
          <Clock className="h-3.5 w-3.5" />
          Subscription renewal
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Renew your dropshipper access
        </h1>
        <p className="text-sm text-slate-500">
          Pay the subscription fee to keep catalog, orders, and fulfillment active.
        </p>
      </div>

      {error ? (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
          <div>{error}</div>
        </div>
      ) : null}

      {successMessage ? (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          <div>{successMessage}</div>
        </div>
      ) : null}

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <p className="text-xs font-bold uppercase tracking-wider text-slate-900">
          Renewal quote
        </p>

        {loadingQuote ? (
          <div className="flex items-center justify-center py-8 text-sm text-slate-500">
            <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
            Loading quote…
          </div>
        ) : quote ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Amount</p>
                <p className="font-bold text-slate-900">
                  {amount != null ? `₹${Number(amount).toLocaleString("en-IN")}` : "—"}{" "}
                  <span className="text-xs font-normal text-slate-400">/ {durationLabel}</span>
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-500">Status</p>
                <p className="font-semibold capitalize text-slate-800">
                  {quote.currentStatus || "—"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <p className="text-[11px] font-semibold uppercase text-slate-500">
                  Current expiry
                </p>
                <p className="font-medium text-slate-800">
                  {formatDate(quote.subscriptionExpiresAt)}
                </p>
              </div>
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-3 text-white">
                <p className="text-[11px] font-semibold uppercase text-slate-300">After payment</p>
                <p className="font-bold">Valid until {formatDate(quote.nextExpiresAt)}</p>
              </div>
            </div>

            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-xs text-slate-500">Renewal extends from</p>
                <p className="text-sm font-semibold text-slate-900">
                  {formatDate(quote.renewsFrom)}
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600">
                <ShieldCheck className="h-3.5 w-3.5" />
                Razorpay Secure
              </span>
            </div>

            {hasFutureExpiry ? (
              <div className="rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-3 text-sm text-sky-950">
                <p className="font-semibold">You keep your remaining time</p>
                <p className="mt-1 text-xs leading-relaxed text-sky-900/90">
                  Paying now does <span className="font-semibold">not</span> restart your plan
                  from today. It extends from{" "}
                  <span className="font-semibold">{formatDate(quote.renewsFrom)}</span>
                  {isEarlyRenew ? " (your current expiry)" : ""}. After payment you stay valid
                  until{" "}
                  <span className="font-semibold">{formatDate(quote.nextExpiresAt)}</span>.
                </p>
              </div>
            ) : (
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-950">
                <p className="font-semibold">New period starts after payment</p>
                <p className="mt-1 text-xs leading-relaxed text-amber-900/90">
                  Your previous period has ended (or is not set). Paying now starts a fresh{" "}
                  {durationLabel} from today, valid until{" "}
                  <span className="font-semibold">{formatDate(quote.nextExpiresAt)}</span>.
                </p>
              </div>
            )}

            <button
              type="button"
              disabled={paying || !!successMessage}
              onClick={handlePay}
              className="flex h-11 w-full items-center justify-center rounded-xl bg-slate-900 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {paying ? (
                <>
                  <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                  Opening Razorpay…
                </>
              ) : (
                `Pay ₹${amount != null ? Number(amount).toLocaleString("en-IN") : "…"} & renew`
              )}
            </button>
          </div>
        ) : (
          <p className="py-4 text-center text-sm text-slate-500">No quote available.</p>
        )}
      </div>

      <p className="text-center text-xs text-slate-500">
        <Link to="/dropshipper/products" className="font-medium text-slate-800 underline">
          Back to catalog
        </Link>
      </p>
    </div>
  );
}

export default RenewPage;
