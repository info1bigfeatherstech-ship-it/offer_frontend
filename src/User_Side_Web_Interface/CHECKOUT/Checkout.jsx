import React, { useEffect, useLayoutEffect, useState, useCallback, useRef, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";//karan
import {
  Loader2, MapPin, CreditCard, Truck, CheckCircle2, Check,
  Package, AlertCircle, ArrowLeft, ShoppingBag,
  Banknote, X, Clock, ChevronDown, ChevronUp, Gift,
  Minus, Plus, Trash2,
} from "lucide-react";

// Redux � checkout
import {
  fetchCheckoutQuote,
  fetchCheckoutSettings,
  fetchAvailableCoupons,
  confirmCheckoutQuote,
  placeOrder,
  setSelectedAddress,
  setPaymentMethod,
  setPaymentPlan,
  setBalanceCollection,
  setCouponCode,
  setLoyaltyPointsToRedeem,
  setCreditPointsToRedeem,
  resetCheckout,
  resetQuote,
  clearCheckoutErrors,
  validateCouponCode,
  selectQuote,
  selectQuoteId,
  selectPlacedOrder,
  selectSelectedAddressId,
  selectPaymentMethod,
  selectPaymentPlan,
  selectBalanceCollection,
  selectCouponCode,
  selectLoyaltyPointsToRedeem,
  selectCreditPointsToRedeem,
  selectAvailableCoupons,
  selectCouponValidation,
  selectCheckoutLoading,
  selectCheckoutError,
  selectCheckoutPolicy,
  selectCheckoutPolicyLoading,
  getRazorpayKey,
  selectRazorpayKey,
  selectRazorpayKeyLoading,
  selectRazorpayKeyError,
  verifyRazorpayPayment,
  selectPaymentVerification,
  resetPaymentVerification,
  abandonOnlineCheckout,
  clearPlacedOrderForDismissedGateway,
} from "../../components/REDUX_FEATURES/REDUX_SLICES/checkoutSlice/checkoutSlice";

// Redux � address
import {
  selectDefaultAddress, selectOtherAddresses,
  addAddress, selectAddressLoading, selectAddressError,
  clearAddressErrors,
} from "../../components/REDUX_FEATURES/REDUX_SLICES/Useraddressslice";

// Redux � cart
import {
  selectCartItems, selectDisplayCartCount,
  updateCartItem, removeCartItem,
  fetchCart,
} from "../../components/REDUX_FEATURES/REDUX_SLICES/userCartSlice";

// Redux � auth
import { selectUser } from "../../components/REDUX_FEATURES/REDUX_SLICES/authSlice";
import axiosInstance from "../../SERVICES/axiosInstance";
import {
  getLoyaltySettings,
  getMyLoyaltyPoints,
  validateReferralCode,
  isReferralCodeFormat,
  getMyLoyaltyBadge,
  validateBadgeOffer,
} from "../../SERVICES/loyaltyReferralApi";
import { getMyCreditPoints } from "../../SERVICES/creditPointsApi";

// Components
import AddressSelector from "./AddressSelector/AddressSelector";
import PriceBreakdown from "./PriceBreakdown/PriceBreakdown";
import {
  computeCheckoutPsychologyPricing,
  computeCheckoutTotalSavings,
  computeCodVsOnlineSavings,
  getCartLineUnitPay,
  getCartLineUnitMrp,
} from "../../utils/checkoutPriceDisplay";
import { formatInr as fmt } from "../../utils/formatInr";
import { quoteParamsForPaymentSelection } from "../../utils/checkoutQuoteParams";
import SavingsBanner from "../../components/Common/SavingsBanner";
import { AddressFormModal } from "../User_Dash_Segment/UserSubPages/UserAddress";
import RazorpayCheckout, {
  PaymentErrorModal,
  PaymentLoadingModal,
  markRazorpaySessionClosed,
  finalizeRazorpayDismiss,
} from "./RazorpayCheckout/RazorpayCheckout";

// --- PAYMENT STATE MACHINE ----------------------------------------------------
// idle        ? before Razorpay opens
// initiated   ? Razorpay modal open
// success     ? payment captured (before backend verification)
// failed      ? payment.failed event
// cancelled   ? user closed modal without paying
// verified    ? backend verification complete
const PAYMENT_STATE = {
  IDLE: "idle",
  INITIATED: "initiated",
  SUCCESS: "success",
  FAILED: "failed",
  CANCELLED: "cancelled",
  VERIFIED: "verified",
};

/** Same figure as COD nudge / �Get extra discount� � full online vs COD handling. */
const createCheckoutAttemptKey = () => {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `checkout-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
};

const isQuoteRefreshError = (errorCode) =>
  errorCode === "QUOTE_STALE" ||
  errorCode === "QUOTE_EXPIRED" ||
  errorCode === "QUOTE_NOT_FOUND";

/** Aligns with backend checkout policy (1�100 when partial is enabled). */
const getServerPartialPercent = (policy) => {
  if (!policy?.partialPaymentEnabled) return null;
  const p = Number(policy.partialPaymentPercent);
  if (!Number.isFinite(p)) return 25;
  const rounded = Math.round(p * 100) / 100;
  return Math.min(100, Math.max(1, rounded));
};

const formatPercentLabel = (n) => {
  if (n == null || !Number.isFinite(n)) return "";
  if (Number.isInteger(n)) return String(n);
  const s = n.toFixed(2).replace(/\.?0+$/, "");
  return s;
};

// -----------------------------------------------------------------------------
// Order Success Screen
// -----------------------------------------------------------------------------
const OrderSuccess = ({ order, onViewOrders }) => {
  const [processing, setProcessing] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setProcessing(false), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, []);

  if (processing) {
    return (
      <div className="min-h-screen flex items-center justify-center p-5"
        style={{ background: "#FFFBF4" }}>
        <div className="w-full max-w-sm text-center space-y-6">
          <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto"
            style={{ background: "#FEF3E2" }}>
            <Loader2 size={36} className="animate-spin" style={{ color: "#F7A221" }} />
          </div>
          <div>
            <h1 className="text-xl font-black" style={{ color: "#111" }}>Processing Order</h1>
            <p className="text-sm font-medium mt-1.5" style={{ color: "#6b7280" }}>
              Please wait while we confirm your order.
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center p-5"
      style={{ background: "#FFFBF4" }}>
      <div className="w-full max-w-sm text-center space-y-6">
        <div className="w-20 h-20 rounded-full flex items-center justify-center mx-auto"
          style={{ background: "#F0FFF4" }}>
          <CheckCircle2 size={40} style={{ color: "#15803D" }} />
        </div>
        <div>
          <h1 className="text-2xl font-black" style={{ color: "#111" }}>Order Placed!</h1>
          <p className="text-sm font-medium mt-1.5" style={{ color: "#6b7280" }}>
            {order.paymentMethod === "cod"
              ? "We'll process your order shortly."
              : "Payment confirmed. Order is on its way!"}
          </p>
        </div>
        <div className="rounded-2xl p-5 text-left space-y-3"
          style={{ background: "#fff", border: "1px solid #f0e8d8" }}>
          {[
            { label: "Order ID", value: order.orderId },
            {
              label: order.paymentMethod === "cod" ? "Total" : "Paid",
              value: fmt(order.totalAmount),
            },
            {
              label: "Payment",
              value: order.paymentMethod === "cod" ? "Cash on Delivery" : "Online",
            },
            { label: "Status", value: "Confirmed", badge: true },
          ].map(({ label, value, badge }) => (
            <div key={label} className="flex justify-between items-center">
              <span className="text-xs font-black uppercase tracking-widest"
                style={{ color: "#9ca3af" }}>{label}</span>
              {badge
                ? <span className="text-xs font-black px-3 py-1 rounded-full"
                    style={{ background: "#F0FFF4", color: "#15803D" }}>{value}</span>
                : <span className="text-sm font-black" style={{ color: "#111" }}>{value}</span>
              }
            </div>
          ))}
        </div>
        <div className="flex gap-3">
          <button onClick={onViewOrders}
            className="flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest transition-all active:scale-95"
            style={{ background: "#111", color: "#F7A221", border: "none" }}>
            View Orders
          </button>
          <a href="/"
            className="flex-1 py-4 rounded-2xl font-black text-xs uppercase tracking-widest text-center transition-all active:scale-95"
            style={{ border: "2px solid #f0e8d8", color: "#6b7280" }}>
            Shop More
          </a>
        </div>
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// Step Indicator
// -----------------------------------------------------------------------------
const StepIndicator = ({ step, onGoToStep }) => (
  <div className="flex items-center justify-center px-4 py-3"
    style={{ background: "#fff", borderBottom: "1px solid #f0e8d8" }}>
    <div className="flex items-center" style={{ gap: 0, width: "100%", maxWidth: 360 }}>
      {[
        { n: 1, label: "Address" },
        { n: 2, label: "Summary" },
        { n: 3, label: "Payment" },
      ].map(({ n, label }, idx) => {
        const done = step > n;
        const active = step === n;
        return (
          <React.Fragment key={n}>
            {n < step ? (
              <button
                type="button"
                onClick={() => onGoToStep?.(n)}
                className="flex flex-col items-center cursor-pointer transition-opacity hover:opacity-80"
                style={{ minWidth: 68, background: "none", border: "none", padding: 0 }}
                aria-label={`Go back to ${label}`}
              >
                <div className="flex items-center justify-center font-black transition-all"
                  style={{
                    width: 28, height: 28, borderRadius: "50%", fontSize: 12,
                    background: done ? "#111" : active ? "#F7A221" : "#f0e8d8",
                    color: done ? "#F7A221" : active ? "#111" : "#bbb",
                  }}>
                  {done ? <Check size={14} strokeWidth={3} aria-hidden /> : n}
                </div>
                <span className="font-black uppercase mt-1 text-center"
                  style={{
                    fontSize: 9, letterSpacing: "0.05em",
                    color: done || active ? "#111" : "#9ca3af",
                  }}>
                  {label}
                </span>
              </button>
            ) : (
              <div className="flex flex-col items-center" style={{ minWidth: 68 }}>
                <div className="flex items-center justify-center font-black transition-all"
                  style={{
                    width: 28, height: 28, borderRadius: "50%", fontSize: 12,
                    background: done ? "#111" : active ? "#F7A221" : "#f0e8d8",
                    color: done ? "#F7A221" : active ? "#111" : "#bbb",
                  }}>
                  {done ? <Check size={14} strokeWidth={3} aria-hidden /> : n}
                </div>
                <span className="font-black uppercase mt-1 text-center"
                  style={{
                    fontSize: 9, letterSpacing: "0.05em",
                    color: done || active ? "#111" : "#9ca3af",
                  }}>
                  {label}
                </span>
              </div>
            )}
            {idx < 2 && (
              <div className="flex-1 transition-all" style={{
                height: 2, marginBottom: 18,
                background: step > n ? "#F7A221" : "#f0e8d8",
              }} />
            )}
          </React.Fragment>
        );
      })}
    </div>
  </div>
);

const CheckoutStepBackButton = ({ onClick, children = "Back" }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full font-black uppercase flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
    style={{
      background: "#fff",
      color: "#111",
      borderRadius: 14,
      padding: "13px 0",
      fontSize: 12,
      letterSpacing: "0.06em",
      border: "2px solid #f0e8d8",
    }}
  >
    <ArrowLeft size={14} />
    {children}
  </button>
);

/**
 * Payment-step cart strip (display-only). Parent controls sticky positioning.
 * Industry-standard order: Item total → Shipping → Discounts → Amount to pay.
 */
const CartSummaryCompact = ({
  quote,
  quoteLoading = false,
  showPartial = false,
  payNow = null,
  balanceCod = null,
  partialPercentLabel = null,
  shippingDeferred = false,
  showShipping = false,
}) => {
  const payable = Number(quote?.amountPayable ?? 0);
  const shipping = Number(quote?.deliveryCharges) || 0;
  const taxes = Math.max(0, Number(quote?.taxes ?? 0));
  const promoDiscount = Math.max(0, Number(quote?.promotionDiscount ?? 0));
  const loyaltyDiscount = Math.max(
    0,
    Number(quote?.loyaltyDiscount ?? quote?.loyaltyPointsDiscount ?? 0)
  );
  const creditDiscount = Math.max(0, Number(quote?.creditDiscount ?? 0));
  const badgeDiscount = Math.max(0, Number(quote?.badgeOfferApplied?.discountInr ?? 0));
  const loyaltyPts = Number(quote?.loyaltyPointsRedeemed ?? 0);
  const creditPts = Number(quote?.creditPointsRedeemed ?? 0);

  const referralLabel =
    (typeof quote?.referralApplied === "object" && quote?.referralApplied?.code) ||
    (typeof quote?.referralApplied === "string" ? quote.referralApplied : "") ||
    quote?.appliedReferralCode ||
    "";
  const promoLabel =
    quote?.couponApplied ||
    referralLabel ||
    null;

  const discountRows = [];
  if (promoDiscount > 0.009) {
    discountRows.push({
      key: "promo",
      label: promoLabel ? `Discount (${promoLabel})` : "Discount",
      amount: promoDiscount,
    });
  }
  if (loyaltyDiscount > 0.009) {
    discountRows.push({
      key: "loyalty",
      label: loyaltyPts > 0 ? `Loyalty points (${loyaltyPts} pts)` : "Loyalty points",
      amount: loyaltyDiscount,
    });
  }
  if (creditDiscount > 0.009) {
    discountRows.push({
      key: "credit",
      label: creditPts > 0 ? `Store credit (${creditPts} pts)` : "Store credit",
      amount: creditDiscount,
    });
  }
  if (badgeDiscount > 0.009) {
    const badgeTitle =
      quote?.badgeOfferApplied?.title ||
      quote?.badgeOfferApplied?.badgeName ||
      "Member offer";
    discountRows.push({
      key: "badge",
      label: badgeTitle,
      amount: badgeDiscount,
    });
  }

  const totalDiscounts = discountRows.reduce((sum, row) => sum + row.amount, 0);
  const hasDiscounts = totalDiscounts > 0.009;
  const shippingKnown = showShipping && !shippingDeferred;
  const shippingInPayable = !shippingDeferred;

  // Final amount shown (exclude unresolved shipping while payment choice pending)
  const displayPayable = shippingDeferred
    ? Math.max(0, payable - shipping)
    : payable;

  // Merchandise before promo/points (shipping & tax listed separately)
  const quotedItemTotal = Number(quote?.itemsSubtotal ?? quote?.subtotal ?? 0);
  const itemTotal =
    quotedItemTotal > 0
      ? quotedItemTotal
      : Math.max(
          0,
          displayPayable +
            totalDiscounts -
            (shippingInPayable && shippingKnown ? shipping : 0) -
            taxes
        );

  const showBreakdown = shippingKnown || shippingDeferred || hasDiscounts || taxes > 0.009;

  const hasPartial =
    showPartial &&
    payNow != null &&
    Number.isFinite(Number(payNow)) &&
    balanceCod != null &&
    Number.isFinite(Number(balanceCod));

  const rowLabel = { fontSize: 11, color: "#6b7280", fontWeight: 700 };
  const rowValue = { fontSize: 12, color: "#111", fontWeight: 800 };

  return (
    <div
      className="px-4 py-3"
      style={{
        background: "#fff",
        border: "1px solid #f0e8d8",
        borderRadius: 16,
        boxShadow: "0 6px 18px -10px rgba(0,0,0,0.2)",
      }}
      aria-live="polite"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <ShoppingBag size={15} style={{ color: "#F7A221" }} className="shrink-0" />
          <span className="font-black text-sm" style={{ color: "#111" }}>
            Cart Summary
          </span>
          {quoteLoading ? (
            <Loader2 size={12} className="animate-spin shrink-0" style={{ color: "#9ca3af" }} />
          ) : null}
        </div>
        {!showBreakdown ? (
          <span className="font-black shrink-0" style={{ fontSize: 14, color: "#111" }}>
            {fmt(displayPayable)}
          </span>
        ) : null}
      </div>

      {showBreakdown ? (
        <div className="mt-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span style={rowLabel}>Item total</span>
            <span className="shrink-0" style={rowValue}>
              {fmt(itemTotal)}
            </span>
          </div>

          {shippingDeferred ? (
            <div className="flex items-center justify-between gap-2">
              <span style={rowLabel}>Shipping</span>
              <span className="shrink-0" style={{ ...rowValue, color: "#9ca3af", fontSize: 11 }}>
                After payment choice
              </span>
            </div>
          ) : null}

          {shippingKnown ? (
            <div className="flex items-center justify-between gap-2">
              <span style={rowLabel}>Shipping</span>
              <span
                className="shrink-0"
                style={{
                  ...rowValue,
                  color: shipping === 0 ? "#15803D" : "#111",
                }}
              >
                {shipping === 0 ? "FREE" : fmt(shipping)}
              </span>
            </div>
          ) : null}

          {taxes > 0.009 ? (
            <div className="flex items-center justify-between gap-2">
              <span style={rowLabel}>Other taxes</span>
              <span className="shrink-0" style={rowValue}>
                {fmt(taxes)}
              </span>
            </div>
          ) : null}

          {discountRows.map((row) => (
            <div key={row.key} className="flex items-start justify-between gap-2">
              <span
                className="min-w-0 truncate"
                style={{ fontSize: 11, color: "#15803D", fontWeight: 700 }}
                title={row.label}
              >
                {row.label}
              </span>
              <span className="font-black shrink-0" style={{ fontSize: 12, color: "#15803D" }}>
                − {fmt(row.amount)}
              </span>
            </div>
          ))}

          <div
            className="flex items-center justify-between gap-2 pt-1.5"
            style={{ borderTop: "1px dashed #e8dfd0" }}
          >
            <span className="font-black" style={{ fontSize: 12, color: "#111" }}>
              Amount to pay
            </span>
            <span className="font-black shrink-0" style={{ fontSize: 15, color: "#111" }}>
              {fmt(displayPayable)}
            </span>
          </div>
        </div>
      ) : null}

      {hasPartial ? (
        <div className="mt-2 pt-2 space-y-1" style={{ borderTop: "1px dashed #e8dfd0" }}>
          <div className="flex items-center justify-between gap-2">
            <span style={rowLabel}>
              Pay now{partialPercentLabel ? ` (${partialPercentLabel}%)` : ""}
            </span>
            <span className="font-black" style={{ fontSize: 12, color: "#F7A221" }}>
              {fmt(payNow)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span style={rowLabel}>Balance COD on delivery</span>
            <span className="font-black" style={{ fontSize: 12, color: "#111" }}>
              {fmt(balanceCod)}
            </span>
          </div>
        </div>
      ) : null}
    </div>
  );
};

const PrepaidSavingsPopup = ({ savingsAmount, onSwitchToPrepaid, onContinueCod, onClose }) => {
  const totalSavings = Math.max(0, Number(savingsAmount) || 0);
  if (totalSavings <= 0) return null;

  return (
    <>
      <style>{`
        @keyframes prepaid-overlay-fade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes prepaid-card-pop {
          0% { opacity: 0; transform: translateY(20px) scale(0.94); }
          60% { opacity: 1; transform: translateY(-2px) scale(1.01); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes prepaid-gift-bounce {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-4px); }
        }
        @keyframes prepaid-sparkle {
          0% { opacity: 0; transform: translateY(6px) scale(0.7); }
          30% { opacity: 1; }
          100% { opacity: 0; transform: translateY(-8px) scale(1.1); }
        }
        .prepaid-popup-primary:hover {
          filter: brightness(0.96);
          box-shadow: 0 8px 24px rgba(247, 162, 33, 0.45);
        }
        .prepaid-popup-primary:active {
          transform: scale(0.98);
        }
        .prepaid-popup-cod:hover {
          background: #d6d3d1 !important;
        }
        .prepaid-popup-cod:active {
          transform: scale(0.98);
        }
        /* Fluid title: scales on all viewports; EXTRA uses em so it stays proportionally larger */
        .prepaid-savings-title {
          font-size: clamp(0.875rem, 2.2vw + 0.55rem, 1.375rem);
          line-height: 1.28;
          color: #111;
        }
        .prepaid-savings-extra {
          color: #dc2626;
          font-size: 1.08em;
          font-weight: 800;
          line-height: 1.15;
        }
        .prepaid-savings-card {
          width: min(100%, 28rem);
          max-width: min(100%, calc(100vw - 1.25rem));
        }
        .prepaid-popup-primary {
          border: 0 !important;
          outline: none;
          box-shadow: none;
        }
        .prepaid-popup-primary:focus-visible {
          outline: 2px solid #d97706;
          outline-offset: 3px;
        }
      `}</style>
      <div
        className="fixed inset-0 z-[120] flex items-center justify-center p-3 min-[380px]:p-4 sm:p-5"
        style={{
          background: "rgba(17, 24, 39, 0.55)",
          animation: "prepaid-overlay-fade 220ms ease-out",
          paddingBottom: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
        }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="prepaid-savings-title"
        aria-label="Pay online discount offer"
        onClick={onClose}
      >
        <div
          className="prepaid-savings-card relative rounded-2xl sm:rounded-3xl p-4 min-[380px]:p-5 sm:p-6 overflow-hidden mx-auto min-w-0"
          style={{
            background: "#fff",
            border: "1px solid #f0e8d8",
            boxShadow: "0 30px 80px rgba(0,0,0,0.28)",
            animation: "prepaid-card-pop 320ms cubic-bezier(.22,1,.36,1)",
            maxHeight: "min(90vh, 520px)",
          }}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close pay online discount popup"
            className="absolute right-3 top-3 rounded-full p-1.5 cursor-pointer z-10 transition-colors hover:bg-gray-100"
            style={{ border: "1px solid #f0e8d8", background: "#fff", color: "#6b7280" }}
          >
            <X size={14} />
          </button>

          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 8,
              right: 22,
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "#F7A221",
              animation: "prepaid-sparkle 1.4s ease-in-out infinite",
            }}
          />
          <span
            aria-hidden="true"
            style={{
              position: "absolute",
              top: 22,
              right: 40,
              width: 4,
              height: 4,
              borderRadius: "50%",
              background: "#34D399",
              animation: "prepaid-sparkle 1.8s ease-in-out infinite 220ms",
            }}
          />

          <div className="flex items-start gap-2.5 sm:gap-3 pr-9 sm:pr-10">
            <div
              className="flex items-center justify-center shrink-0"
              style={{
                width: "clamp(2.25rem, 5vw, 2.5rem)",
                height: "clamp(2.25rem, 5vw, 2.5rem)",
                borderRadius: 12,
                background: "#FEF3E2",
                animation: "prepaid-gift-bounce 1.6s ease-in-out infinite",
              }}
            >
              <Gift
                className="w-[clamp(1rem,2.8vw,1.125rem)] h-[clamp(1rem,2.8vw,1.125rem)]"
                style={{ color: "#F59E0B" }}
              />
            </div>
            <div className="flex-1 min-w-0 text-left">
              <p
                className="font-black uppercase"
                style={{
                  fontSize: "clamp(0.5rem, 1.1vw + 0.45rem, 0.5625rem)",
                  color: "#111",
                  letterSpacing: "0.06em",
                }}
              >
                Payment choice
              </p>
              <h3 id="prepaid-savings-title" className="prepaid-savings-title font-black mt-1 break-words">
                <span className="text-[#111]">Get </span>
                <span className="prepaid-savings-extra">EXTRA {fmt(totalSavings)} Discount</span>
                <span className="text-[#111]"> On Pay Online</span>
              </h3>
            </div>
          </div>

          <div className="mt-4 min-[380px]:mt-5 sm:mt-6 flex flex-col gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={onSwitchToPrepaid}
              className="prepaid-popup-primary w-full py-3 min-[380px]:py-3.5 rounded-xl sm:rounded-2xl font-black uppercase tracking-widest transition-transform duration-150 text-[clamp(0.7rem,1.5vw+0.45rem,0.95rem)] sm:text-[clamp(0.75rem,1.2vw+0.5rem,1rem)]"
              style={{
                color: "#111",
                background: "#F7A221",
                cursor: "pointer",
              }}
            >
              Pay online
            </button>
            <button
              type="button"
              onClick={onContinueCod}
              className="prepaid-popup-cod w-full py-3 min-[380px]:py-3.5 rounded-xl sm:rounded-2xl font-black uppercase tracking-wide transition-transform duration-150 text-[clamp(0.7rem,1.5vw+0.45rem,0.95rem)] sm:text-[clamp(0.75rem,1.2vw+0.5rem,1rem)]"
              style={{
                color: "#111",
                background: "#e7e5e4",
                border: "1px solid #d6d3d1",
                cursor: "pointer",
                boxShadow: "inset 0 1px 0 rgba(255,255,255,0.6)",
              }}
            >
              Cash On Delivery
            </button>
          </div>
        </div>
      </div>
    </>
  );
};


// -----------------------------------------------------------------------------
// Order Summary Card (collapsible) � with real cart controls
// -----------------------------------------------------------------------------
const OrderSummaryCard = ({
  cartItems,
  cartCount,
  quote,
  dispatch,
  onCartMutationSuccess,
  defaultOpen = false,
  hideShipping = false,
  shippingDeferred = false,
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const [updatingId, setUpdatingId] = useState(null);

  const subtotal = quote?.itemsSubtotal ?? 0;
  const discount = quote?.promotionDiscount ?? 0;
  const loyaltyDiscount = Math.max(
    0,
    Number(quote?.loyaltyDiscount ?? quote?.loyaltyPointsDiscount ?? 0)
  );
  const creditDiscount = Math.max(0, Number(quote?.creditDiscount ?? 0));
  const badgeDiscount = Math.max(0, Number(quote?.badgeOfferApplied?.discountInr ?? 0));
  const delivery = quote?.deliveryCharges ?? 0;
  const gst = quote?.taxes ?? 0;
  const cartSubtotalFallback = cartItems.reduce((sum, item) => {
    const unit =
      item.price?.current ?? item.price?.sale ?? item.price?.base ?? 0;
    return sum + (Number(item.total) || Number(unit) * (item.quantity || 1));
  }, 0);
  const quotedTotal = quote?.amountPayable ?? (subtotal > 0 ? subtotal : cartSubtotalFallback);
  const deferShipping =
    shippingDeferred && !hideShipping && quote?.deliveryMode !== "same_day";
  const total = deferShipping ? Math.max(0, quotedTotal - delivery) : quotedTotal;
  const referralCodeLabel =
    (typeof quote?.referralApplied === "object" && quote?.referralApplied?.code) ||
    (typeof quote?.referralApplied === "string" ? quote.referralApplied : "") ||
    quote?.appliedReferralCode ||
    "";
  const promoCodeLabel = quote?.couponApplied || referralCodeLabel || "";

  const psych = useMemo(
    () => computeCheckoutPsychologyPricing(cartItems, quote),
    [cartItems, quote]
  );

  const totalSavings = useMemo(
    () => computeCheckoutTotalSavings(psych, quote),
    [psych, quote]
  );

  const handleUpdateQty = useCallback(async (item, delta) => {
    const productId = String(item.productId?._id || item.product?._id || item.productId);
    const variantId = String(item.variantId?._id || item.variantId);
    const newQty = item.quantity + delta;
    const key = `${productId}-${variantId}`;

    if (newQty < 1) return; // use remove for qty = 0
    setUpdatingId(key);
    try {
      await dispatch(updateCartItem({
        productId,
        variantId,
        quantity: newQty,
        productSlug: item._productSlug,
      })).unwrap();
      await onCartMutationSuccess?.();
    } catch (e) {
      toast.error(e?.message || "Could not update quantity", { theme: "dark" });
    } finally {
      setUpdatingId(null);
    }
  }, [dispatch, onCartMutationSuccess]);

  const handleRemove = useCallback(async (item) => {
    const productId = String(item.productId?._id || item.product?._id || item.productId);
    const variantId = String(item.variantId?._id || item.variantId);
    const key = `${productId}-${variantId}`;
    setUpdatingId(key);
    try {
      await dispatch(removeCartItem({
        productId,
        variantId,
        productSlug: item._productSlug,
      })).unwrap();
      await onCartMutationSuccess?.();
    } catch (e) {
      toast.error(e?.message || "Could not remove item", { theme: "dark" });
    } finally {
      setUpdatingId(null);
    }
  }, [dispatch, onCartMutationSuccess]);

  return (
    <div style={{
      background: "#fff", border: "1px solid #f0e8d8",
      borderRadius: 18, overflow: "hidden",
    }}>
      {/* Toggle header � always visible */}
      <button
        type="button"
        onClick={() => setOpen(v => !v)}
        className="w-full flex items-center justify-between px-4 py-3.5 cursor-pointer"
        style={{ background: "transparent", border: "none" }}
      >
        <div className="flex items-center gap-2">
          <ShoppingBag size={15} style={{ color: "#F7A221" }} />
          <span className="font-black text-sm" style={{ color: "#111" }}>
            Cart Summary
          </span>
          {/* <span className="font-black px-2 py-0.5 rounded-full"
            style={{ fontSize: 11, background: "#F7A221", color: "#111" }}>
            {cartCount}
          </span> */}
        </div>
        <div className="flex items-center gap-2">
          <span className="font-black" style={{ fontSize: 14, color: "#111" }}>
          {cartCount} item{cartCount !== 1 ? "s" : ""}
          </span>
          {open
            ? <ChevronUp size={16} style={{ color: "#9ca3af" }} />
            : <ChevronDown size={16} style={{ color: "#9ca3af" }} />
          }
        </div>
      </button>

      {/* Expandable body */}
      <div style={{
        maxHeight: open ? "70vh" : 0,
        overflow: "hidden",
        transition: "max-height 0.32s cubic-bezier(0.4,0,0.2,1)",
      }}>
        <div style={{ borderTop: "1px solid #f0e8d8", overflowY: "auto", maxHeight: "60vh" }}>

          {/* Items */}
          <div className="px-4 py-3 space-y-3">
            {cartItems.map((item) => {
              const productId = String(item.productId?._id || item.productId);
              const variantId = String(item.variantId);
              const key = `${productId}-${variantId}`;
              const isUpdating = updatingId === key;

              const variant = item.product?.variants?.find(
                v => String(v._id) === variantId
              ) ?? item.product?.variants?.[0];
              const image = variant?.images?.[0]?.url || null;
              const name = item.product?.title || item.product?.name || "Product";
              const sizeName = variant?.size || variant?.name || "";
              const unitPay = getCartLineUnitPay(item);
              const unitMrp = getCartLineUnitMrp(item);
              const qty = item.quantity || 1;
              const linePay = unitPay * qty;
              const lineMrp = unitMrp * qty;
              const hasDiscount = unitMrp > unitPay + 0.01;

              return (
                <div key={key} className="flex items-center gap-3">
                  {/* Image */}
                  <div className="flex-shrink-0 overflow-hidden"
                    style={{ width: 56, height: 56, borderRadius: 10, background: "#f5f5f5" }}>
                    {image
                      ? <img src={image} alt={name} className="w-full h-full object-cover" />
                      : <div className="w-full h-full flex items-center justify-center">
                          <Package size={16} style={{ color: "#d1d5db" }} />
                        </div>
                    }
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="font-black truncate" style={{ fontSize: 13, color: "#111" }}>
                      {name}
                    </p>
                    {sizeName && (
                      <p style={{ fontSize: 11, color: "#9ca3af" }}>{sizeName}</p>
                    )}
                    <div className="flex items-center gap-2 flex-wrap mt-1">
                      <p className="font-black" style={{ fontSize: 13, color: "#111" }}>
                        {fmt(linePay)}
                      </p>
                      {hasDiscount && (
                        <span
                          style={{
                            fontSize: 12,
                            color: "#9ca3af",
                            textDecoration: "line-through",
                          }}
                        >
                          {fmt(lineMrp)}
                        </span>
                      )}
                      {qty > 1 && (
                        <span style={{ fontSize: 11, color: "#9ca3af" }}>
                          ({fmt(unitPay)}  {qty})
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                    {/* Remove */}
                    <button
                      onClick={() => handleRemove(item)}
                      disabled={isUpdating}
                      className="flex items-center justify-center cursor-pointer transition-all active:scale-95"
                      style={{
                        width: 24, height: 24, borderRadius: 6,
                        background: "#fff5f5", border: "none",
                        opacity: isUpdating ? 0.5 : 1,
                      }}
                    >
                      {isUpdating
                        ? <Loader2 size={10} className="animate-spin" style={{ color: "#ef4444" }} />
                        : <Trash2 size={11} style={{ color: "#ef4444" }} />
                      }
                    </button>

                    {/* Qty stepper */}
                    <div className="flex items-center gap-1"
                      style={{
                        border: "1px solid #f0e8d8", borderRadius: 8,
                        background: "#fff", padding: "2px",
                      }}>
                      <button
                        onClick={() => handleUpdateQty(item, -1)}
                        disabled={isUpdating || item.quantity <= 1}
                        className="flex items-center justify-center cursor-pointer transition-all active:scale-95"
                        style={{
                          width: 24, height: 24, borderRadius: 6,
                          background: item.quantity <= 1 ? "#f9f9f9" : "#f0e8d8",
                          border: "none",
                          opacity: isUpdating || item.quantity <= 1 ? 0.4 : 1,
                          cursor: item.quantity <= 1 ? "not-allowed" : "pointer",
                        }}
                      >
                        <Minus size={10} style={{ color: "#111" }} />
                      </button>

                      <span className="font-black text-center"
                        style={{ fontSize: 12, color: "#111", minWidth: 20, textAlign: "center" }}>
                        {isUpdating ? "" : item.quantity}
                      </span>

                      <button
                        onClick={() => handleUpdateQty(item, 1)}
                        disabled={isUpdating}
                        className="flex items-center justify-center cursor-pointer transition-all active:scale-95"
                        style={{
                          width: 24, height: 24, borderRadius: 6,
                          background: "#F7A221", border: "none",
                          opacity: isUpdating ? 0.4 : 1,
                        }}
                      >
                        <Plus size={10} style={{ color: "#111" }} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Price breakdown � SubTotal, base?sale discount, coupon, shipping, tax (totals from quote) */}
          <div className="px-4 pt-2 pb-3 space-y-2"
            style={{ borderTop: "1px solid #f0e8d8" }}>
            <p className="font-black text-xs mb-1" style={{ color: "#111" }}>
              Price Details
            </p>
            <div className="flex justify-between items-center">
              <span style={{ fontSize: 13, color: "#6b7280" }}>Total Cart Value</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#374151" }}>
                {fmt(psych.mrpTotal)}
              </span>
            </div>
            {psych.catalogDiscount > 0 ? (
              <div className="flex justify-between items-center">
                <span style={{ fontSize: 13, color: "#6b7280" }}>Discount</span>
                <span style={{ fontSize: 13, fontWeight: 600, color: "#15803D" }}>
                  - {fmt(psych.catalogDiscount)}
                </span>
              </div>
            ) : null}
            {discount > 0 ? (
              <div className="flex justify-between items-center gap-2">
                <span className="min-w-0 truncate" style={{ fontSize: 13, color: "#6b7280" }}>
                  {promoCodeLabel
                    ? `Discount (${promoCodeLabel})`
                    : "Additional discount"}
                </span>
                <span className="shrink-0" style={{ fontSize: 13, fontWeight: 600, color: "#15803D" }}>
                  - {fmt(discount)}
                </span>
              </div>
            ) : null}
            {loyaltyDiscount > 0 ? (
              <div className="flex justify-between items-center gap-2">
                <span className="min-w-0 truncate" style={{ fontSize: 13, color: "#6b7280" }}>
                  Loyalty points
                  {quote?.loyaltyPointsRedeemed
                    ? ` (${quote.loyaltyPointsRedeemed} pts)`
                    : ""}
                </span>
                <span className="shrink-0" style={{ fontSize: 13, fontWeight: 600, color: "#15803D" }}>
                  - {fmt(loyaltyDiscount)}
                </span>
              </div>
            ) : null}
            {creditDiscount > 0 ? (
              <div className="flex justify-between items-center gap-2">
                <span className="min-w-0 truncate" style={{ fontSize: 13, color: "#6b7280" }}>
                  Store credit
                  {quote?.creditPointsRedeemed
                    ? ` (${quote.creditPointsRedeemed} pts)`
                    : ""}
                </span>
                <span className="shrink-0" style={{ fontSize: 13, fontWeight: 600, color: "#15803D" }}>
                  - {fmt(creditDiscount)}
                </span>
              </div>
            ) : null}
            {badgeDiscount > 0 ? (
              <div className="flex justify-between items-center gap-2">
                <span className="min-w-0 truncate" style={{ fontSize: 13, color: "#6b7280" }}>
                  {quote?.badgeOfferApplied?.title ||
                    quote?.badgeOfferApplied?.badgeName ||
                    "Member offer"}
                </span>
                <span className="shrink-0" style={{ fontSize: 13, fontWeight: 600, color: "#15803D" }}>
                  - {fmt(badgeDiscount)}
                </span>
              </div>
            ) : null}
            {hideShipping || quote?.deliveryMode === "same_day" ? null : (
            <div className="flex justify-between items-center">
              <span style={{ fontSize: 13, color: "#6b7280" }}>Shipping</span>
              <span style={{
                fontSize: 13,
                fontWeight: 600,
                color: deferShipping ? "#9ca3af" : delivery === 0 ? "#15803D" : "#374151",
              }}>
                {deferShipping ? "After payment choice" : delivery === 0 ? "FREE" : fmt(delivery)}
              </span>
            </div>
            )}
            <div className="flex justify-between items-center">
              <span style={{ fontSize: 13, color: "#6b7280" }}>Other Taxes</span>
              <span style={{ fontSize: 13, fontWeight: 600, color: "#374151" }}>{fmt(gst)}</span>
            </div>

            <div className="flex justify-between items-center pt-2"
              style={{ borderTop: "1px dashed #e5e7eb" }}>
              <span className="font-black" style={{ fontSize: 14, color: "#111" }}>You Pay</span>
              <span className="font-black" style={{ fontSize: 14, color: "#111" }}>
                {fmt(total)}
              </span>
            </div>

            {hideShipping || quote?.deliveryMode === "same_day" ? (
              <p
                style={{
                  fontSize: 13,
                  fontWeight: 700,
                  color: "#92400E",
                  lineHeight: 1.5,
                  margin: 0,
                  padding: "8px 10px",
                  background: "#FFF7E8",
                  borderRadius: 8,
                }}
              >
                Delivery charge pay to the rider at delivery.
              </p>
            ) : deferShipping ? (
              <p style={{ fontSize: 12, color: "#6b7280", lineHeight: 1.45, margin: 0 }}>
                Shipping can change for Full online, Partial (COD balance), or COD.
              </p>
            ) : null}

          </div>

          <SavingsBanner amount={totalSavings} />
        </div>
      </div>
    </div>
  );
};

// -----------------------------------------------------------------------------
// Checkout � Main Component
// -----------------------------------------------------------------------------
const Checkout = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // -- Redux selectors --------------------------------------------------------
  const quote = useSelector(selectQuote);
  const quoteId = useSelector(selectQuoteId);
  const placedOrder = useSelector(selectPlacedOrder);
  const selectedAddressId = useSelector(selectSelectedAddressId);
  const paymentMethod = useSelector(selectPaymentMethod);
  const paymentPlan = useSelector(selectPaymentPlan);
  const balanceCollection = useSelector(selectBalanceCollection);
  const couponCode = useSelector(selectCouponCode);
  const loyaltyPointsToRedeem = useSelector(selectLoyaltyPointsToRedeem);
  const creditPointsToRedeem = useSelector(selectCreditPointsToRedeem);
  const availableCoupons = useSelector(selectAvailableCoupons);
  const couponValidation = useSelector(selectCouponValidation);
  const loading = useSelector(selectCheckoutLoading);
  const error = useSelector(selectCheckoutError);
  const razorpayKey = useSelector(selectRazorpayKey);
  const razorpayKeyLoading = useSelector(selectRazorpayKeyLoading);
  const razorpayKeyError = useSelector(selectRazorpayKeyError);
  const paymentVerification = useSelector(selectPaymentVerification);
  const checkoutPolicy = useSelector(selectCheckoutPolicy);
  const checkoutPolicyLoading = useSelector(selectCheckoutPolicyLoading);
  const defaultAddr = useSelector(selectDefaultAddress);
  const otherAddrs = useSelector(selectOtherAddresses);
  const addressLoading = useSelector(selectAddressLoading);
  const addressError = useSelector(selectAddressError);
  const cartItems = useSelector(selectCartItems);
  const cartCount = useSelector(selectDisplayCartCount);
  const user = useSelector(selectUser);

  // -- Local state ------------------------------------------------------------
  const [step, setStep] = useState(1);
  const [showAddressModal, setShowAddressModal] = useState(false);
  const [loyaltySettings, setLoyaltySettings] = useState(null);
  const [loyaltyWallet, setLoyaltyWallet] = useState(null);
  const [useLoyaltyPoints, setUseLoyaltyPoints] = useState(false);
  const [pointsSliderValue, setPointsSliderValue] = useState(0);
  const [creditWallet, setCreditWallet] = useState(null);
  const [useCreditPoints, setUseCreditPoints] = useState(false);
  const [creditInputValue, setCreditInputValue] = useState(0);
  const [referralValidating, setReferralValidating] = useState(false);
  const [badgeData, setBadgeData] = useState(null);
  const [selectedBadgeOfferId, setSelectedBadgeOfferId] = useState(() => searchParams.get("badgeOfferId") || "");
  const [badgeValidating, setBadgeValidating] = useState(false);

  // Load loyalty settings, wallet balance, credit points, and badge offers on checkout mount
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [settingsRes, meRes, badgeRes, creditRes] = await Promise.all([
          getLoyaltySettings().catch(() => null),
          getMyLoyaltyPoints().catch(() => null),
          getMyLoyaltyBadge().catch(() => null),
          getMyCreditPoints().catch(() => null),
        ]);
        if (!active) return;
        if (settingsRes?.settings) setLoyaltySettings(settingsRes.settings);
        if (meRes?.points) setLoyaltyWallet(meRes.points);
        if (badgeRes) setBadgeData(badgeRes);
        if (creditRes?.points) setCreditWallet(creditRes.points);
      } catch {
        /* non-blocking */
      }
    })();
    return () => { active = false; };
  }, []);
  const [showRazorpay, setShowRazorpay] = useState(false);
  const [razorpayOrderData, setRazorpayOrderData] = useState(null);
  const [paymentError, setPaymentError] = useState(null);
  const [showPaymentErrorModal, setShowPaymentErrorModal] = useState(false);
  const [couponInput, setCouponInput] = useState("");
  const [showCouponsList, setShowCouponsList] = useState(false);
  const [isCouponManuallyApplied, setIsCouponManuallyApplied] = useState(false);
  const [appliedReferralInfo, setAppliedReferralInfo] = useState(null);
  const [showPrepaidSavingsPopup, setShowPrepaidSavingsPopup] = useState(false);
  const [codVsOnlineSavings, setCodVsOnlineSavings] = useState(0);
  // Payment state machine
  const [razorpayPaymentState, setRazorpayPaymentState] = useState(PAYMENT_STATE.IDLE);

  // Place order single-fire guard
  const [isPlacingOrder, setIsPlacingOrder] = useState(false);
  const placeOrderInFlight = useRef(false);
  const checkoutAttemptKeyRef = useRef(null);
  const shouldEvaluateCodNudgeRef = useRef(false);
  const onlineFullPayableRef = useRef(null);
  const codSavingsPrefetchKeyRef = useRef(null);
  const codSavingsPrefetchAbortRef = useRef(null);
  const gatewayDismissRecoveryInFlight = useRef(false);
  const gatewayDismissHandlerRef = useRef(async () => {});
  const [isRecoveringCheckout, setIsRecoveringCheckout] = useState(false);
  const [paymentOptionActivated, setPaymentOptionActivated] = useState(false);
  const activePaymentQuoteIdRef = useRef(null);
  const lastKnownOnlineAmountRef = useRef(null);
  const checkoutHeaderRef = useRef(null);
  const [onlineFullDisplayAmount, setOnlineFullDisplayAmount] = useState(null);
  /** Sticky offset under site navbar so cart bar is never hidden behind it. */
  const [checkoutStickyTop, setCheckoutStickyTop] = useState(0);
  const [deliveryMode, setDeliveryMode] = useState("standard");
  const [sddEligibility, setSddEligibility] = useState({
    eligible: false,
    enabled: false,
    loading: false,
    pincode: null,
  });

  // Derived
  const allAddresses = [...(defaultAddr ? [defaultAddr] : []), ...otherAddrs];
  const selectedAddress = allAddresses.find(a => a._id === selectedAddressId);
  const isSameDayDelivery = deliveryMode === "same_day";

  const policyPartialPercent = getServerPartialPercent(checkoutPolicy);
  const partialPlanEnabled =
    checkoutPolicy?.partialPaymentEnabled === true && !isSameDayDelivery;
  const showCodOption = checkoutPolicy?.codEnabled !== false && !isSameDayDelivery;

  const checkoutMode =
    paymentMethod == null
      ? null
      : paymentMethod === "cod"
        ? "cod"
        : paymentPlan === "advance" && balanceCollection === "cod"
          ? "advance_cod"
          : "online_full";

  const getPartialPayNowAmount = () => {
    const total = quote?.amountPayable ?? 0;
    if (paymentPlan === "full") return total;
    const pct = policyPartialPercent;
    if (pct == null) return total * 0.25;
    return (total * pct) / 100;
  };

  const getPlaceOrderButtonAmount = () => {
    if (paymentMethod === "cod") {
      return quote?.amountPayable ?? 0;
    }
    if (paymentMethod === "online" && paymentPlan !== "full") {
      return getPartialPayNowAmount();
    }
    return quote?.amountPayable ?? onlineFullPayableRef.current ?? 0;
  };

  const advanceAmount = paymentPlan === "full" ? 0 : getPartialPayNowAmount();
  // Partial = COD-style total × %. Never preview against prepaid/online quote alone.
  const codStylePayableForPartialPreview = (() => {
    if (checkoutMode === "cod" || checkoutMode === "advance_cod") {
      return Number(quote?.amountPayable);
    }
    const online =
      onlineFullDisplayAmount ??
      onlineFullPayableRef.current ??
      (quote?.amountPayable != null ? Number(quote.amountPayable) : null);
    if (!Number.isFinite(online)) return NaN;
    if (Number.isFinite(codVsOnlineSavings) && codVsOnlineSavings > 0) {
      return online + codVsOnlineSavings;
    }
    return online;
  })();

  const advancePreviewNow =
    Number.isFinite(codStylePayableForPartialPreview) && policyPartialPercent != null
      ? (codStylePayableForPartialPreview * policyPartialPercent) / 100
      : 0;

  /** Display-only figures for partial option (no pricing logic change). */
  const partialOrderTotalDisplay =
    checkoutMode === "advance_cod" && Number.isFinite(Number(quote?.amountPayable))
      ? Number(quote.amountPayable)
      : Number.isFinite(codStylePayableForPartialPreview)
        ? codStylePayableForPartialPreview
        : null;
  const partialPayNowDisplay =
    checkoutMode === "advance_cod" && paymentPlan !== "full"
      ? Number(advanceAmount)
      : Number.isFinite(advancePreviewNow)
        ? advancePreviewNow
        : null;
  const partialBalanceDisplay =
    partialOrderTotalDisplay != null && partialPayNowDisplay != null
      ? Math.max(0, partialOrderTotalDisplay - partialPayNowDisplay)
      : null;

  // -- Scroll to top on mount and step change ---------------------------------
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [step]);

  // Site navbar is sticky z-50; checkout chrome sticks below it so Cart Summary stays visible.
  useLayoutEffect(() => {
    const siteNav = document.querySelector('[data-owb-site-nav="true"]');
    const measureSiteNav = () => {
      if (!siteNav) {
        setCheckoutStickyTop(0);
        return;
      }
      setCheckoutStickyTop(Math.max(0, Math.round(siteNav.getBoundingClientRect().height)));
    };
    measureSiteNav();
    window.addEventListener("resize", measureSiteNav);
    let ro = null;
    if (siteNav && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measureSiteNav);
      ro.observe(siteNav);
    }
    return () => {
      window.removeEventListener("resize", measureSiteNav);
      if (ro) ro.disconnect();
    };
  }, [step]);

  useEffect(() => {
    checkoutAttemptKeyRef.current = null;
    shouldEvaluateCodNudgeRef.current = false;
    setShowPrepaidSavingsPopup(false);
    setCodVsOnlineSavings(0);
    onlineFullPayableRef.current = null;
    codSavingsPrefetchKeyRef.current = null;
    setIsCouponManuallyApplied(false);
    if (couponCode) {
      dispatch(setCouponCode(""));
      setCouponInput("");
    }
  }, [selectedAddressId]);

  useEffect(() => {
    if (checkoutMode !== "online_full" || loading.quote) return;
    const onlinePayable = Number(quote?.amountPayable);
    if (Number.isFinite(onlinePayable) && onlinePayable >= 0) {
      onlineFullPayableRef.current = onlinePayable;
    }
  }, [checkoutMode, quote?.amountPayable, loading.quote]);

  // COD-vs-online savings badge only BEFORE user picks a payment option.
  // Never call POST /checkout/quote after selection — each quote request expires prior active quotes server-side.
  useEffect(() => {
    if (step !== 3 || loading.quote) return;
    if (checkoutMode != null) return;
    if (paymentOptionActivated) return;
    if (!selectedAddressId) return;
    if (!showCodOption) return;

    const onlinePayable = Number(quote?.amountPayable);
    if (!Number.isFinite(onlinePayable) || onlinePayable < 0) return;

    onlineFullPayableRef.current = onlinePayable;

    const prefetchKey = `${selectedAddressId}|${couponCode || ""}|${onlinePayable}`;
    if (codSavingsPrefetchKeyRef.current === prefetchKey) return;
    codSavingsPrefetchKeyRef.current = prefetchKey;

    const abortController = new AbortController();
    codSavingsPrefetchAbortRef.current = abortController;
    let cancelled = false;
    (async () => {
      try {
        const res = await axiosInstance.post(
          "/checkout/quote",
          {
            addressId: selectedAddressId,
            couponCode: isCouponManuallyApplied ? couponCode || undefined : undefined,
            paymentMethodHint: "cod",
            paymentPlan: "full",
            balanceCollection: "online",
            quotePurpose: "cod_comparison",
          },
          { signal: abortController.signal }
        );
        if (cancelled || !res.data?.success) return;
        const savings = computeCodVsOnlineSavings(
          res.data?.amountPayable,
          onlinePayable
        );
        setCodVsOnlineSavings(savings);
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        if (!cancelled) codSavingsPrefetchKeyRef.current = null;
      }
    })();

    return () => {
      cancelled = true;
      abortController.abort();
    };
  }, [
    step,
    checkoutMode,
    paymentOptionActivated,
    loading.quote,
    selectedAddressId,
    quote?.amountPayable,
    couponCode,
    isCouponManuallyApplied,
    showCodOption,
  ]);

  useEffect(() => {
    if (checkoutMode !== "cod") {
      setShowPrepaidSavingsPopup(false);
      return;
    }
    if (!shouldEvaluateCodNudgeRef.current || loading.quote) return;
    if (!quote || !Number.isFinite(Number(quote.amountPayable))) return;

    const codPayable = Number(quote.amountPayable);
    const onlinePayable = onlineFullPayableRef.current;
    const savings = computeCodVsOnlineSavings(codPayable, onlinePayable);

    shouldEvaluateCodNudgeRef.current = false;
    setCodVsOnlineSavings(savings);

    if (paymentPlan === "full" && savings > 0) {
      setShowPrepaidSavingsPopup(true);
    } else {
      setShowPrepaidSavingsPopup(false);
    }
  }, [checkoutMode, loading.quote, quote, paymentPlan]);

  useEffect(() => {
    dispatch(fetchCheckoutSettings());
  }, [dispatch]);

  useEffect(() => {
    if (!selectedAddressId) {
      setSddEligibility({ eligible: false, enabled: false, loading: false, pincode: null });
      setDeliveryMode("standard");
      return undefined;
    }

    let cancelled = false;
    setSddEligibility((prev) => ({ ...prev, loading: true }));

    (async () => {
      try {
        const res = await axiosInstance.get("/same-day-delivery/eligibility", {
          params: { addressId: selectedAddressId },
        });
        if (cancelled) return;
        const data = res.data?.data || {};
        const eligible = data.eligible === true;
        setSddEligibility({
          eligible,
          enabled: data.enabled === true,
          loading: false,
          pincode: data.pincode || null,
        });
        if (!eligible) {
          setDeliveryMode("standard");
        }
      } catch {
        if (cancelled) return;
        setSddEligibility({ eligible: false, enabled: false, loading: false, pincode: null });
        setDeliveryMode("standard");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedAddressId]);

  useEffect(() => {
    if (paymentPlan === "half" || paymentPlan === "seventy") {
      dispatch(setPaymentPlan("advance"));
      dispatch(setBalanceCollection("cod"));
    }
  }, [paymentPlan, dispatch]);

  useEffect(() => {
    if (!checkoutPolicy) return;
    if (
      !checkoutPolicy.partialPaymentEnabled &&
      (paymentPlan !== "full" || balanceCollection === "cod")
    ) {
      dispatch(setPaymentPlan("full"));
      dispatch(setBalanceCollection("online"));
    }
  }, [checkoutPolicy, paymentPlan, balanceCollection, dispatch]);

  // -- Fetch Razorpay key when online selected --------------------------------
  useEffect(() => {
    if (paymentMethod === "online" && !razorpayKey && !razorpayKeyLoading && !razorpayKeyError) {
      dispatch(getRazorpayKey());
    }
  }, [paymentMethod, razorpayKey, razorpayKeyLoading, razorpayKeyError, dispatch]);

  // -- Guard: empty cart ? home -----------------------------------------------
  useEffect(() => {
    if (!loading.quote && cartItems.length === 0 && !placedOrder) {
      navigate("/", { replace: true });
    }
  }, [cartItems.length, placedOrder, loading.quote, navigate]);

  useEffect(() => {
    if (error.quote?.message) {
      dispatch(fetchCart());
    }
  }, [error.quote?.message, dispatch]);

  useEffect(() => {
    if (step === 3) {
      dispatch(fetchAvailableCoupons());
    }
  }, [step, dispatch]);

  useEffect(() => {
    setCouponInput(couponCode || "");
  }, [couponCode]);

  // -- Cleanup on unmount -----------------------------------------------------
  useEffect(() => {
    return () => {
      dispatch(clearCheckoutErrors());
      dispatch(resetPaymentVerification());
    };
  }, [dispatch]);

  useEffect(() => {
    return () => {
      if (
        razorpayPaymentState === PAYMENT_STATE.SUCCESS ||
        razorpayPaymentState === PAYMENT_STATE.VERIFIED ||
        razorpayPaymentState === PAYMENT_STATE.FAILED
      ) {
        void finalizeRazorpayDismiss();
      }
    };
  }, [razorpayPaymentState]);

  // -- Handlers --------------------------------------------------------------

  const requestQuote = useCallback(
    async ({
      addressId = selectedAddressId,
      paymentHint = paymentMethod || "online",
      plan = paymentPlan,
      balance = balanceCollection,
      unwrap = false,
      forceRefresh = false,
      ...rest
    } = {}) => {
      const hasCouponOverride = Object.prototype.hasOwnProperty.call(rest, "coupon");
      const coupon = hasCouponOverride
        ? rest.coupon
        : (isCouponManuallyApplied ? (couponCode || undefined) : undefined);

      const hasBadgeOverride = Object.prototype.hasOwnProperty.call(rest, "badgeOfferId");
      const effectiveBadgeOfferId = hasBadgeOverride
        ? rest.badgeOfferId
        : (selectedBadgeOfferId || undefined);

      const hasPointsOverride = Object.prototype.hasOwnProperty.call(
        rest,
        "loyaltyPointsToRedeem"
      );
      const effectivePoints = hasPointsOverride
        ? rest.loyaltyPointsToRedeem
        : (useLoyaltyPoints ? loyaltyPointsToRedeem : 0);

      const hasCreditOverride = Object.prototype.hasOwnProperty.call(
        rest,
        "creditPointsToRedeem"
      );
      const effectiveCreditPoints = hasCreditOverride
        ? rest.creditPointsToRedeem
        : (useCreditPoints ? creditPointsToRedeem : 0);

      if (!addressId) {
        return null;
      }
      if (loading.quote) {
        if (unwrap) {
          throw new Error("Checkout totals are already refreshing. Please wait.");
        }
        return null;
      }

      const action = dispatch(
        fetchCheckoutQuote({
          addressId,
          couponCode: coupon == null ? undefined : coupon,
          badgeOfferId: effectiveBadgeOfferId || undefined,
          loyaltyPointsToRedeem:
            effectivePoints && Number(effectivePoints) > 0
              ? Number(effectivePoints)
              : undefined,
          creditPointsToRedeem:
            effectiveCreditPoints && Math.floor(Number(effectiveCreditPoints)) > 0
              ? Math.floor(Number(effectiveCreditPoints))
              : undefined,
          paymentMethodHint: paymentHint,
          paymentPlan: plan,
          balanceCollection: balance,
          forceRefresh,
          ...(deliveryMode === "same_day" ? { deliveryMode: "same_day" } : {}),
        })
      );

      if (!unwrap) {
        return action;
      }

      return action.unwrap();
    },
    [
      dispatch,
      selectedAddressId,
      isCouponManuallyApplied,
      couponCode,
      selectedBadgeOfferId,
      useLoyaltyPoints,
      loyaltyPointsToRedeem,
      useCreditPoints,
      creditPointsToRedeem,
      paymentMethod,
      paymentPlan,
      balanceCollection,
      loading.quote,
      deliveryMode,
    ]
  );

  useEffect(() => {
    const isOnlineFullSettled =
  !loading.quote &&
  quote?.amountPayable != null &&
  (paymentMethod === "online" || paymentMethod == null) &&
  paymentPlan === "full" &&
  balanceCollection === "online";

    if (isOnlineFullSettled) {
      lastKnownOnlineAmountRef.current = quote.amountPayable;
      setOnlineFullDisplayAmount(quote.amountPayable);
    }
  }, [quote, loading.quote, paymentMethod, paymentPlan, balanceCollection]);

  useEffect(() => {
    if (step !== 3 || !checkoutPolicy) return;

    const onlyOnlineAvailable =
      !checkoutPolicy.codEnabled && !checkoutPolicy.partialPaymentEnabled;

    if (onlyOnlineAvailable && paymentMethod == null) {
      dispatch(setPaymentMethod("online"));
      dispatch(setPaymentPlan("full"));
      dispatch(setBalanceCollection("online"));
      setPaymentOptionActivated(true);
      requestQuote({ paymentHint: "online", plan: "full", balance: "online" });
    }
  }, [step, checkoutPolicy, paymentMethod, dispatch, requestQuote]);

  useEffect(() => {
    if (step !== 3 || !isSameDayDelivery) return;
    if (paymentMethod !== "online" || paymentPlan !== "full" || balanceCollection !== "online") {
      dispatch(setPaymentMethod("online"));
      dispatch(setPaymentPlan("full"));
      dispatch(setBalanceCollection("online"));
    }
    if (!paymentOptionActivated && quoteId && quote && !loading.quote) {
      activePaymentQuoteIdRef.current = quoteId;
      setPaymentOptionActivated(true);
    }
  }, [
    step,
    isSameDayDelivery,
    paymentMethod,
    paymentPlan,
    balanceCollection,
    paymentOptionActivated,
    quoteId,
    quote,
    loading.quote,
    dispatch,
  ]);

  // Keep activePaymentQuoteIdRef synced whenever quote refreshes (e.g. coupon/referral/points/badge) after payment selection
  useEffect(() => {
    if (step === 3 && paymentOptionActivated && quoteId && quote && !loading.quote) {
      activePaymentQuoteIdRef.current = quoteId;
    }
  }, [step, paymentOptionActivated, quoteId, quote, loading.quote]);

  useEffect(() => {
    if (!checkoutPolicy) return;

    if (!checkoutPolicy.codEnabled && paymentMethod === "cod") {
      dispatch(setPaymentMethod("online"));
      dispatch(setPaymentPlan("full"));
      dispatch(setBalanceCollection("online"));
      requestQuote({ paymentHint: "online", plan: "full", balance: "online" });
      return;
    }

    if (
      !checkoutPolicy.partialPaymentEnabled &&
      (paymentPlan === "advance" || balanceCollection === "cod")
    ) {
      dispatch(setPaymentMethod("online"));
      dispatch(setPaymentPlan("full"));
      dispatch(setBalanceCollection("online"));
      requestQuote({ paymentHint: "online", plan: "full", balance: "online" });
    }
  }, [checkoutPolicy, paymentMethod, paymentPlan, balanceCollection, dispatch, requestQuote]);

  // RazorpayCheckout mounts with a stale `onClose` if we pass an inline async handler; keep latest logic in a ref.
  useEffect(() => {
    gatewayDismissHandlerRef.current = async () => {
      if (gatewayDismissRecoveryInFlight.current) {
        return;
      }
      gatewayDismissRecoveryInFlight.current = true;

      try {
        setShowRazorpay(false);
        setRazorpayOrderData(null);
        setRazorpayPaymentState(PAYMENT_STATE.CANCELLED);

        const oid = placedOrder?.order?.orderId;
        if (!oid) {
          setRazorpayPaymentState(PAYMENT_STATE.IDLE);
          return;
        }

        try {
          await dispatch(abandonOnlineCheckout(oid)).unwrap();
          // Refresh Store Credit & Loyalty Points wallets after abandon restores held points
          getMyCreditPoints().then((r) => { if (r?.points) setCreditWallet(r.points); }).catch(() => {});
          getMyLoyaltyPoints().then((r) => { if (r?.points) setLoyaltyWallet(r.points); }).catch(() => {});
        } catch (err) {
          const msg =
            err?.message ||
            "Could not return to checkout. Your order may still be pending.";
          toast.error(msg, { theme: "dark" });
          toast.info("You can complete payment from My orders if this keeps happening.", {
            theme: "dark",
          });
          setRazorpayPaymentState(PAYMENT_STATE.IDLE);
          return;
        }

        checkoutAttemptKeyRef.current = null;
        dispatch(resetQuote());
        dispatch(resetPaymentVerification());
        dispatch(setPaymentMethod(null));
        dispatch(setPaymentPlan("full"));
        dispatch(setBalanceCollection("online"));
        setPaymentOptionActivated(false);
        activePaymentQuoteIdRef.current = null;

        let cartOk = false;
        let lastCartErr = null;
        for (let attempt = 0; attempt < 3; attempt += 1) {
          try {
            await dispatch(fetchCart()).unwrap();
            cartOk = true;
            break;
          } catch (e) {
            lastCartErr = e;
            if (attempt < 2) {
              await new Promise((r) => setTimeout(r, 150 * (attempt + 1)));
            }
          }
        }
        if (!cartOk) {
          console.error("[checkout] fetchCart after abandon failed", lastCartErr);
          toast.error(
            "Your order was released on the server, but this page could not reload your bag. Please refresh the browser.",
            { theme: "dark", autoClose: 8000 }
          );
          dispatch(clearPlacedOrderForDismissedGateway());
          setRazorpayPaymentState(PAYMENT_STATE.IDLE);
          return;
        }

        dispatch(clearPlacedOrderForDismissedGateway());
        setRazorpayPaymentState(PAYMENT_STATE.IDLE);
        toast.success(
          "Payment window closed. Your bag was restored — choose a payment option, then place order.",
          { theme: "dark", autoClose: 5000 }
        );
      } finally {
        gatewayDismissRecoveryInFlight.current = false;
        setIsRecoveringCheckout(false);
      }
    };
  }, [
    dispatch,
    placedOrder,
    selectedAddressId,
    step,
    requestQuote,
  ]);

  const handleQuoteRefreshAfterCartMutation = useCallback(async () => {
    checkoutAttemptKeyRef.current = null;
    dispatch(resetQuote());

    if (!selectedAddressId || (step !== 2 && step !== 3)) {
      return;
    }

    try {
      await requestQuote({ unwrap: true });
      toast.info("Checkout totals refreshed.", { theme: "dark" });
    } catch (refreshError) {
      toast.error(refreshError?.message || "Could not refresh checkout totals", { theme: "dark" });
    }
  }, [dispatch, requestQuote, selectedAddressId, step]);

  const handleStep1Next = () => {
    if (loading.quote) return;
    if (!selectedAddressId) {
      toast.error("Please select a delivery address", { theme: "dark" });
      return;
    }
    if (isSameDayDelivery && !sddEligibility.eligible) {
      toast.error("Same day delivery is not available for this pincode.", { theme: "dark" });
      setDeliveryMode("standard");
      return;
    }
    if (isSameDayDelivery) {
      dispatch(setPaymentMethod("online"));
      dispatch(setPaymentPlan("full"));
      dispatch(setBalanceCollection("online"));
      setStep(2);
      requestQuote({ paymentHint: "online", plan: "full", balance: "online" });
      return;
    }
    setStep(2);
    requestQuote(quoteParamsForPaymentSelection({ paymentMethod, paymentPlan, balanceCollection }));
  };

  const handleStep2Next = () => {
    if (loading.quote) return;
    if (!quote) {
      toast.error("Please wait for order totals to load", { theme: "dark" });
      return;
    }
    if (isSameDayDelivery) {
      dispatch(setPaymentMethod("online"));
      dispatch(setPaymentPlan("full"));
      dispatch(setBalanceCollection("online"));
      if (quoteId) {
        activePaymentQuoteIdRef.current = quoteId;
        setPaymentOptionActivated(true);
      }
      setStep(3);
      return;
    }
    dispatch(setPaymentMethod(null));
    dispatch(setPaymentPlan("full"));
    dispatch(setBalanceCollection("online"));
    setPaymentOptionActivated(false);
    activePaymentQuoteIdRef.current = null;
    codSavingsPrefetchKeyRef.current = null;
    codSavingsPrefetchAbortRef.current?.abort();
    codSavingsPrefetchAbortRef.current = null;
    setStep(3);
  };

  const cancelCodSavingsPrefetch = () => {
    codSavingsPrefetchAbortRef.current?.abort();
    codSavingsPrefetchAbortRef.current = null;
    codSavingsPrefetchKeyRef.current = null;
  };

  const selectCheckoutPaymentMode = async (mode) => {
    if (isSameDayDelivery && mode !== "online_full") {
      toast.info("Same day delivery accepts full online payment only.", { theme: "dark" });
      return;
    }
    if (isRecoveringCheckout || gatewayDismissRecoveryInFlight.current) {
      toast.info("Restoring your bag after payment was closed. Please wait a moment.", {
        theme: "dark",
      });
      return;
    }
    cancelCodSavingsPrefetch();
    checkoutAttemptKeyRef.current = null;
    shouldEvaluateCodNudgeRef.current = mode === "cod";
    if (mode !== "cod") {
      setShowPrepaidSavingsPopup(false);
    }
    if (mode === "cod") {
      const onlinePayable = Number(quote?.amountPayable);
      if (
        paymentMethod !== "cod" &&
        paymentPlan === "full" &&
        Number.isFinite(onlinePayable) &&
        onlinePayable >= 0
      ) {
        onlineFullPayableRef.current = onlinePayable;
      }
      dispatch(setPaymentMethod("cod"));
      dispatch(setPaymentPlan("full"));
      dispatch(setBalanceCollection("online"));
    } else if (mode === "online_full") {
      dispatch(setPaymentMethod("online"));
      dispatch(setPaymentPlan("full"));
      dispatch(setBalanceCollection("online"));
    } else if (mode === "advance_cod") {
      dispatch(setPaymentMethod("online"));
      dispatch(setPaymentPlan("advance"));
      dispatch(setBalanceCollection("cod"));
    }
    if (!selectedAddressId) return;

    dispatch(resetQuote());
    const quoteParams =
      mode === "cod"
        ? { paymentHint: "cod", plan: "full", balance: "online" }
        : mode === "advance_cod"
          ? { paymentHint: "online", plan: "advance", balance: "cod" }
          : { paymentHint: "online", plan: "full", balance: "online" };

    try {
      const quoteResult = await requestQuote({
        addressId: selectedAddressId,
        ...quoteParams,
        unwrap: true,
        forceRefresh: true,
      });
      activePaymentQuoteIdRef.current = quoteResult?.quoteId || null;
      setPaymentOptionActivated(true);
    } catch (err) {
      toast.error(err?.message || "Could not refresh totals for this payment option.", {
        theme: "dark",
      });
      dispatch(setPaymentMethod(null));
      setPaymentOptionActivated(false);
      activePaymentQuoteIdRef.current = null;
    }
  };

  const handleApplyCoupon = async (inputCode) => {
    const normalized = String(inputCode || "").trim().toUpperCase();
    if (!normalized) {
      toast.error("Please enter a coupon or referral code", { theme: "dark" });
      return;
    }
    if (!selectedAddressId) {
      toast.error("Please select address first", { theme: "dark" });
      return;
    }

    const applyValidatedCode = async (label, referralMeta = null) => {
      setIsCouponManuallyApplied(true);
      setAppliedReferralInfo(referralMeta);
      dispatch(setCouponCode(normalized));
      // 5-way exclusivity: clear badgeOfferId, loyaltyPointsToRedeem & creditPointsToRedeem
      setSelectedBadgeOfferId("");
      setUseLoyaltyPoints(false);
      setPointsSliderValue(0);
      dispatch(setLoyaltyPointsToRedeem(0));
      setUseCreditPoints(false);
      setCreditInputValue(0);
      dispatch(setCreditPointsToRedeem(0));
      await requestQuote({
        coupon: normalized,
        badgeOfferId: "",
        loyaltyPointsToRedeem: 0,
        creditPointsToRedeem: 0,
        unwrap: true,
      });
      toast.success(`${label} ${normalized} applied`, { theme: "dark" });
    };

    if (isReferralCodeFormat(normalized)) {
      setReferralValidating(true);
      try {
        const res = await validateReferralCode({ code: normalized, useServercart: true });
        if (!res?.success || !res?.valid) {
          throw new Error(res?.message || "Invalid referral code");
        }
        await applyValidatedCode("Referral code", {
          code: res.code || normalized,
          discount: Number(res.discount ?? 0),
          discountType: res.discountType,
          discountValue: res.discountValue,
          message: res.message,
        });
      } catch (err) {
        toast.error(
          err?.response?.data?.message || err?.message || "Referral code is not valid",
          { theme: "dark" }
        );
      } finally {
        setReferralValidating(false);
      }
      return;
    }

    try {
      await dispatch(validateCouponCode({ couponCode: normalized })).unwrap();
      await applyValidatedCode("Coupon", null);
    } catch (couponErr) {
      // Fallback: check if user entered a custom referral code
      setReferralValidating(true);
      try {
        const res = await validateReferralCode({ code: normalized, useServercart: true });
        if (res?.success && res?.valid) {
          await applyValidatedCode("Referral code", {
            code: res.code || normalized,
            discount: Number(res.discount ?? 0),
            discountType: res.discountType,
            discountValue: res.discountValue,
            message: res.message,
          });
          return;
        }
        toast.error(res?.message || couponErr?.message || "Code is not valid", { theme: "dark" });
      } catch (refErr) {
        const msg =
          refErr?.response?.data?.message ||
          couponErr?.message ||
          "Coupon or referral code is not valid";
        toast.error(msg, { theme: "dark" });
      } finally {
        setReferralValidating(false);
      }
    }
  };

  const handleRemoveCoupon = async () => {
    if (!selectedAddressId) return;
    setIsCouponManuallyApplied(false);
    setAppliedReferralInfo(null);
    dispatch(setCouponCode(""));
    try {
      await requestQuote({ coupon: null, unwrap: true });
      toast.info("Coupon removed", { theme: "dark" });
    } catch (err) {
      toast.error(err?.message || "Could not refresh totals", { theme: "dark" });
    }
  };

  const handleApplyBadgeOffer = async (offerId) => {
    if (!offerId) return;
    if (!selectedAddressId) {
      toast.error("Please select address first", { theme: "dark" });
      return;
    }
    setBadgeValidating(true);
    try {
      const res = await validateBadgeOffer(offerId, { useServercart: true });
      if (res && res.valid === false) {
        throw new Error(res?.message || "Badge offer is not eligible for this cart");
      }
      // 5-way exclusivity: clear coupon/referral, loyalty points & credit points
      setIsCouponManuallyApplied(false);
      dispatch(setCouponCode(""));
      setUseLoyaltyPoints(false);
      setPointsSliderValue(0);
      dispatch(setLoyaltyPointsToRedeem(0));
      setUseCreditPoints(false);
      setCreditInputValue(0);
      dispatch(setCreditPointsToRedeem(0));
      setSelectedBadgeOfferId(offerId);
      await requestQuote({
        coupon: null,
        badgeOfferId: offerId,
        loyaltyPointsToRedeem: 0,
        creditPointsToRedeem: 0,
        unwrap: true,
      });
      toast.success(res?.message || "Member badge offer applied!", { theme: "dark" });
    } catch (err) {
      toast.error(
        err?.response?.data?.message || err?.message || "Could not apply badge offer",
        { theme: "dark" }
      );
    } finally {
      setBadgeValidating(false);
    }
  };

  const handleRemoveBadgeOffer = async () => {
    if (!selectedAddressId) return;
    setSelectedBadgeOfferId("");
    try {
      await requestQuote({ badgeOfferId: "", unwrap: true });
      toast.info("Badge offer removed", { theme: "dark" });
    } catch (err) {
      toast.error(err?.message || "Could not refresh totals", { theme: "dark" });
    }
  };

  // -- Add address directly (no UserAddress page) ----------------------------
  const handleAddAddressSubmit = async (formData) => {
    try {
      await dispatch(addAddress(formData)).unwrap();
      toast.success("Address added!", { theme: "dark" });
      setShowAddressModal(false);
      dispatch(clearAddressErrors());
    } catch (e) {
      const detail =
        Array.isArray(e?.errors) && e.errors.length
          ? e.errors.map((x) => x.message).filter(Boolean).join(" ")
          : "";
      toast.error(detail || e?.message || "Failed to save address", { theme: "dark" });
    }
  };

  const handleAddAddressClose = () => {
    setShowAddressModal(false);
    dispatch(clearAddressErrors());
  };

  // -- Place order � guarded against double-fire -----------------------------
  const handlePlaceOrder = async () => {
    // Guard: prevent double-click / multiple calls
    if (placeOrderInFlight.current || isPlacingOrder) return;
    if (isRecoveringCheckout || gatewayDismissRecoveryInFlight.current) {
      toast.info("Restoring your bag after payment was closed. Please wait a moment.", {
        theme: "dark",
      });
      return;
    }
    if (placedOrder?.order?.orderId && paymentMethod === "online") {
      toast.info("Please wait — your previous payment attempt is still being cleared.", {
        theme: "dark",
      });
      return;
    }
    if (loading.quote) {
      toast.error("Totals are refreshing — please wait, then try again.", { theme: "dark" });
      return;
    }
    if (!quoteId || !quote || !selectedAddressId) {
      toast.error("Select a payment option to refresh totals, then try again.", { theme: "dark" });
      return;
    }
    if (
      activePaymentQuoteIdRef.current &&
      String(quoteId) !== String(activePaymentQuoteIdRef.current)
    ) {
      toast.error("Totals are refreshing — please wait, then try again.", { theme: "dark" });
      return;
    }
    if (!paymentOptionActivated) {
      toast.error("Please select a payment option first.", { theme: "dark" });
      return;
    }
    if (!paymentMethod) {
      toast.error("Please select a payment method before placing your order.", { theme: "dark" });
      return;
    }
    if (isSameDayDelivery) {
      if (!sddEligibility.eligible) {
        toast.error("Same day delivery is not available for this pincode.", { theme: "dark" });
        return;
      }
      if (paymentMethod !== "online" || paymentPlan !== "full") {
        toast.error("Same day delivery requires full online payment.", { theme: "dark" });
        return;
      }
    }

    placeOrderInFlight.current = true;
    setIsPlacingOrder(true);

    let quoteConfirmedThisAttempt = false;

    try {
      const idempotencyKey =
        checkoutAttemptKeyRef.current || createCheckoutAttemptKey();
      checkoutAttemptKeyRef.current = idempotencyKey;

      const advancePercentForApi =
        paymentMethod === "online" && paymentPlan !== "full" && policyPartialPercent != null
          ? policyPartialPercent
          : undefined;

      // Step 1: Confirm quote
      const confirmResult = await dispatch(confirmCheckoutQuote({
        quoteId,
        paymentMethod,
        paymentPlan,
        paymentAdvancePercent: advancePercentForApi,
        balanceCollection,
        ...(isSameDayDelivery ? { deliveryMode: "same_day" } : {}),
      })).unwrap();
      quoteConfirmedThisAttempt = true;

      // Step 2: Place order
      const nextPayload = confirmResult?.next?.payload || {};
      const confirmedBenefit = {};
      if (nextPayload.badgeOfferId) {
        confirmedBenefit.badgeOfferId = nextPayload.badgeOfferId;
      } else if (nextPayload.referralCode) {
        confirmedBenefit.referralCode = nextPayload.referralCode;
      } else if (nextPayload.couponCode) {
        confirmedBenefit.couponCode = nextPayload.couponCode;
      } else if (nextPayload.loyaltyPointsToRedeem > 0) {
        confirmedBenefit.loyaltyPointsToRedeem = nextPayload.loyaltyPointsToRedeem;
      } else if (nextPayload.creditPointsToRedeem > 0) {
        confirmedBenefit.creditPointsToRedeem = nextPayload.creditPointsToRedeem;
      } else if (selectedBadgeOfferId) {
        confirmedBenefit.badgeOfferId = selectedBadgeOfferId;
      } else if (isCouponManuallyApplied && couponCode) {
        if (isReferralCodeFormat(couponCode)) {
          confirmedBenefit.referralCode = couponCode;
        } else {
          confirmedBenefit.couponCode = couponCode;
        }
      } else if (useLoyaltyPoints && loyaltyPointsToRedeem > 0) {
        confirmedBenefit.loyaltyPointsToRedeem = Math.floor(Number(loyaltyPointsToRedeem));
      } else if (useCreditPoints && creditPointsToRedeem > 0) {
        confirmedBenefit.creditPointsToRedeem = Math.floor(Number(creditPointsToRedeem));
      }

      const orderResult = await dispatch(placeOrder({
        addressId: selectedAddressId,
        paymentMethod,
        quoteId: nextPayload.quoteId || confirmResult.quoteId || quoteId,
        ...confirmedBenefit,
        onlinePaymentMode: paymentPlan,
        paymentAdvancePercent: advancePercentForApi,
        balanceCollection,
        idempotencyKey,
        ...(isSameDayDelivery ? { deliveryMode: "same_day" } : {}),
      })).unwrap();

      // Step 3: Handle by payment method
      if (paymentMethod === "cod") {
              await new Promise(resolve => setTimeout(resolve, 4000))
        toast.success("?? Order placed successfully!", { theme: "dark", autoClose: 3000 });
        checkoutAttemptKeyRef.current = null;
        setTimeout(() => {
          dispatch(resetCheckout());
          navigate("/account/userorders", {
            state: { justPlaced: true }
          });
        }, 1500);
      } else if (paymentMethod === "online") {
        if (!orderResult.razorpayOrder) {
          throw new Error(
            orderResult.razorpayErrorDetail?.description ||
            "Failed to initiate payment. Please try again."
          );
        }
        let gatewayKey = razorpayKey;
        if (!gatewayKey) {
          try {
            gatewayKey = await dispatch(getRazorpayKey()).unwrap();
          } catch (keyErr) {
            throw new Error(
              keyErr?.message || "Payment gateway not available. Please use COD or try again later."
            );
          }
        }
        if (!gatewayKey) {
          throw new Error("Payment gateway not configured. Please use COD.");
        }
        setRazorpayPaymentState(PAYMENT_STATE.IDLE);
        setRazorpayOrderData(orderResult.razorpayOrder);
        setShowRazorpay(true);
      }
    } catch (e) {
      const msg = e?.message || "Failed to place order";
      if (quoteConfirmedThisAttempt) {
        dispatch(resetQuote());
      }
      if (isQuoteRefreshError(e?.code)) {
        checkoutAttemptKeyRef.current = null;
        dispatch(resetQuote());
        setPaymentOptionActivated(false);
        activePaymentQuoteIdRef.current = null;
        toast.info(
          e?.code === "QUOTE_NOT_FOUND"
            ? "Checkout session expired — select your payment option again."
            : msg,
          { theme: "dark" }
        );
        dispatch(setPaymentMethod(null));
      } else if (e?.code === "IDEMPOTENCY_REQUEST_IN_PROGRESS") {
        toast.info("Your order is already being processed. Please wait a moment.", { theme: "dark" });
      } else if (e?.code === "IDEMPOTENCY_KEY_REUSED") {
        checkoutAttemptKeyRef.current = null;
        toast.error("Checkout session changed. Please place the order again.", { theme: "dark" });
      } else if (e?.code === "MISSING_RAZORPAY_ENV") {
        toast.error("Payment not configured. Please use COD for now.", { theme: "dark" });
      } else {
        toast.error(msg, { theme: "dark" });
      }
      setPaymentError(msg);
      setShowPaymentErrorModal(true);
    } finally {
      setIsPlacingOrder(false);
      placeOrderInFlight.current = false;
    }
  };

  // -- Razorpay callbacks -----------------------------------------------------

  const handleRazorpaySuccess = async (response) => {
    // paymentState is already "success" (set inside RazorpayCheckout before this fires)
    // Razorpay modal may or may not have closed — either way we show verification overlay
    setShowRazorpay(false);
    window.setTimeout(() => {
      void finalizeRazorpayDismiss();
    }, 400);
    try {
      const currentOrderId = placedOrder?.order?.orderId || response.notes?.orderId;
      if (!currentOrderId) throw new Error("Order ID not found. Please contact support.");

      await dispatch(verifyRazorpayPayment({
        razorpay_order_id: response.razorpay_order_id,
        razorpay_payment_id: response.razorpay_payment_id,
        razorpay_signature: response.razorpay_signature,
        orderId: currentOrderId,
      })).unwrap();

      setRazorpayPaymentState(PAYMENT_STATE.VERIFIED);
      checkoutAttemptKeyRef.current = null;

      toast.success("✅ Payment verified! Order confirmed.", { theme: "dark", autoClose: 3000 });
      setTimeout(() => {
        void finalizeRazorpayDismiss().finally(() => {
          dispatch(resetCheckout());
          navigate("/account/userorders", { state: { justPlaced: true } });
        });
      }, 1500);
    } catch (err) {
      setRazorpayPaymentState(PAYMENT_STATE.FAILED);
      const verificationMessage = err?.code === "PAYMENT_NOT_CAPTURED_YET"
        ? "Payment is received but capture is still pending. Please wait a moment and check your orders again."
        : (err?.message || "Payment verification failed. Please contact support.");
      setPaymentError(verificationMessage);
      setShowPaymentErrorModal(true);
    }
  };

  const handleRazorpayFailure = (error) => {
    markRazorpaySessionClosed();
    setShowRazorpay(false);
    setRazorpayOrderData(null);
    setRazorpayPaymentState(PAYMENT_STATE.FAILED);
    setShowPaymentErrorModal(false);
    setPaymentError(null);
    void finalizeRazorpayDismiss();

    const msg =
      typeof error === "string"
        ? error
        : error?.error?.description || error?.message || "Payment failed. Please try again.";
    const isGatewayInitFailure = /browser is not supported|failed to initialize|failed to load payment gateway|invalid payment order/i.test(
      msg
    );
    if (isGatewayInitFailure) {
      toast.error(msg, { theme: "dark" });
      void gatewayDismissHandlerRef.current();
      return;
    }

    toast.error(msg, { theme: "dark" });
    checkoutAttemptKeyRef.current = null;
  };

  const handleRazorpayRecoveryStart = useCallback(() => {
    setIsRecoveringCheckout(true);
  }, []);

  const handleRazorpayClose = useCallback(() => {
    setShowPaymentErrorModal(false);
    setPaymentError(null);
    setShowRazorpay(false);
    setRazorpayOrderData(null);
    void gatewayDismissHandlerRef.current();
  }, []);

  const handleRetryPayment = async () => {
    setShowPaymentErrorModal(false);
    setPaymentError(null);
    setRazorpayPaymentState(PAYMENT_STATE.IDLE);
    checkoutAttemptKeyRef.current = null;
    dispatch(resetQuote());
    setPaymentOptionActivated(false);
    activePaymentQuoteIdRef.current = null;
    dispatch(setPaymentMethod(null));
    toast.info("Select your payment option again, then place order.", { theme: "dark" });
  };

  const handleSwitchToPrepaidFromPopup = () => {
    setShowPrepaidSavingsPopup(false);
    selectCheckoutPaymentMode("online_full");
  };

  const handleContinueCodFromPopup = () => {
    setShowPrepaidSavingsPopup(false);
  };

  const isOnlineFullQuoteLoading =
    loading.quote &&
    paymentMethod === "online" &&
    paymentPlan === "full" &&
    balanceCollection === "online";

  // -- Derived button state ---------------------------------------------------
  const isPlaceOrderDisabled =
    !quote ||
    !quoteId ||
    !paymentMethod ||
    !paymentOptionActivated ||
    loading.quote ||
    loading.confirm ||
    loading.placeOrder ||
    loading.abandonCheckout ||
    isPlacingOrder ||
    isRecoveringCheckout ||
    paymentVerification.loading ||
    Boolean(placedOrder?.order?.orderId) ||
    (paymentMethod === "online" &&
      (!razorpayKey || razorpayKeyLoading || Boolean(razorpayKeyError)));
  const couponApplyDisabled =
    !selectedAddressId ||
    step !== 3 ||
    loading.quote ||
    cartItems.length === 0 ||
    couponValidation.loading ||
    !String(couponInput || "").trim();
  const couponShortfallInr =
    couponValidation.error?.code === "COUPON_MIN_ORDER_NOT_MET"
      ? Number(couponValidation.error?.details?.shortfallInr || 0)
      : 0;

  // -- Success screens --------------------------------------------------------
  if (placedOrder?.order && paymentMethod === "cod" && !paymentVerification.loading) {
    return (
      <OrderSuccess
        order={{ ...placedOrder.order, paymentMethod: placedOrder.paymentMethod }}
        onViewOrders={() => { dispatch(resetCheckout()); navigate("/account/userorders"); }}
      />
    );
  }

  // -- Main render ------------------------------------------------------------
  return (
    <div className="min-h-screen" style={{ background: "#FFFBF4" }}>

      {/* BACK header — scrolls away (not sticky) */}
      <header
        ref={checkoutHeaderRef}
        className="flex items-center justify-between px-4"
        style={{ background: "#fff", borderBottom: "1px solid #f0e8d8", height: 56 }}
      >
        <button
          onClick={() => {
            if (step === 1) navigate(-1);
            else setStep(step - 1);
          }}
          className="flex items-center gap-1.5 cursor-pointer transition-colors"
          style={{ background: "none", border: "none", color: "#9ca3af" }}
          onMouseEnter={e => e.currentTarget.style.color = "#111"}
          onMouseLeave={e => e.currentTarget.style.color = "#9ca3af"}
        >
          <ArrowLeft size={18} />
          <span className="font-black text-xs uppercase tracking-widest">
            {step === 1 ? "Cart" : "Back"}
          </span>
        </button>

        <span className="font-black text-lg select-none" style={{ letterSpacing: "-0.02em" }}>
          <span style={{ color: "#111" }}>Offer</span>
          <span style={{ color: "#F7A221" }}>Wale</span>
          <span style={{ color: "#111" }}>Baba</span>
        </span>

        <div style={{ width: 72 }} />
      </header>

      <StepIndicator
        step={step}
        onGoToStep={(n) => {
          if (n < step) setStep(n);
        }}
      />

      {/* Only Cart Summary sticks under site navbar — not the BACK header */}
      {step === 3 ? (
        <div
          className="sticky z-40 px-4 pt-2 pb-2.5"
          style={{
            top: checkoutStickyTop,
            background: "#FFFBF4",
            borderBottom: "1px solid #f0e8d8",
          }}
        >
          <div style={{ maxWidth: 520, margin: "0 auto", width: "100%" }}>
            <CartSummaryCompact
              quote={quote}
              quoteLoading={loading.quote}
              shippingDeferred={!isSameDayDelivery && !paymentOptionActivated}
              showShipping={
                !isSameDayDelivery &&
                paymentOptionActivated &&
                !loading.quote &&
                quote != null
              }
              showPartial={
                checkoutMode === "advance_cod" &&
                paymentOptionActivated &&
                !loading.quote &&
                partialPayNowDisplay != null &&
                partialBalanceDisplay != null
              }
              payNow={partialPayNowDisplay}
              balanceCod={partialBalanceDisplay}
              partialPercentLabel={
                policyPartialPercent != null ? formatPercentLabel(policyPartialPercent) : null
              }
            />
          </div>
        </div>
      ) : null}

      {/* -- Body -- */}
      <div className="px-4 py-5 space-y-4" style={{ maxWidth: 520, margin: "0 auto" }}>

        {/* Global error */}
        {(error.quote || error.confirm || error.placeOrder) && (
          <div className="flex items-start gap-3 px-4 py-3 rounded-2xl"
            style={{ background: "#fff5f5", border: "1px solid #fed7d7" }}>
            <AlertCircle size={15} style={{ color: "#ef4444" }} className="flex-shrink-0 mt-0.5" />
            <p className="flex-1 text-xs font-bold" style={{ color: "#b91c1c" }}>
              {error.placeOrder?.message || error.confirm?.message || error.quote?.message}
            </p>
            <button onClick={() => dispatch(clearCheckoutErrors())} className="cursor-pointer"
              style={{ background: "none", border: "none", color: "#fca5a5" }}>
              <X size={14} />
            </button>
          </div>
        )}

        {/* ------------------------------------------------------
            STEP 1 � ADDRESS
        ------------------------------------------------------ */}
        {step === 1 && (
          <div className="p-4 space-y-4"
            style={{ background: "#fff", border: "1px solid #f0e8d8", borderRadius: 20 }}>
            {/* Header */}
            <div className="flex items-center gap-3">
              <div className="flex items-center justify-center font-black flex-shrink-0"
                style={{
                  width: 30, height: 30, borderRadius: "50%",
                  background: "#F7A221", color: "#111", fontSize: 14,
                }}>
                1
              </div>
              <h2 className="font-black text-base" style={{ color: "#111" }}>
                Delivery Address
              </h2>
            </div>

            <AddressSelector onAddAddress={() => setShowAddressModal(true)} />

            <div className="space-y-2.5 pt-1">
              <p className="font-black uppercase" style={{ fontSize: 10, color: "#c27c00", letterSpacing: "0.06em" }}>
                Delivery Option
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setDeliveryMode("standard")}
                  className="text-left cursor-pointer transition-all"
                  style={{
                    padding: "13px 14px 12px",
                    borderRadius: 16,
                    border: `2px solid ${!isSameDayDelivery ? "#F7A221" : "#f0e8d8"}`,
                    background: !isSameDayDelivery
                      ? "linear-gradient(180deg, #FFF8E8 0%, #FFFFFF 100%)"
                      : "#fff",
                    boxShadow: !isSameDayDelivery ? "0 4px 14px rgba(247, 162, 33, 0.22)" : "none",
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className="flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: "50%",
                        border: `2px solid ${!isSameDayDelivery ? "#F7A221" : "#e5d5b8"}`,
                        background: !isSameDayDelivery ? "#F7A221" : "#fff",
                      }}
                    >
                      {!isSameDayDelivery && (
                        <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#111" }} />
                      )}
                    </div>
                    <div
                      className="flex items-center justify-center shrink-0"
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: !isSameDayDelivery ? "#F7A221" : "#FFF4DC",
                      }}
                    >
                      <Truck size={16} style={{ color: !isSameDayDelivery ? "#111" : "#c27c00" }} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-[13px] leading-tight" style={{ color: "#111" }}>
                        Standard Delivery
                      </p>
                      <p className="text-[11px] mt-0.5 leading-snug" style={{ color: "#b45309" }}>
                        Standard courier delivery across India
                      </p>
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  disabled={sddEligibility.loading || !sddEligibility.eligible}
                  onClick={() => {
                    if (!sddEligibility.eligible) return;
                    setDeliveryMode("same_day");
                  }}
                  className="text-left transition-all"
                  style={{
                    padding: "13px 14px 12px",
                    borderRadius: 16,
                    border: `2px solid ${isSameDayDelivery ? "#F7A221" : "#f0e8d8"}`,
                    background: isSameDayDelivery
                      ? "linear-gradient(180deg, #FFF8E8 0%, #FFFFFF 100%)"
                      : "#fff",
                    boxShadow: isSameDayDelivery ? "0 4px 14px rgba(247, 162, 33, 0.22)" : "none",
                    opacity: sddEligibility.eligible ? 1 : 0.55,
                    cursor: sddEligibility.eligible ? "pointer" : "not-allowed",
                  }}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className="flex items-center justify-center shrink-0 mt-0.5"
                      style={{
                        width: 16,
                        height: 16,
                        borderRadius: "50%",
                        border: `2px solid ${isSameDayDelivery ? "#F7A221" : "#e5d5b8"}`,
                        background: isSameDayDelivery ? "#F7A221" : "#fff",
                      }}
                    >
                      {isSameDayDelivery && (
                        <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#111" }} />
                      )}
                    </div>
                    <div
                      className="flex items-center justify-center shrink-0"
                      style={{
                        width: 34,
                        height: 34,
                        borderRadius: 10,
                        background: isSameDayDelivery ? "#F7A221" : "#FFF4DC",
                      }}
                    >
                      <Clock size={16} style={{ color: isSameDayDelivery ? "#111" : "#c27c00" }} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-black text-[13px] leading-tight" style={{ color: "#111" }}>
                        Same Day Delivery
                      </p>
                      <p className="text-[11px] mt-0.5 leading-snug" style={{ color: sddEligibility.eligible ? "#b45309" : "#9ca3af" }}>
                        {sddEligibility.loading
                          ? "Checking pincode…"
                          : sddEligibility.eligible
                            ? "Delivery today"
                            : "Not available for this pincode"}
                      </p>
                    </div>
                  </div>
                </button>
              </div>
            </div>

            <button
              onClick={handleStep1Next}
              disabled={!selectedAddressId}
              className="w-full font-black uppercase transition-all active:scale-[0.98] cursor-pointer"
              style={{
                background: "#111", color: "#F7A221",
                borderRadius: 14, padding: "15px 0",
                fontSize: 13, letterSpacing: "0.04em",
                border: "none",
                opacity: !selectedAddressId ? 0.4 : 1,
                cursor: !selectedAddressId ? "not-allowed" : "pointer",
              }}
            >
              Continue to Order Summary
            </button>
          </div>
        )}

        {/* ------------------------------------------------------
            STEP 2 � ORDER SUMMARY
        ------------------------------------------------------ */}
        {step === 2 && (
          <div className="space-y-4">
            <div className="p-4 space-y-4"
              style={{ background: "#fff", border: "1px solid #f0e8d8", borderRadius: 20 }}>
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center font-black flex-shrink-0"
                  style={{
                    width: 30, height: 30, borderRadius: "50%",
                    background: "#F7A221", color: "#111", fontSize: 14,
                  }}>
                  2
                </div>
                <h2 className="font-black text-base" style={{ color: "#111" }}>
                  Order Summary
                </h2>
              </div>

              {quote?.deliveryEstimate && !isSameDayDelivery && quote?.deliveryMode !== "same_day" && (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-[10px] w-fit"
                  style={{ background: "#F0FFF4", border: "1px solid #BBF7D0" }}>
                  <Truck size={13} style={{ color: "#15803D" }} />
                  <span className="font-bold" style={{ fontSize: 13, color: "#15803D" }}>
                    {quote.deliveryEstimate}
                  </span>
                </div>
              )}

              <OrderSummaryCard
                cartItems={cartItems}
                cartCount={cartCount}
                quote={quote}
                dispatch={dispatch}
                onCartMutationSuccess={handleQuoteRefreshAfterCartMutation}
                defaultOpen
                hideShipping={isSameDayDelivery || quote?.deliveryMode === "same_day"}
                shippingDeferred={!isSameDayDelivery && quote?.deliveryMode !== "same_day"}
              />

              <CheckoutStepBackButton onClick={() => setStep(1)}>
                Back to Address
              </CheckoutStepBackButton>

              <button
                type="button"
                onClick={handleStep2Next}
                disabled={!quote || loading.quote}
                className="w-full font-black uppercase transition-all active:scale-[0.98] cursor-pointer"
                style={{
                  background: "#111", color: "#F7A221",
                  borderRadius: 14, padding: "15px 0",
                  fontSize: 13, letterSpacing: "0.04em",
                  border: "none",
                  opacity: !quote || loading.quote ? 0.4 : 1,
                  cursor: !quote || loading.quote ? "not-allowed" : "pointer",
                }}
              >
                {loading.quote ? "Loading totals" : "Proceed to Payment"}
              </button>
            </div>
          </div>
        )}

        {/* ------------------------------------------------------
            STEP 3 � PAYMENT
        ------------------------------------------------------ */}
        {step === 3 && (
          <div className="space-y-4">
            <style>{`
              @keyframes pay-online-discount-shimmer {
                0% { transform: translateX(-130%) skewX(-16deg); }
                100% { transform: translateX(230%) skewX(-16deg); }
              }
              .pay-online-discount-badge {
                position: relative;
                overflow: hidden;
                display: inline-block;
              }
              .pay-online-discount-badge::after {
                content: "";
                position: absolute;
                inset: -2px 0;
                width: 42%;
                background: linear-gradient(
                  105deg,
                  transparent 0%,
                  rgba(255, 255, 255, 0.15) 38%,
                  rgba(255, 255, 255, 0.72) 50%,
                  rgba(255, 255, 255, 0.15) 62%,
                  transparent 100%
                );
                animation: pay-online-discount-shimmer 2.6s ease-in-out infinite;
                pointer-events: none;
                z-index: 0;
              }
              .pay-online-discount-badge__text {
                position: relative;
                z-index: 1;
              }
              @media (prefers-reduced-motion: reduce) {
                .pay-online-discount-badge::after {
                  animation: none;
                }
              }
            `}</style>

            {/* -- Address done summary -- */}
            {selectedAddress && (
              <div className="p-4"
                style={{ background: "#fff", border: "1px solid #f0e8d8", borderRadius: 18 }}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center justify-center"
                      style={{
                        width: 22, height: 22, borderRadius: "50%",
                        background: "#111", color: "#F7A221",
                      }}
                    >
                      <Check size={12} strokeWidth={3} aria-hidden />
                    </div>
                    <span className="font-black text-xs uppercase tracking-widest"
                      style={{ color: "#111" }}>
                      Delivering to
                    </span>
                  </div>
                  <button onClick={() => setStep(1)}
                    className="font-black uppercase cursor-pointer transition-colors"
                    style={{
                      fontSize: 10, color: "#F7A221",
                      background: "none", border: "none", letterSpacing: "0.06em",
                    }}
                    onMouseEnter={e => e.currentTarget.style.color = "#111"}
                    onMouseLeave={e => e.currentTarget.style.color = "#F7A221"}
                  >
                    Change
                  </button>
                </div>
                <div className="flex items-start gap-3 px-3 py-3 rounded-xl"
                  style={{ background: "#FFFBF4" }}>
                  <div className="flex items-center justify-center flex-shrink-0"
                    style={{ width: 28, height: 28, borderRadius: 8, background: "#FEF3E2" }}>
                    <MapPin size={13} style={{ color: "#F7A221" }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-black" style={{ fontSize: 13, color: "#111" }}>
                      {selectedAddress.fullName}
                    </p>
                    <p className="truncate" style={{ fontSize: 11, color: "#9ca3af", marginTop: 2 }}>
                      {[selectedAddress.houseNumber, selectedAddress.area, selectedAddress.city]
                        .filter(Boolean).join(", ")}  {selectedAddress.postalCode}
                    </p>
                    {isSameDayDelivery && (
                      <p className="font-bold" style={{ fontSize: 11, color: "#B45309", marginTop: 4 }}>
                        Same day delivery
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* -- Payment card -- */}
            <div className="p-4 space-y-4"
              style={{ background: "#fff", border: "1px solid #f0e8d8", borderRadius: 20 }}>

              {/* Header */}
              <div className="flex items-center gap-3">
                <div className="flex items-center justify-center font-black flex-shrink-0"
                  style={{
                    width: 30, height: 30, borderRadius: "50%",
                    background: "#F7A221", color: "#111", fontSize: 14,
                  }}>
                  3
                </div>
                <h2 className="font-black text-base" style={{ color: "#111" }}>
                  {showCodOption || partialPlanEnabled ? "Payment Method" : "Payment"}
                </h2>
              </div>

              {isSameDayDelivery && (
                <p style={{ fontSize: 13, color: "#6b7280", lineHeight: 1.45 }}>
                  Pay online. Cash on delivery is not available for same day delivery.
                </p>
              )}

              {isSameDayDelivery && (
                <button
                  type="button"
                  onClick={() => selectCheckoutPaymentMode("online_full")}
                  className="w-full text-left cursor-pointer"
                  style={{
                    padding: 14,
                    borderRadius: 16,
                    border: "2px solid #111",
                    background: "#111",
                    color: "#F7A221",
                  }}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="flex items-center justify-center shrink-0"
                      style={{
                        width: 20,
                        height: 20,
                        borderRadius: "50%",
                        border: "2px solid #F7A221",
                      }}
                    >
                      <div style={{ width: 8, height: 8, borderRadius: "50%", background: "#F7A221" }} />
                    </div>
                    <div
                      className="flex items-center justify-center shrink-0"
                      style={{ width: 38, height: 38, borderRadius: 10, background: "#EBF8FF" }}
                    >
                      <CreditCard size={17} style={{ color: "#3b82f6" }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="font-black text-sm">Pay Online Full Amount</p>
                        <span
                          className="font-black uppercase shrink-0"
                          style={{
                            fontSize: 8,
                            letterSpacing: "0.06em",
                            background: "#FEF3C7",
                            color: "#B45309",
                            borderRadius: 999,
                            padding: "2px 6px",
                          }}
                        >
                          Express
                        </span>
                      </div>
                      <p className="text-[11px] opacity-80 mt-1">
                        Pay {fmt(quote?.amountPayable ?? 0)} via UPI, cards, net banking
                      </p>
                    </div>
                  </div>
                </button>
              )}

              {showCodOption || partialPlanEnabled ? (
                <p className="font-black uppercase"
                  style={{ fontSize: 10, color: "#9ca3af", letterSpacing: "0.06em" }}>
                  Choose How to Pay
                </p>
              ) : (
                <p style={{ fontSize: 13, color: "#6b7280" }}>
  Pay{' '}
  <span 
    style={{ 
      marginRight: '5px',
      fontSize: '16px',        // Increased size
      fontWeight: 'bold',      // Makes it darker and bolder
      color: '#1a1a1a'         // Darker color (almost black)
    }}
  >
    {fmt(quote?.amountPayable).replace('₹','₹ ')}
  </span>
  Via UPI, Cards, Net Banking
</p>
                   )}

              {checkoutPolicyLoading && !checkoutPolicy ? (
                <p className="text-[11px] text-gray-400 font-medium py-2">Loading payment options</p>
              ) : (
                <div
                  className="space-y-3 relative"
                  style={{
                    pointerEvents: isRecoveringCheckout ? "none" : "auto",
                    opacity: isRecoveringCheckout ? 0.55 : 1,
                  }}
                >
                  {(showCodOption || partialPlanEnabled) && (
                  <button
                    type="button"
                    disabled={isRecoveringCheckout}
                    onClick={() => selectCheckoutPaymentMode("online_full")}
                    className="w-full text-left cursor-pointer transition-all active:scale-[0.98]"
                    style={{
                      padding: 14,
                      borderRadius: 16,
                      border: `2px solid ${checkoutMode === "online_full" ? "#111" : "#f0e8d8"}`,
                      background: checkoutMode === "online_full" ? "#111" : "#fff",
                      color: checkoutMode === "online_full" ? "#F7A221" : "#111",
                      transition: "all 0.2s",
                    }}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="flex items-center justify-center shrink-0"
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: "50%",
                          border: `2px solid ${checkoutMode === "online_full" ? "#F7A221" : "#d1d5db"}`,
                        }}
                      >
                        {checkoutMode === "online_full" && (
                          <div
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: "50%",
                              background: "#F7A221",
                            }}
                          />
                        )}
                      </div>
                      <div
                        className="flex items-center justify-center shrink-0"
                        style={{ width: 38, height: 38, borderRadius: 10, background: "#EBF8FF" }}
                      >
                        <CreditCard size={17} style={{ color: "#3b82f6" }} />
                      </div>
                      <div className="flex-1 min-w-0 flex flex-col items-stretch text-left">
                        <p
                          className="font-black text-sm w-full text-left"
                          style={{
                            color: checkoutMode === "online_full" ? "#F7A221" : "#111",
                            lineHeight: 1.25,
                          }}
                        >
                          {showCodOption || partialPlanEnabled ? "Pay Online Full Amount" : "Pay"}
                        </p>
                        {codVsOnlineSavings > 0 && showCodOption ? (
                        <div className="flex justify-start w-full mt-1.5">
                          <span
                            className="pay-online-discount-badge font-black shrink-0 whitespace-nowrap"
                            style={{
                              fontSize: 10,
                              padding: "6px 16px",
                              borderRadius: 999,
                              background: "#dc2626",
                              color: "#ffffff",
                              boxShadow: "0 1px 3px rgba(0,0,0,0.18)",
                            }}
                          >
                            <span className="pay-online-discount-badge__text">
                              Get Extra Discount {fmt(codVsOnlineSavings)}
                            </span>
                          </span>
                        </div>
                        ) : null}
                        {(showCodOption || partialPlanEnabled) && (
                          <p className="text-[11px] opacity-80 mt-1.5 w-full text-left">
                            {isOnlineFullQuoteLoading || onlineFullDisplayAmount == null
                              ? "Calculating..."
                              : `${showCodOption ? 'Pay Only' : 'Pay'} ${fmt(onlineFullDisplayAmount)} UPI, cards, net banking`}
                          </p>
                        )}
                      </div>
                    </div>
                  </button>
                  )}

                  {partialPlanEnabled && policyPartialPercent != null && (
                    <div className="space-y-2">
                      <button
                        type="button"
                        disabled={isRecoveringCheckout}
                        onClick={() => selectCheckoutPaymentMode("advance_cod")}
                        className="w-full text-left cursor-pointer transition-all active:scale-[0.98]"
                        style={{
                          padding: 14,
                          borderRadius: 16,
                          border: `2px solid ${checkoutMode === "advance_cod" ? "#111" : "#f0e8d8"}`,
                          background: checkoutMode === "advance_cod" ? "#111" : "#fff",
                          color: checkoutMode === "advance_cod" ? "#F7A221" : "#111",
                          transition: "all 0.2s",
                        }}
                      >
                        <div className="flex items-center gap-3">
                          <div
                            className="flex items-center justify-center shrink-0"
                            style={{
                              width: 20,
                              height: 20,
                              borderRadius: "50%",
                              border: `2px solid ${checkoutMode === "advance_cod" ? "#F7A221" : "#d1d5db"}`,
                            }}
                          >
                            {checkoutMode === "advance_cod" && (
                              <div
                                style={{
                                  width: 8,
                                  height: 8,
                                  borderRadius: "50%",
                                  background: "#F7A221",
                                }}
                              />
                            )}
                          </div>
                          <div
                            className="flex items-center justify-center shrink-0"
                            style={{ width: 38, height: 38, borderRadius: 10, background: "#FEF3E2" }}
                          >
                            <Banknote size={17} style={{ color: "#b45309" }} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="font-black text-sm">
                              Pay {formatPercentLabel(policyPartialPercent)}% Online Now
                            </p>
                            <p className="text-[11px] opacity-80 mt-0.5 leading-snug">
                              {partialPayNowDisplay != null && partialBalanceDisplay != null ? (
                                <>
                                  Pay {fmt(partialPayNowDisplay)} now · Balance {fmt(partialBalanceDisplay)} COD on delivery
                                </>
                              ) : (
                                <>Pay a part online now · remaining as COD on delivery</>
                              )}
                            </p>
                          </div>
                        </div>
                      </button>
                    </div>
                  )}

                  {showCodOption && (
                    <button
                      type="button"
                      disabled={isRecoveringCheckout}
                      onClick={() => selectCheckoutPaymentMode("cod")}
                      className="w-full text-left cursor-pointer transition-all active:scale-[0.98]"
                      style={{
                        padding: 14,
                        borderRadius: 16,
                        border: `2px solid ${checkoutMode === "cod" ? "#111" : "#f0e8d8"}`,
                        background: checkoutMode === "cod" ? "#111" : "#fff",
                        transition: "all 0.2s",
                      }}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="flex items-center justify-center shrink-0"
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: "50%",
                            border: `2px solid ${checkoutMode === "cod" ? "#F7A221" : "#d1d5db"}`,
                          }}
                        >
                          {checkoutMode === "cod" && (
                            <div
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: "50%",
                                background: "#F7A221",
                              }}
                            />
                          )}
                        </div>
                        <div
                          className="flex items-center justify-center shrink-0"
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 10,
                            background: checkoutMode === "cod" ? "rgba(255,255,255,0.15)" : "#F0FFF4",
                          }}
                        >
                          <Banknote
                            size={17}
                            style={{ color: checkoutMode === "cod" ? "#fff" : "#16a34a" }}
                          />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <p
                              className="font-black text-sm"
                              style={{ color: checkoutMode === "cod" ? "#F7A221" : "#111" }}
                            >
                              Cash On Delivery Full Amount
                            </p>


                           
                          </div>
                          <p
                            style={{
                              opacity: 0.85,
                              fontSize: 11,
                              marginTop: 1,
                              color: checkoutMode === "cod" ? "white" : "black",
                            }}
                          >
                            Pay the full order Amount  when your order arrives
                          </p>
                          
                        </div>
                      </div>
                    </button>
                  )}
                </div>
              )}

              {/* -- Coupon card -- */}
              <div className="p-4 space-y-3" style={{ background: "#fff", border: "1px solid #f0e8d8", borderRadius: 20 }}>
                <div className="flex items-center justify-between">
                  <p className="font-black uppercase" style={{ fontSize: 10, color: "#9ca3af", letterSpacing: "0.06em" }}>
                    Apply Coupon
                  </p>
                  {couponCode ? (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="text-[10px] font-black uppercase"
                      style={{ color: "#ef4444", background: "none", border: "none", letterSpacing: "0.06em", cursor: "pointer" }}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>

                <div className="flex flex-col gap-2 sm:flex-row sm:items-stretch sm:gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    className="w-full min-w-0 px-3 py-2 rounded-xl border text-sm sm:flex-1"
                    style={{ borderColor: "#f0e8d8", outline: "none" }}
                  />
                    <button
                    type="button"
                    onClick={() => handleApplyCoupon(couponInput)}
                    disabled={couponApplyDisabled || referralValidating}
                    className="w-full shrink-0 px-3 py-2 rounded-xl text-xs font-black uppercase sm:w-auto"
                    style={{
                      background: "#111",
                      color: "#F7A221",
                      border: "none",
                      opacity: couponApplyDisabled || referralValidating ? 0.6 : 1,
                      cursor: couponApplyDisabled || referralValidating ? "not-allowed" : "pointer",
                    }}
                  >
                    {couponValidation.loading || referralValidating ? "Applying..." : "Apply"}
                  </button>
                </div>

                {quote?.couponApplied && quote?.promotionDiscount > 0 && (
                  <p className="text-[11px] font-bold" style={{ color: "#15803D" }}>
                    {quote.couponApplied} applied — You saved {fmt(quote.promotionDiscount)}
                  </p>
                )}

                {(() => {
                  if (quote?.couponApplied) return null;
                  const refObj =
                    quote?.referralApplied && typeof quote.referralApplied === "object"
                      ? quote.referralApplied
                      : null;
                  const activeRefCode =
                    refObj?.code ||
                    (typeof quote?.referralApplied === "string" ? quote.referralApplied : "") ||
                    (isCouponManuallyApplied && appliedReferralInfo?.code === couponCode
                      ? appliedReferralInfo.code
                      : "");
                  const activeRefDiscount = Number(
                    quote?.promotionDiscount ||
                      refObj?.discount ||
                      (activeRefCode && appliedReferralInfo?.code === activeRefCode
                        ? appliedReferralInfo?.discount
                        : 0) ||
                      0
                  );
                  if (!activeRefCode || activeRefDiscount <= 0) return null;
                  const pctBadge =
                    appliedReferralInfo?.code === activeRefCode &&
                    appliedReferralInfo?.discountType === "percentage" &&
                    appliedReferralInfo?.discountValue
                      ? ` (${appliedReferralInfo.discountValue}% off)`
                      : "";
                  return (
                    <p className="text-[11px] font-bold" style={{ color: "#15803D" }}>
                      {activeRefCode} applied — You saved {fmt(activeRefDiscount)}
                      {pctBadge}
                    </p>
                  );
                })()}

                {/* {couponValidation.error?.message && (
                  <p className="text-[11px] font-bold" style={{ color: "#b91c1c" }}>
                    {couponValidation.error.message}
                  </p>
                // )} } */}
                {couponShortfallInr > 0 && (
                  <p className="text-[11px] font-bold" style={{ color: "#2563eb" }}>
                    Add {fmt(couponShortfallInr)} more to use this coupon.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setShowCouponsList((v) => !v)}
                  className="text-[11px] font-bold"
                  style={{ color: "#2563eb", background: "none", border: "none", cursor: "pointer" }}
                >
                  {showCouponsList ? "Hide available coupons" : "View available coupons"}
                </button>

                {showCouponsList && (
                  <div className="space-y-2 max-h-44 overflow-auto pr-1">
                    {availableCoupons.length === 0 ? (
                      <p className="text-[11px]" style={{ color: "#9ca3af" }}>No active coupons available.</p>
                    ) : (
                      availableCoupons.map((c) => (
                        <button
                          type="button"
                          key={c.code}
                          onClick={() => {
                            setCouponInput(c.code);
                            handleApplyCoupon(c.code);
                          }}
                          className="w-full text-left p-2 rounded-lg"
                          style={{ border: "1px solid #f0e8d8", background: "#FFFBF4", cursor: "pointer" }}
                        >
                          <p className="text-xs font-black" style={{ color: "#111" }}>
                            {c.code}  {c.discountType === "fixed" ? `${fmt(c.discountValue)} OFF` : `${c.discountValue}% OFF`}
                          </p>
                          <p className="text-[10px]" style={{ color: "#6b7280" }}>
                            Min order {fmt(c.minOrderValue || 0)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* -- Badge Member Offers Selector (only real earned badge members) -- */}
              {(() => {
                const hasEarnedBadge = Boolean(
                  badgeData?.currentBadge &&
                    (badgeData.currentBadge._id ||
                      badgeData.currentBadge.id ||
                      badgeData.currentBadge.slug ||
                      badgeData.currentBadge.name)
                );
                // Non-members must never see badge perk UI (even if offers array is stale)
                if (!hasEarnedBadge) return null;

                const checkoutBadgeOffers = (badgeData?.activeOffers || []).filter(
                  (o) => o.claimMode === "order_checkout" && o.canClaim
                );
                if (checkoutBadgeOffers.length === 0) return null;

                return (
                  <div className="p-4 space-y-3" style={{ background: "#fff", border: "1px solid #f0e8d8", borderRadius: 20 }}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-black uppercase" style={{ fontSize: 10, color: "#9ca3af", letterSpacing: "0.06em" }}>
                          {badgeData.currentBadge.name
                            ? `${badgeData.currentBadge.name} Member Perks`
                            : "Member Badge Offers"}
                        </p>
                        <p className="text-xs font-bold text-gray-900 mt-0.5">
                          Exclusive offers unlocked by your badge (1 benefit per order)
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2">
                      {checkoutBadgeOffers.map((offer) => {
                        const isApplied = selectedBadgeOfferId === offer._id;
                        const appliedSnapshot =
                          isApplied && quote?.badgeOfferApplied?.offerId === offer._id
                            ? quote.badgeOfferApplied.giftSnapshot
                            : offer.giftSnapshot || offer.freeGift;
                        return (
                          <div
                            key={offer._id}
                            className="p-2.5 rounded-xl border space-y-2"
                            style={{
                              borderColor: isApplied ? "#F7A221" : "#f0e8d8",
                              background: isApplied ? "#FFFBF4" : "#fff",
                            }}
                          >
                            <div className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-xs font-black text-gray-900 truncate">{offer.title}</p>
                                {offer.description && (
                                  <p className="text-[10px] text-gray-500 truncate">{offer.description}</p>
                                )}
                              </div>
                              {isApplied ? (
                                <button
                                  type="button"
                                  onClick={handleRemoveBadgeOffer}
                                  disabled={loading.quote || badgeValidating}
                                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-green-700 text-white cursor-pointer shrink-0"
                                >
                                  Applied ✓ (Remove)
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => handleApplyBadgeOffer(offer._id)}
                                  disabled={loading.quote || badgeValidating}
                                  className="px-3 py-1.5 rounded-xl text-[10px] font-black uppercase bg-black text-[#F7A221] cursor-pointer shrink-0 disabled:opacity-50"
                                >
                                  {badgeValidating ? "Applying..." : "Apply"}
                                </button>
                              )}
                            </div>

                            {isApplied && appliedSnapshot && (
                              <div className="flex items-center gap-2.5 p-2 rounded-lg bg-emerald-50 border border-emerald-200">
                                {appliedSnapshot.giftImageUrl && (
                                  <img
                                    src={appliedSnapshot.giftImageUrl}
                                    alt={appliedSnapshot.giftTitle || "Free gift"}
                                    className="w-10 h-10 rounded-md object-cover border border-emerald-200 shrink-0 bg-white"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <span className="inline-block text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-700 text-white">
                                    Free Gift Added (₹0)
                                  </span>
                                  <p className="text-xs font-bold text-gray-900 truncate mt-0.5">
                                    {appliedSnapshot.giftTitle || "Complimentary Gift"}
                                  </p>
                                  {appliedSnapshot.giftDescription && (
                                    <p className="text-[10px] text-gray-600 line-clamp-2">
                                      {appliedSnapshot.giftDescription}
                                    </p>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* -- Loyalty Points Redemption Card -- */}
              {(() => {
                const rq = quote?.loyaltyRedeemQuote;
                const canRedeemFromWallet = loyaltyWallet?.canRedeem === true;
                const availBalance = Number(rq?.balancePoints ?? loyaltyWallet?.balance ?? 0);
                const minRedeem = Number(loyaltySettings?.minRedeemPoints ?? 1);
                const rupeePerPoint = Number(
                  rq?.redeemRupeePerPoint ??
                    loyaltySettings?.redeemRupeePerPoint ??
                    loyaltyWallet?.settings?.redeemRupeePerPoint ??
                    1
                );
                const minSubtotalToRedeem = Number(loyaltySettings?.minOrderSubtotalToRedeem ?? 0);
                const maxPercentCap = Number(loyaltySettings?.maxRedeemPercentOfPayable ?? 50);
                const maxPerOrder = Number(loyaltySettings?.maxRedeemPointsPerOrder || availBalance);

                const isCouponNoStack = rq?.eligible === false && rq?.reason === "coupon_no_stack";
                const canShowWidget = rq
                  ? availBalance > 0 && (Number(rq.maxRedeemablePoints ?? 0) > 0 || isCouponNoStack)
                  : availBalance >= minRedeem && (loyaltySettings?.enabled !== false || canRedeemFromWallet);

                if (!canShowWidget) return null;

                const cartSub = Number(quote?.subtotal ?? quote?.itemsSubtotal ?? 0);
                const percentMaxPts =
                  cartSub > 0 && maxPercentCap > 0
                    ? Math.floor(((cartSub * maxPercentCap) / 100) / rupeePerPoint)
                    : availBalance;
                const maxRedeemable = Number(
                  rq?.maxRedeemablePoints ?? Math.max(0, Math.min(availBalance, maxPerOrder, percentMaxPts))
                );
                const meetsMinSubtotal = cartSub >= minSubtotalToRedeem;
                const activePts = pointsSliderValue > 0 ? Math.min(pointsSliderValue, maxRedeemable) : maxRedeemable;
                const loyaltyDiscountAmt = Number(quote?.loyaltyDiscount ?? quote?.loyaltyPointsDiscount ?? 0);

                const handleTogglePoints = async () => {
                  if (!selectedAddressId) {
                    toast.error("Please select address first", { theme: "dark" });
                    return;
                  }
                  if (!meetsMinSubtotal) {
                    toast.info(`Minimum order of ${fmt(minSubtotalToRedeem)} required to redeem points`, { theme: "dark" });
                    return;
                  }
                  const nextEnabled = !useLoyaltyPoints;
                  const nextPoints = nextEnabled ? Math.max(minRedeem, activePts) : 0;
                  setUseLoyaltyPoints(nextEnabled);
                  setPointsSliderValue(nextPoints);
                  dispatch(setLoyaltyPointsToRedeem(nextPoints));
                  if (nextEnabled) {
                    setIsCouponManuallyApplied(false);
                    dispatch(setCouponCode(""));
                    setSelectedBadgeOfferId("");
                    setUseCreditPoints(false);
                    setCreditInputValue(0);
                    dispatch(setCreditPointsToRedeem(0));
                  }
                  try {
                    await requestQuote({
                      ...(nextEnabled ? { coupon: null, badgeOfferId: "", creditPointsToRedeem: 0 } : {}),
                      loyaltyPointsToRedeem: nextPoints,
                      unwrap: true,
                    });
                    if (nextEnabled) {
                      toast.success(`Applying ${nextPoints} loyalty points`, { theme: "dark" });
                    } else {
                      toast.info("Loyalty points removed", { theme: "dark" });
                    }
                  } catch (err) {
                    toast.error(err?.message || "Could not update points redemption", { theme: "dark" });
                  }
                };

                const handleApplySliderPoints = async () => {
                  if (!selectedAddressId || !meetsMinSubtotal) return;
                  const clamped = Math.max(minRedeem, Math.min(maxRedeemable, pointsSliderValue));
                  setPointsSliderValue(clamped);
                  setUseLoyaltyPoints(true);
                  dispatch(setLoyaltyPointsToRedeem(clamped));
                  setIsCouponManuallyApplied(false);
                  dispatch(setCouponCode(""));
                  setSelectedBadgeOfferId("");
                  setUseCreditPoints(false);
                  setCreditInputValue(0);
                  dispatch(setCreditPointsToRedeem(0));
                  try {
                    await requestQuote({
                      coupon: null,
                      badgeOfferId: "",
                      creditPointsToRedeem: 0,
                      loyaltyPointsToRedeem: clamped,
                      unwrap: true,
                    });
                    toast.success(`Redeemed ${clamped} loyalty points`, { theme: "dark" });
                  } catch (err) {
                    toast.error(err?.message || "Could not apply loyalty points", { theme: "dark" });
                  }
                };

                return (
                  <div className="p-4 space-y-3" style={{ background: "#fff", border: "1px solid #f0e8d8", borderRadius: 20 }}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-black uppercase" style={{ fontSize: 10, color: "#9ca3af", letterSpacing: "0.06em" }}>
                          Loyalty Points
                        </p>
                        <p className="text-xs font-bold text-gray-900 mt-0.5">
                          Use Loyalty Points (Available: {availBalance} pts = {fmt(availBalance * rupeePerPoint)} off)
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleTogglePoints}
                        disabled={loading.quote || (!meetsMinSubtotal && !useLoyaltyPoints) || maxRedeemable < minRedeem}
                        className="px-3 py-1.5 rounded-xl text-[11px] font-black uppercase cursor-pointer disabled:opacity-50"
                        style={{
                          background: useLoyaltyPoints ? "#15803d" : "#111",
                          color: useLoyaltyPoints ? "#fff" : "#F7A221",
                          border: "none",
                        }}
                      >
                        {useLoyaltyPoints ? "Applied ✓" : "Use Points"}
                      </button>
                    </div>

                    {isCouponNoStack && (
                      <p className="text-[11px] font-semibold text-amber-700">
                        Points cannot be combined with a coupon/referral code.
                      </p>
                    )}

                    {!isCouponNoStack && !meetsMinSubtotal && (
                      <p className="text-[11px] font-semibold text-amber-700">
                        Add {fmt(minSubtotalToRedeem - cartSub)} more to redeem loyalty points (min {fmt(minSubtotalToRedeem)}).
                      </p>
                    )}

                    {useLoyaltyPoints && maxRedeemable >= minRedeem && (
                      <div className="space-y-2 pt-1">
                        <div className="flex items-center justify-between text-[11px] font-bold text-gray-600">
                          <span>Redeem: {activePts} pts ({fmt(activePts * rupeePerPoint)} off)</span>
                          <span>Max: {maxRedeemable} pts</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            type="range"
                            min={minRedeem}
                            max={maxRedeemable}
                            step={10}
                            value={activePts}
                            onChange={(e) => setPointsSliderValue(Number(e.target.value))}
                            className="flex-1 accent-[#F7A221] cursor-pointer"
                          />
                          <button
                            type="button"
                            onClick={handleApplySliderPoints}
                            disabled={loading.quote}
                            className="px-2.5 py-1 rounded-lg bg-black text-[#F7A221] text-[10px] font-black uppercase cursor-pointer"
                          >
                            Update
                          </button>
                        </div>
                      </div>
                    )}

                    {loyaltyDiscountAmt > 0 && (
                      <p className="text-[11px] font-bold" style={{ color: "#15803D" }}>
                        {quote.loyaltyPointsRedeemed || loyaltyPointsToRedeem} pts redeemed — You saved {fmt(loyaltyDiscountAmt)}
                      </p>
                    )}
                  </div>
                );
              })()}

              {/* -- Store Credit Points Redemption Card (Separate from Loyalty Points) -- */}
              {(() => {
                const cq = quote?.creditRedeemQuote;
                const availCredit = Number(cq?.balancePoints ?? creditWallet?.balance ?? 0);
                if (availCredit <= 0) return null;

                const rupeePerCredit = Number(cq?.rupeePerPoint ?? creditWallet?.rupeePerPoint ?? 1);
                const maxCreditPts = Math.floor(
                  Number(cq?.maxRedeemablePoints ?? Math.min(availCredit, Math.floor(Number(quote?.amountPayable ?? availCredit))))
                );
                const anotherBenefitActive =
                  Boolean(isCouponManuallyApplied && couponCode) ||
                  Boolean(selectedBadgeOfferId) ||
                  Boolean(useLoyaltyPoints && loyaltyPointsToRedeem > 0);
                const activeCreditPts = creditInputValue > 0 ? Math.min(Math.floor(creditInputValue), maxCreditPts) : maxCreditPts;
                const creditDiscountAmt = Number(quote?.creditDiscount ?? 0);

                const handleToggleCredit = async () => {
                  if (!selectedAddressId) {
                    toast.error("Please select address first", { theme: "dark" });
                    return;
                  }
                  const nextEnabled = !useCreditPoints;
                  const nextPts = nextEnabled ? Math.max(1, activeCreditPts) : 0;
                  setUseCreditPoints(nextEnabled);
                  setCreditInputValue(nextPts);
                  dispatch(setCreditPointsToRedeem(nextPts));
                  if (nextEnabled) {
                    setIsCouponManuallyApplied(false);
                    dispatch(setCouponCode(""));
                    setSelectedBadgeOfferId("");
                    setUseLoyaltyPoints(false);
                    setPointsSliderValue(0);
                    dispatch(setLoyaltyPointsToRedeem(0));
                  }
                  try {
                    await requestQuote({
                      ...(nextEnabled ? { coupon: null, badgeOfferId: "", loyaltyPointsToRedeem: 0 } : {}),
                      creditPointsToRedeem: nextPts,
                      unwrap: true,
                    });
                    if (nextEnabled) {
                      toast.success(`Applying ${nextPts} credit points`, { theme: "dark" });
                    } else {
                      toast.info("Credit points removed", { theme: "dark" });
                    }
                  } catch (err) {
                    toast.error(err?.message || "Could not update credit points redemption", { theme: "dark" });
                  }
                };

                const handleApplyCreditInput = async () => {
                  if (!selectedAddressId) return;
                  const clamped = Math.max(1, Math.min(maxCreditPts, Math.floor(Number(creditInputValue) || 0)));
                  setCreditInputValue(clamped);
                  setUseCreditPoints(true);
                  dispatch(setCreditPointsToRedeem(clamped));
                  setIsCouponManuallyApplied(false);
                  dispatch(setCouponCode(""));
                  setSelectedBadgeOfferId("");
                  setUseLoyaltyPoints(false);
                  setPointsSliderValue(0);
                  dispatch(setLoyaltyPointsToRedeem(0));
                  try {
                    await requestQuote({
                      coupon: null,
                      badgeOfferId: "",
                      loyaltyPointsToRedeem: 0,
                      creditPointsToRedeem: clamped,
                      unwrap: true,
                    });
                    toast.success(`Redeemed ${clamped} credit points`, { theme: "dark" });
                  } catch (err) {
                    toast.error(err?.message || "Could not apply credit points", { theme: "dark" });
                  }
                };

                return (
                  <div className="p-4 space-y-3" style={{ background: "#fff", border: "1px solid #d1fae5", borderRadius: 20 }}>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-black uppercase" style={{ fontSize: 10, color: "#059669", letterSpacing: "0.06em" }}>
                          Credit Points (Store Credit)
                        </p>
                        <p className="text-xs font-bold text-gray-900 mt-0.5">
                          Use Store Credit (Available: {availCredit} pts = {fmt(availCredit * rupeePerCredit)})
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleToggleCredit}
                        disabled={loading.quote || (!useCreditPoints && maxCreditPts < 1)}
                        className="px-3 py-1.5 rounded-xl text-[11px] font-black uppercase cursor-pointer disabled:opacity-50"
                        style={{
                          background: useCreditPoints ? "#059669" : "#111",
                          color: useCreditPoints ? "#fff" : "#34d399",
                          border: "none",
                        }}
                      >
                        {useCreditPoints ? "Applied ✓" : "Use Credit"}
                      </button>
                    </div>

                    {anotherBenefitActive && !useCreditPoints && (
                      <p className="text-[11px] font-semibold text-amber-700">
                        Only 1 benefit per order — applying Credit Points will replace your current coupon/offer/loyalty points.
                      </p>
                    )}

                    {useCreditPoints && maxCreditPts >= 1 && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="number"
                          min={1}
                          max={maxCreditPts}
                          step={1}
                          value={activeCreditPts}
                          onChange={(e) => setCreditInputValue(Math.floor(Number(e.target.value) || 0))}
                          className="w-28 px-2.5 py-1.5 rounded-lg border border-gray-200 text-xs font-bold"
                        />
                        <span className="text-[11px] text-gray-500 flex-1">Max: {maxCreditPts} pts</span>
                        <button
                          type="button"
                          onClick={handleApplyCreditInput}
                          disabled={loading.quote}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 text-white text-[10px] font-black uppercase cursor-pointer"
                        >
                          Update
                        </button>
                      </div>
                    )}

                    {creditDiscountAmt > 0 && (
                      <p className="text-[11px] font-bold" style={{ color: "#059669" }}>
                        {quote.creditPointsRedeemed || creditPointsToRedeem} credit pts redeemed — You saved {fmt(creditDiscountAmt)}
                      </p>
                    )}
                  </div>
                );
              })()}

              {quote?.pointsWillEarnOnCompletion > 0 && (
                <div className="px-4 py-2.5 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-900">
                    Points you&apos;ll earn on this order
                  </span>
                  <span className="text-xs font-black text-amber-700">
                    +{quote.pointsWillEarnOnCompletion} pts
                  </span>
                </div>
              )}

              {/* Razorpay key error */}
              {paymentMethod === "online" && razorpayKeyError && (
                <div className="flex items-center gap-2 px-3 py-3 rounded-2xl"
                  style={{ background: "#fefce8", border: "1px solid #fde68a" }}>
                  <AlertCircle size={12} style={{ color: "#d97706" }} />
                  <p style={{ fontSize: 11, color: "#b45309", fontWeight: 600 }}>
                    {razorpayKeyError}. Please use COD or try again later.
                  </p>
                </div>
              )}

              {/* Quote loading */}
              {loading.quote && (
                <div className="flex items-center justify-center gap-2 py-3"
                  style={{ color: "#9ca3af" }}>
                  <Loader2 size={14} className="animate-spin" />
                  <span style={{ fontSize: 12, fontWeight: 600 }}>
                    Calculating delivery &amp; taxes
                  </span>
                </div>
              )}

              <CheckoutStepBackButton onClick={() => setStep(2)}>
                Back to Order Summary
              </CheckoutStepBackButton>

              {/* -- Place Order Button -- */}
              <button
                onClick={handlePlaceOrder}
                disabled={isPlaceOrderDisabled}
                className="w-full font-black uppercase flex items-center justify-center gap-2 transition-all active:scale-[0.98] cursor-pointer"
                style={{
                  background: "#F7A221", color: "#111",
                  borderRadius: 16, padding: "17px 0",
                  fontSize: 15, letterSpacing: "0.04em",
                  border: "none",
                  boxShadow: "0 4px 20px rgba(247,162,33,0.3)",
                  opacity: isPlaceOrderDisabled ? 0.4 : 1,
                  cursor: isPlaceOrderDisabled ? "not-allowed" : "pointer",
                  transition: "all 0.2s",
                }}
                onMouseEnter={e => {
                  if (!isPlaceOrderDisabled) {
                    e.currentTarget.style.background = "#e08c0a";
                    e.currentTarget.style.boxShadow = "0 6px 28px rgba(247,162,33,0.45)";
                  }
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = "#F7A221";
                  e.currentTarget.style.boxShadow = "0 4px 20px rgba(247,162,33,0.3)";
                }}
              >
                {loading.confirm || loading.placeOrder || isPlacingOrder || paymentVerification.loading ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    {paymentVerification.loading ? "Verifying Payment" : "Placing Order"}
                  </>
                ) : loading.quote ? (
                  <><Loader2 size={16} className="animate-spin" /> Getting Quote</>
                ) : (
                  <>
                    Place Order {fmt(getPlaceOrderButtonAmount())}
                  </>
                )}
              </button>

              {checkoutMode === "advance_cod" &&
                partialOrderTotalDisplay != null &&
                partialPayNowDisplay != null &&
                !loading.quote && (
                <p className="text-center" style={{ fontSize: 10, color: "#6b7280", marginTop: -4 }}>
                  Paying {fmt(partialPayNowDisplay)} now of {fmt(partialOrderTotalDisplay)} total
                </p>
              )}

              {/* Security line */}
              <p className="text-center flex items-center justify-center gap-1"
                style={{ fontSize: 10, color: "#9ca3af" }}>
                 {paymentMethod === "online" ? "Secured by Razorpay" : "100% Safe Checkout"}
              </p>

              {/* Terms */}
              <p className="text-center" style={{ fontSize: 10, color: "#9ca3af" }}>
                By placing this order you agree to our <Link to="/policies/terms-conditions" className="text-[#F7A221] underline">Terms &amp; Conditions</Link>
              </p>
            </div>
          </div>
        )}
      </div>

      {/* -- Address Form Modal � opens DIRECTLY -- */}
      {showAddressModal && (
        <AddressFormModal
          initial={null}
          onSubmit={handleAddAddressSubmit}
          onClose={handleAddAddressClose} 
          isSaving={addressLoading.add}
          error={addressError.add}
        />
      )}

      {/* -- Razorpay Checkout -- */}
      {showRazorpay && razorpayOrderData && razorpayKey && (
        <RazorpayCheckout
          key={razorpayOrderData.id}
          razorpayOrder={razorpayOrderData}
          razorpayKey={razorpayKey}
          orderId={placedOrder?.order?.orderId}
          totalAmount={quote?.amountPayable}
          userEmail={user?.email}
          userName={user?.name}
          userPhone={selectedAddress?.phone}
          paymentState={razorpayPaymentState}
          onPaymentStateChange={setRazorpayPaymentState}
          onSuccess={handleRazorpaySuccess}
          onFailure={handleRazorpayFailure}
          onClose={handleRazorpayClose}
          onRecoveryStart={handleRazorpayRecoveryStart}
        />
      )}

      {isRecoveringCheckout && (
        <PaymentLoadingModal message="Please wait… restoring your bag after payment was closed" />
      )}

      {/* -- Payment verification overlay -- */}
      {(paymentVerification.loading || razorpayPaymentState === PAYMENT_STATE.SUCCESS) && (
        <PaymentLoadingModal message="Verifying your payment… please wait" />
      )}

      {showPrepaidSavingsPopup && codVsOnlineSavings > 0 && (
        <PrepaidSavingsPopup
          savingsAmount={codVsOnlineSavings}
          onSwitchToPrepaid={handleSwitchToPrepaidFromPopup}
          onContinueCod={handleContinueCodFromPopup}
          onClose={handleContinueCodFromPopup}
        />
      )}

      {/* -- Payment Error Modal -- */}
    {showPaymentErrorModal && (
  <PaymentErrorModal
    error={paymentError}
    orderId={placedOrder?.order?.orderId}  // ? add this
    onRetry={handleRetryPayment}
    onClose={() => {
      setShowPaymentErrorModal(false);
      setPaymentError(null);
    }}
  />
)}
    </div>
  );
};

export default Checkout;

// code is working but upper code have better ui


// import React, { useEffect, useState } from "react";
// import { useNavigate } from "react-router-dom";
// import { useDispatch, useSelector } from "react-redux";
// import { toast } from "react-toastify";
// import {
//   ChevronRight, ChevronLeft, Loader2, MapPin,
//   CreditCard, Truck, CheckCircle2, Package,
//   AlertCircle, ArrowLeft, ShoppingBag, Banknote,
//   X, Clock,
// } from "lucide-react";

// // Redux � checkout
// import {
//   fetchCheckoutQuote,
//   confirmCheckoutQuote,
//   placeOrder,
//   setSelectedAddress,
//   setPaymentMethod,
//   setPaymentPlan,
//   resetCheckout,
//   resetQuote ,
//   clearCheckoutErrors,
//   selectQuote,
//   selectQuoteId,
//   selectConfirmed,
//   selectPlacedOrder,
//   selectSelectedAddressId,
//   selectPaymentMethod,
//   selectPaymentPlan,
//   selectCheckoutLoading,
//   selectCheckoutError,
//   getRazorpayKey,
//   selectRazorpayKey,
//   selectRazorpayKeyLoading,
//   selectRazorpayKeyError,
//   verifyRazorpayPayment,
//   selectPaymentVerification,
//   resetPaymentVerification,
// } from "../../components/REDUX_FEATURES/REDUX_SLICES/checkoutSlice/checkoutSlice";

// // Redux � address
// import {
//   selectDefaultAddress,
//   selectOtherAddresses,
// } from "../../components/REDUX_FEATURES/REDUX_SLICES/Useraddressslice";

// // Redux � cart
// import {
//   selectCartItems,
//   selectDisplayCartCount,
//   selectCartTotalAmount,
// } from "../../components/REDUX_FEATURES/REDUX_SLICES/userCartSlice";

// // Redux � auth
// import { selectUser } from "../../components/REDUX_FEATURES/REDUX_SLICES/authSlice";

// // Components
// import AddressSelector from "./AddressSelector/AddressSelector";
// import PriceBreakdown from "./PriceBreakdown/PriceBreakdown";
// import AddressFormModal from "../User_Dash_Segment/UserSubPages/UserAddress";
// import RazorpayCheckout, { PaymentErrorModal, PaymentLoadingModal } from "./RazorpayCheckout/RazorpayCheckout";

// const fmt = (n) =>
//   new Intl.NumberFormat("en-IN", {
//     style: "currency",
//     currency: "INR",
//     maximumFractionDigits: 0,
//   }).format(n ?? 0);

// // -----------------------------------------------------------------------------
// // Order Success Screen
// // -----------------------------------------------------------------------------
// const OrderSuccess = ({ order, onViewOrders }) => (
//   <div className="min-h-screen bg-white flex items-center justify-center p-6">
//     <div className="max-w-md w-full text-center space-y-6">
//       <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center mx-auto">
//         <CheckCircle2 size={48} className="text-green-500" />
//       </div>
//       <div>
//         <h1 className="text-3xl font-black text-gray-900 tracking-tight">Order Placed!</h1>
//         <p className="text-gray-500 font-medium mt-2">
//           {order.paymentMethod === "cod" 
//             ? "We've received your order and will process it shortly."
//             : "Payment successful! Your order has been confirmed."}
//         </p>
//       </div>
//       <div className="bg-gray-50 rounded-[28px] p-6 text-left space-y-3">
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Order ID</span>
//           <span className="text-sm font-black text-gray-900">{order.orderId}</span>
//         </div>
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">
//             {order.paymentMethod === "cod" ? "Total Amount" : "Amount Paid"}
//           </span>
//           <span className="text-sm font-black text-gray-900">{fmt(order.totalAmount)}</span>
//         </div>
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Payment</span>
//           <span className="text-sm font-black text-gray-900 uppercase">
//             {order.paymentMethod === "cod" ? "Cash on Delivery" : "Online Payment"}
//           </span>
//         </div>
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Status</span>
//           <span className="text-xs font-black uppercase tracking-widest text-green-600 bg-green-50 px-3 py-1.5 rounded-full">
//             {order.orderStatus === "confirmed" ? "Confirmed" : order.orderStatus}
//           </span>
//         </div>
//       </div>
//       <div className="flex gap-3">
//         <button
//           onClick={onViewOrders}
//           className="flex-1 py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#F7A221] hover:text-black transition-all cursor-pointer"
//         >
//           View Orders
//         </button>
//         <a
//           href="/"
//           className="flex-1 py-4 border-2 border-gray-200 rounded-2xl font-black text-xs uppercase tracking-widest text-gray-600 hover:border-black hover:text-black transition-all text-center cursor-pointer"
//         >
//           Continue Shopping
//         </a>
//       </div>
//     </div>
//   </div>
// );

// // -----------------------------------------------------------------------------
// // Checkout � Main Page
// // -----------------------------------------------------------------------------
// const Checkout = () => {
//   const dispatch = useDispatch();
//   const navigate = useNavigate();

//   // Redux state
//   const quote = useSelector(selectQuote);
//   const quoteId = useSelector(selectQuoteId);
//   const confirmed = useSelector(selectConfirmed);
//   const placedOrder = useSelector(selectPlacedOrder);
//   const selectedAddressId = useSelector(selectSelectedAddressId);
//   const paymentMethod = useSelector(selectPaymentMethod);
//   const paymentPlan = useSelector(selectPaymentPlan);
//   const loading = useSelector(selectCheckoutLoading);
//   const error = useSelector(selectCheckoutError);
//   const razorpayKey = useSelector(selectRazorpayKey);
//   const razorpayKeyLoading = useSelector(selectRazorpayKeyLoading);
//   const razorpayKeyError = useSelector(selectRazorpayKeyError);
//   const paymentVerification = useSelector(selectPaymentVerification);

//   const defaultAddr = useSelector(selectDefaultAddress);
//   const otherAddrs = useSelector(selectOtherAddresses);
//   const cartItems = useSelector(selectCartItems);
//   const cartCount = useSelector(selectDisplayCartCount);
//   const user = useSelector(selectUser);

//   // Local state
//   const [step, setStep] = useState(1);
//   const [showAddressModal, setShowAddressModal] = useState(false);
//   const [showRazorpay, setShowRazorpay] = useState(false);
//   const [razorpayOrderData, setRazorpayOrderData] = useState(null);
//   const [paymentError, setPaymentError] = useState(null);
//   const [showPaymentErrorModal, setShowPaymentErrorModal] = useState(false);
//   const [isPlacingOrder, setIsPlacingOrder] = useState(false);

//   const allAddresses = [
//     ...(defaultAddr ? [defaultAddr] : []),
//     ...otherAddrs,
//   ];
//   const selectedAddress = allAddresses.find((a) => a._id === selectedAddressId);

//   // Fetch Razorpay key when online payment is selected
//   useEffect(() => {
//     if (paymentMethod === "online" && !razorpayKey && !razorpayKeyLoading && !razorpayKeyError) {
//       dispatch(getRazorpayKey());
//     }
//   }, [paymentMethod, razorpayKey, razorpayKeyLoading, razorpayKeyError, dispatch]);

//   // Guard: redirect to cart if cart is empty
//   useEffect(() => {
//     if (!loading.quote && cartItems.length === 0 && !placedOrder) {
//       navigate("/", { replace: true });
//     }
//   }, [cartItems.length, placedOrder, loading.quote, navigate]);

//   // Fetch quote when selected address changes and we're on step 2
//   useEffect(() => {
//     if (step === 2 && selectedAddressId && !quote && !loading.quote) {
//       handleFetchQuote();
//     }
//   }, [step, selectedAddressId]);

//   // Cleanup on unmount
//   useEffect(() => {
//     return () => {
//       dispatch(clearCheckoutErrors());
//       dispatch(resetPaymentVerification());
//     };
//   }, [dispatch]);

//   useEffect(()=>{
//     window.scrollTo({ top: 0, behavior: "smooth"})
//   }, [])

//   // -- Handlers --------------------------------------------------------------

//   const handleFetchQuote = async () => {
//     if (!selectedAddressId) return;
//     try {
//       await dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: paymentMethod,
//         })
//       ).unwrap();
//     } catch (e) {
//       toast.error(e?.message || "Could not get delivery quote", { theme: "dark" });
//     }
//   };

//   const handleStep1Next = () => {
//     if (!selectedAddressId) {
//       toast.error("Please select a delivery address", { theme: "dark" });
//       return;
//     }
//     setStep(2);
//     if (!quote) {
//       dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: paymentMethod,
//         })
//       );
//     }
//   };

//   const handlePaymentMethodSelect = (method) => {
//     dispatch(setPaymentMethod(method));
//     if (method === "online") {
//       // Reset payment plan to full when switching to online
//       dispatch(setPaymentPlan("full"));
//     }
//     // Re-fetch quote for the new payment method
//     if (quote && selectedAddressId) {
//       dispatch(resetQuote());
//       dispatch(setSelectedAddress(selectedAddressId));
//       dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: method,
//         })
//       );
//     }
//   };

//   const handlePaymentPlanSelect = (plan) => {
//     dispatch(setPaymentPlan(plan));
//     // Re-fetch quote for the new payment plan (affects totals for advance)
//     if (quote && selectedAddressId) {
//       dispatch(resetQuote());
//       dispatch(setSelectedAddress(selectedAddressId));
//       dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: paymentMethod,
//         })
//       );
//     }
//   };

//   const handlePlaceOrder = async () => {
//     if (!quoteId || !selectedAddressId) {
//       toast.error("Missing quote or address. Please refresh the page.", { theme: "dark" });
//       return;
//     }

//     setIsPlacingOrder(true);

//     try {
//       // Step 1: Confirm the quote
//       const confirmResult = await dispatch(
//         confirmCheckoutQuote({
//           quoteId,
//           paymentMethod,
//           paymentPlan,
//         })
//       ).unwrap();

//       // Step 2: Create order
//       const orderResult = await dispatch(
//         placeOrder({
//           addressId: selectedAddressId,
//           paymentMethod,
//           quoteId: confirmResult.quoteId || quoteId,
//           onlinePaymentMode: paymentPlan,
//         })
//       ).unwrap();

//       // Step 3: Handle based on payment method
//       if (paymentMethod === "cod") {
//         toast.success("?? Order placed successfully!", { theme: "dark", autoClose: 3000 });
//         // Wait a bit before redirecting so user sees success
//         setTimeout(() => {
//           dispatch(resetCheckout());
//           navigate("/account/userorders");
//         }, 1500);
//       } else if (paymentMethod === "online") {
//         // Check if we have razorpay order data
//         if (!orderResult.razorpayOrder) {
//           throw new Error(orderResult.razorpayErrorDetail?.description || "Failed to initiate payment. Please try again.");
//         }
        
//         // Check if razorpay key is available
//         if (!razorpayKey && !razorpayKeyLoading) {
//           await dispatch(getRazorpayKey()).unwrap();
//         }
        
//         if (!razorpayKey && razorpayKeyError) {
//           throw new Error("Payment gateway not configured. Please contact support or try COD.");
//         }
        
//         setRazorpayOrderData(orderResult.razorpayOrder);
//         setShowRazorpay(true);
//       }
//     } catch (e) {
//       const errorMessage = e?.message || "Failed to place order";
      
//       // Handle specific error cases
//       if (e?.code === "QUOTE_STALE") {
//         toast.info("Prices updated � please review and confirm", { theme: "dark" });
//         dispatch(fetchCheckoutQuote({ addressId: selectedAddressId, paymentMethodHint: paymentMethod }));
//       } else if (e?.code === "MISSING_RAZORPAY_ENV") {
//         toast.error("Payment not configured. Please use COD for now.", { theme: "dark" });
//       } else {
//         toast.error(errorMessage, { theme: "dark" });
//       }
      
//       setPaymentError(errorMessage);
//       setShowPaymentErrorModal(true);
//     } finally {
//       setIsPlacingOrder(false);
//     }
//   };

// const handleRazorpaySuccess = async (response) => {
//   // Razorpay modal is already closed by the component
//   // Show loading modal while verifying
//   setShowRazorpay(false);
  
//   try {
//     // Get the orderId from placedOrder or from the response notes
//     const currentOrderId = placedOrder?.order?.orderId || response.notes?.orderId;
    
//     if (!currentOrderId) {
//       throw new Error("Order ID not found. Please contact support.");
//     }
    
//     // Verify payment on backend
//     await dispatch(
//       verifyRazorpayPayment({
//         razorpay_order_id: response.razorpay_order_id,
//         razorpay_payment_id: response.razorpay_payment_id,
//         razorpay_signature: response.razorpay_signature,
//         orderId: currentOrderId,
//       })
//     ).unwrap();
    
//     toast.success("?? Payment successful! Order confirmed.", { theme: "dark", autoClose: 3000 });
    
//     // Clear checkout state and redirect to orders page
//     setTimeout(() => {
//       dispatch(resetCheckout());
//       navigate("/account/userorders");
//     }, 1500);
//   } catch (err) {
//     console.error("Payment verification failed:", err);
//     setPaymentError(err?.message || "Payment verification failed. Please contact support.");
//     setShowPaymentErrorModal(true);
//   }
// };

//   const handleRazorpayFailure = (error) => {
//     setShowRazorpay(false);
//     setPaymentError(error || "Payment failed. Please try again.");
//     setShowPaymentErrorModal(true);
//   };

//   const handleRazorpayClose = () => {
//     setShowRazorpay(false);
//     toast.info("Payment cancelled. You can try again or choose COD.", { theme: "dark" });
//   };

//   const handleRetryPayment = () => {
//     setShowPaymentErrorModal(false);
//     setPaymentError(null);
//     // Retry the order placement
//     handlePlaceOrder();
//   };

//   // -- Order placed � show success screen -----------------------------------
//   if (placedOrder?.order && paymentMethod === "cod" && !paymentVerification.loading) {
//     return (
//       <OrderSuccess
//         order={{ ...placedOrder.order, paymentMethod: placedOrder.paymentMethod }}
//         onViewOrders={() => {
//           dispatch(resetCheckout());
//           navigate("/account/userorders");
//         }}
//       />
//     );
//   }

//   // For online orders, show success only after verification
//   if (placedOrder?.order && paymentMethod === "online" && paymentVerification.success) {
//     return (
//       <OrderSuccess
//         order={{ ...placedOrder.order, paymentMethod: placedOrder.paymentMethod }}
//         onViewOrders={() => {
//           dispatch(resetCheckout());
//           navigate("/account/userorders");
//         }}
//       />
//     );
//   }

//   // Calculate advance amount for display
//   const advanceAmount = quote?.amountPayable ? Math.round(quote.amountPayable * 25 / 100) : 0;

//   // -- Main render ----------------------------------------------------------
//   return (
//     <div className="min-h-screen bg-gray-50">
//       {/* Header */}
//       <header className="bg-white border-b border-gray-100 sticky top-0 z-40">
//         <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
//           <button
//             onClick={() => step === 1 ? navigate(-1) : setStep(1)}
//             className="flex items-center gap-2 text-gray-500 hover:text-black transition-colors cursor-pointer"
//           >
//             <ArrowLeft size={18} />
//             <span className="text-xs font-black uppercase tracking-widest">
//               {step === 1 ? "Back to Cart" : "Back"}
//             </span>
//           </button>

//           <h1 className="text-sm font-black uppercase tracking-widest text-gray-900">
//             Checkout
//           </h1>

//           <div className="flex items-center gap-2">
//             {[
//               { n: 1, label: "Address" },
//               { n: 2, label: "Payment" },
//             ].map(({ n, label }) => (
//               <div key={n} className="flex items-center gap-1.5">
//                 <div
//                   className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all ${
//                     step >= n ? "bg-black text-white" : "bg-gray-100 text-gray-400"
//                   }`}
//                 >
//                   {step > n ? "?" : n}
//                 </div>
//                 <span className={`text-[10px] font-bold uppercase tracking-wider hidden sm:block ${
//                   step >= n ? "text-gray-900" : "text-gray-400"
//                 }`}>
//                   {label}
//                 </span>
//                 {n < 2 && <ChevronRight size={12} className="text-gray-300" />}
//               </div>
//             ))}
//           </div>
//         </div>
//       </header>

//       {/* Body */}
//       <div className="max-w-5xl mx-auto px-4 py-8">
//         <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">

//           {/* -- Left Panel -- */}
//           <div className="space-y-6">

//             {/* Global error */}
//             {(error.quote || error.confirm || error.placeOrder) && (
//               <div className="flex items-start gap-3 bg-red-50 border border-red-100 rounded-2xl px-4 py-4">
//                 <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
//                 <div className="flex-1">
//                   <p className="text-xs font-bold text-red-700">
//                     {error.placeOrder?.message ||
//                       error.confirm?.message ||
//                       error.quote?.message}
//                   </p>
//                 </div>
//                 <button
//                   onClick={() => dispatch(clearCheckoutErrors())}
//                   className="text-red-400 hover:text-red-600 cursor-pointer"
//                 >
//                   <X size={14} />
//                 </button>
//               </div>
//             )}

//             {/* -- Step 1: Address -- */}
//             {step === 1 && (
//               <div className="bg-white rounded-[32px] p-6 sm:p-8 shadow-sm">
//                 <div className="flex items-center gap-3 mb-6">
//                   <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white text-xs font-black">1</div>
//                   <h2 className="text-lg font-black text-gray-900">Delivery Address</h2>
//                 </div>

//                 <AddressSelector
//                   onAddAddress={() => setShowAddressModal(true)}
//                 />

//                 <button
//                   onClick={handleStep1Next}
//                   disabled={!selectedAddressId}
//                   className="mt-6 w-full py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#F7A221] hover:text-black disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
//                 >
//                   Continue to Payment <ChevronRight size={16} />
//                 </button>
//               </div>
//             )}

//             {/* -- Step 2: Payment -- */}
//             {step === 2 && (
//               <div className="bg-white rounded-[32px] p-6 sm:p-8 shadow-sm">
//                 <div className="flex items-center gap-3 mb-6">
//                   <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white text-xs font-black">2</div>
//                   <h2 className="text-lg font-black text-gray-900">Payment Method</h2>
//                 </div>

//                 {/* Selected address summary */}
//                 {selectedAddress && (
//                   <div className="bg-gray-50 rounded-2xl p-4 mb-6 flex items-start gap-3">
//                     <MapPin size={14} className="text-[#F7A221] mt-0.5 flex-shrink-0" />
//                     <div className="flex-1 min-w-0">
//                       <p className="text-xs font-black text-gray-500 uppercase tracking-widest mb-1">
//                         Delivering to
//                       </p>
//                       <p className="text-sm font-black text-gray-900">{selectedAddress.fullName}</p>
//                       <p className="text-xs text-gray-500 font-medium mt-0.5 truncate">
//                         {[selectedAddress.houseNumber, selectedAddress.area, selectedAddress.city]
//                           .filter(Boolean)
//                           .join(", ")}{" "}
//                         � {selectedAddress.postalCode}
//                       </p>
//                     </div>
//                     <button
//                       onClick={() => { setStep(1); }}
//                       className="text-[10px] font-black uppercase tracking-widest text-[#F7A221] hover:text-black transition-colors cursor-pointer whitespace-nowrap"
//                     >
//                       Change
//                     </button>
//                   </div>
//                 )}

//                 {/* Payment options */}
//                 <div className="space-y-3">
//                   {/* COD */}
//                   <button
//                     type="button"
//                     onClick={() => handlePaymentMethodSelect("cod")}
//                     className={`w-full text-left p-4 rounded-[24px] border-2 transition-all cursor-pointer ${
//                       paymentMethod === "cod"
//                         ? "border-black bg-black/[0.02]"
//                         : "border-gray-100 hover:border-gray-300"
//                     }`}
//                   >
//                     <div className="flex items-center gap-3">
//                       <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
//                         paymentMethod === "cod" ? "border-black bg-black" : "border-gray-300"
//                       }`}>
//                         {paymentMethod === "cod" && <div className="w-2 h-2 bg-white rounded-full" />}
//                       </div>
//                       <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center flex-shrink-0">
//                         <Banknote size={18} className="text-green-600" />
//                       </div>
//                       <div>
//                         <p className="font-black text-sm text-gray-900">Cash on Delivery</p>
//                         <p className="text-xs text-gray-400 font-medium mt-0.5">
//                           Pay when your order arrives
//                         </p>
//                       </div>
//                     </div>
//                   </button>

//                   {/* Online / Razorpay */}
//                   <button
//                     type="button"
//                     onClick={() => handlePaymentMethodSelect("online")}
//                     className={`w-full text-left p-4 rounded-[24px] border-2 transition-all cursor-pointer ${
//                       paymentMethod === "online"
//                         ? "border-black bg-black/[0.02]"
//                         : "border-gray-100 hover:border-gray-300"
//                     }`}
//                   >
//                     <div className="flex items-center gap-3">
//                       <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
//                         paymentMethod === "online" ? "border-black bg-black" : "border-gray-300"
//                       }`}>
//                         {paymentMethod === "online" && <div className="w-2 h-2 bg-white rounded-full" />}
//                       </div>
//                       <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
//                         <CreditCard size={18} className="text-blue-500" />
//                       </div>
//                       <div>
//                         <p className="font-black text-sm text-gray-900">Pay Online</p>
//                         <p className="text-xs text-gray-400 font-medium mt-0.5">
//                           UPI, Cards, Net Banking via Razorpay
//                         </p>
//                       </div>
//                     </div>
//                   </button>
//                 </div>

//                 {/* Payment Plan Selector (only for online) */}
//                 {paymentMethod === "online" && (
//                   <div className="mt-5 pt-3 border-t border-gray-100">
//                     <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">
//                       Payment Plan
//                     </p>
//                     <div className="flex gap-3">
//                       <button
//                         onClick={() => handlePaymentPlanSelect("full")}
//                         className={`flex-1 p-3 rounded-xl border-2 transition-all ${
//                           paymentPlan === "full"
//                             ? "border-black bg-black text-white"
//                             : "border-gray-200 bg-white text-gray-700"
//                         }`}
//                       >
//                         <div className="text-center">
//                           <span className="text-xs font-black">Pay Full</span>
//                           <p className="text-[11px] mt-1 opacity-80">{fmt(quote?.amountPayable)}</p>
//                         </div>
//                       </button>
//                       <button
//                         onClick={() => handlePaymentPlanSelect("advance")}
//                         className={`flex-1 p-3 rounded-xl border-2 transition-all ${
//                           paymentPlan === "advance"
//                             ? "border-black bg-black text-white"
//                             : "border-gray-200 bg-white text-gray-700"
//                         }`}
//                       >
//                         <div className="text-center">
//                           <div className="flex items-center justify-center gap-1">
//                             <span className="text-xs font-black">Pay Advance</span>
//                             <Clock size={10} />
//                           </div>
//                           <p className="text-[11px] mt-1 opacity-80">
//                             {fmt(advanceAmount)} + {fmt(quote?.amountPayable - advanceAmount)} later
//                           </p>
//                         </div>
//                       </button>
//                     </div>
//                     {paymentPlan === "advance" && (
//                       <p className="text-[10px] text-blue-500 font-medium mt-2 text-center">
//                         Pay 25% now, remaining at delivery
//                       </p>
//                     )}
//                   </div>
//                 )}

//                 {/* Razorpay key error warning */}
//                 {paymentMethod === "online" && razorpayKeyError && (
//                   <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-2xl p-3">
//                     <p className="text-[11px] text-yellow-700 font-medium flex items-center gap-2">
//                       <AlertCircle size={12} />
//                       {razorpayKeyError}. Please use COD or try again later.
//                     </p>
//                   </div>
//                 )}

//                 {/* Place order button */}
//                 <button
//                   onClick={handlePlaceOrder}
//                   disabled={
//                     !quote ||
//                     loading.quote ||
//                     loading.confirm ||
//                     loading.placeOrder ||
//                     isPlacingOrder ||
//                     paymentVerification.loading ||
//                     (paymentMethod === "online" && (!razorpayKey && !razorpayKeyLoading && !razorpayKeyError))
//                   }
//                   className="mt-6 w-full py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#F7A221] hover:text-black disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
//                 >
//                   {loading.confirm || loading.placeOrder || isPlacingOrder || paymentVerification.loading ? (
//                     <><Loader2 size={16} className="animate-spin" /> 
//                       {paymentVerification.loading ? "Verifying Payment..." : "Placing Order�"}
//                     </>
//                   ) : loading.quote ? (
//                     <><Loader2 size={16} className="animate-spin" /> Getting Quote�</>
//                   ) : (
//                     <>Place Order � {paymentMethod === "online" && paymentPlan === "advance" ? fmt(advanceAmount) : fmt(quote?.amountPayable)}</>
//                   )}
//                 </button>

//                 <p className="text-center text-[10px] text-gray-400 font-bold mt-3">
//                   By placing this order you agree to our Terms & Conditions
//                 </p>
//               </div>
//             )}
//           </div>

//           {/* -- Right Panel � Order Summary -- */}
//           <div className="space-y-4">
//             <div className="bg-white rounded-[32px] p-6 shadow-sm">
//               <div className="flex items-center gap-2 mb-5">
//                 <ShoppingBag size={16} className="text-gray-400" />
//                 <h3 className="text-xs font-black uppercase tracking-widest text-gray-500">
//                   Order Summary
//                 </h3>
//                 <span className="ml-auto text-xs font-black text-gray-400">
//                   {cartCount} item{cartCount !== 1 ? "s" : ""}
//                 </span>
//               </div>

//               {/* Cart items preview */}
//               <div className="space-y-3 mb-5">
//                 {cartItems.slice(0, 3).map((item, i) => {
//                   const matchedVariant = item.product?.variants?.find(
//                     (v) => String(v._id) === String(item.variantId)
//                   ) ?? item.product?.variants?.[0];
//                   const image = matchedVariant?.images?.[0]?.url || null;
//                   const name = item.product?.title || item.product?.name || "Product";
//                   const price = item.price?.sale ?? item.price?.base;

//                   return (
//                     <div key={i} className="flex items-center gap-3">
//                       <div className="w-10 h-10 bg-gray-100 rounded-xl flex-shrink-0 overflow-hidden">
//                         {image ? (
//                           <img src={image} alt={name} className="w-full h-full object-cover" />
//                         ) : (
//                           <div className="w-full h-full flex items-center justify-center">
//                             <Package size={14} className="text-gray-300" />
//                           </div>
//                         )}
//                       </div>
//                       <div className="flex-1 min-w-0">
//                         <p className="text-xs font-bold text-gray-900 truncate">{name}</p>
//                         <p className="text-[11px] text-gray-400 font-medium">
//                           Qty: {item.quantity}
//                         </p>
//                       </div>
//                       <p className="text-xs font-black text-gray-900">
//                         {fmt(price * item.quantity)}
//                       </p>
//                     </div>
//                   );
//                 })}
//                 {cartItems.length > 3 && (
//                   <p className="text-[10px] text-gray-400 font-bold text-center">
//                     +{cartItems.length - 3} more item{cartItems.length - 3 > 1 ? "s" : ""}
//                   </p>
//                 )}
//               </div>

//               <div className="border-t border-gray-100 pt-4">
//                 {loading.quote && (
//                   <div className="flex items-center justify-center gap-2 py-4 text-gray-400">
//                     <Loader2 size={14} className="animate-spin" />
//                     <span className="text-xs font-bold">Calculating totals�</span>
//                   </div>
//                 )}

//                 {error.quote && !loading.quote && (
//                   <div className="space-y-3">
//                     <p className="text-xs text-red-500 font-bold">{error.quote.message}</p>
//                     {selectedAddressId && (
//                       <button
//                         onClick={handleFetchQuote}
//                         className="w-full py-3 text-xs font-black uppercase tracking-widest text-[#F7A221] hover:text-black border border-[#F7A221] rounded-2xl transition-colors cursor-pointer"
//                       >
//                         Retry Quote
//                       </button>
//                     )}
//                   </div>
//                 )}

//                 {quote && !loading.quote && (
//                   <PriceBreakdown
//                     quote={quote}
//                     itemCount={cartCount}
//                     paymentMethod={paymentMethod}
//                     paymentPlan={paymentPlan}
//                     compact
//                   />
//                 )}

//                 {!quote && !loading.quote && !error.quote && step === 1 && (
//                   <div className="text-center py-2">
//                     <p className="text-xs text-gray-400 font-medium">
//                       Select an address to see delivery charges & final total
//                     </p>
//                   </div>
//                 )}
//               </div>
//             </div>

//             {quote?.deliveryEstimate && (
//               <div className="bg-white rounded-[28px] p-5 shadow-sm flex items-center gap-3">
//                 <Truck size={18} className="text-[#F7A221] flex-shrink-0" />
//                 <div>
//                   <p className="text-xs font-black text-gray-900">Estimated Delivery</p>
//                   <p className="text-[11px] text-gray-500 font-medium mt-0.5">
//                     {quote.deliveryEstimate}
//                   </p>
//                 </div>
//               </div>
//             )}
//           </div>
//         </div>
//       </div>

//       {/* Address form modal */}
//       {showAddressModal && (
//         <AddressFormModal
//           initial={null}
//           onSubmit={async () => {
//             setShowAddressModal(false);
//           }}
//           onClose={() => setShowAddressModal(false)}
//           isSaving={false}
//           error={null}
//         />
//       )}

//       {/* Razorpay Checkout Modal */}
//       {showRazorpay && razorpayOrderData && razorpayKey && (
//         <RazorpayCheckout
//           razorpayOrder={razorpayOrderData}
//           razorpayKey={razorpayKey}
//           orderId={placedOrder?.order?.orderId}
//           totalAmount={quote?.amountPayable}
//           userEmail={user?.email}
//           userName={user?.name}
//           userPhone={selectedAddress?.phone}
//           onSuccess={handleRazorpaySuccess}
//           onFailure={handleRazorpayFailure}
//           onClose={handleRazorpayClose}
//           onRetry={handleRetryPayment}
//         />
//       )}

//       {/* Payment verification loading */}
//       {paymentVerification.loading && (
//         <PaymentLoadingModal message="Verifying your payment..." />
//       )}

//       {/* Payment Error Modal */}
//       {showPaymentErrorModal && (
//         <PaymentErrorModal
//           error={paymentError}
//           onRetry={handleRetryPayment}
//           onClose={() => {
//             setShowPaymentErrorModal(false);
//             setPaymentError(null);
//           }}
//         />
//       )}
//     </div>
//   );
// };

// export default Checkout;


// import React, { useEffect, useState } from "react";
// import { useNavigate } from "react-router-dom";
// import { useDispatch, useSelector } from "react-redux";
// import { toast } from "react-toastify";
// import {
//   ChevronRight, ChevronLeft, Loader2, MapPin,
//   CreditCard, Truck, CheckCircle2, Package,
//   AlertCircle, ArrowLeft, ShoppingBag, Banknote,
//   X, Clock,
// } from "lucide-react";

// // Redux � checkout
// import {
//   fetchCheckoutQuote,
//   confirmCheckoutQuote,
//   placeOrder,
//   setSelectedAddress,
//   setPaymentMethod,
//   setPaymentPlan,
//   resetCheckout,
//   resetQuote ,
//   clearCheckoutErrors,
//   selectQuote,
//   selectQuoteId,
//   selectConfirmed,
//   selectPlacedOrder,
//   selectSelectedAddressId,
//   selectPaymentMethod,
//   selectPaymentPlan,
//   selectCheckoutLoading,
//   selectCheckoutError,
//   getRazorpayKey,
//   selectRazorpayKey,
//   selectRazorpayKeyLoading,
//   selectRazorpayKeyError,
//   verifyRazorpayPayment,
//   selectPaymentVerification,
//   resetPaymentVerification,
// } from "../../components/REDUX_FEATURES/REDUX_SLICES/checkoutSlice/checkoutSlice";

// // Redux � address
// import {
//   selectDefaultAddress,
//   selectOtherAddresses,
// } from "../../components/REDUX_FEATURES/REDUX_SLICES/Useraddressslice";

// // Redux � cart
// import {
//   selectCartItems,
//   selectDisplayCartCount,
//   selectCartTotalAmount,
// } from "../../components/REDUX_FEATURES/REDUX_SLICES/userCartSlice";

// // Redux � auth
// import { selectUser } from "../../components/REDUX_FEATURES/REDUX_SLICES/authSlice";

// // Components
// import AddressSelector from "./AddressSelector/AddressSelector";
// import PriceBreakdown from "./PriceBreakdown/PriceBreakdown";
// import AddressFormModal from "../User_Dash_Segment/UserSubPages/UserAddress";
// import RazorpayCheckout, { PaymentErrorModal, PaymentLoadingModal } from "./RazorpayCheckout/RazorpayCheckout";

// const fmt = (n) =>
//   new Intl.NumberFormat("en-IN", {
//     style: "currency",
//     currency: "INR",
//     maximumFractionDigits: 0,
//   }).format(n ?? 0);

// // -----------------------------------------------------------------------------
// // Order Success Screen
// // -----------------------------------------------------------------------------
// const OrderSuccess = ({ order, onViewOrders }) => (
//   <div className="min-h-screen bg-white flex items-center justify-center p-6">
//     <div className="max-w-md w-full text-center space-y-6">
//       <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center mx-auto">
//         <CheckCircle2 size={48} className="text-green-500" />
//       </div>
//       <div>
//         <h1 className="text-3xl font-black text-gray-900 tracking-tight">Order Placed!</h1>
//         <p className="text-gray-500 font-medium mt-2">
//           {order.paymentMethod === "cod" 
//             ? "We've received your order and will process it shortly."
//             : "Payment successful! Your order has been confirmed."}
//         </p>
//       </div>
//       <div className="bg-gray-50 rounded-[28px] p-6 text-left space-y-3">
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Order ID</span>
//           <span className="text-sm font-black text-gray-900">{order.orderId}</span>
//         </div>
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">
//             {order.paymentMethod === "cod" ? "Total Amount" : "Amount Paid"}
//           </span>
//           <span className="text-sm font-black text-gray-900">{fmt(order.totalAmount)}</span>
//         </div>
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Payment</span>
//           <span className="text-sm font-black text-gray-900 uppercase">
//             {order.paymentMethod === "cod" ? "Cash on Delivery" : "Online Payment"}
//           </span>
//         </div>
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Status</span>
//           <span className="text-xs font-black uppercase tracking-widest text-green-600 bg-green-50 px-3 py-1.5 rounded-full">
//             {order.orderStatus === "confirmed" ? "Confirmed" : order.orderStatus}
//           </span>
//         </div>
//       </div>
//       <div className="flex gap-3">
//         <button
//           onClick={onViewOrders}
//           className="flex-1 py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#F7A221] hover:text-black transition-all cursor-pointer"
//         >
//           View Orders
//         </button>
//         <a
//           href="/"
//           className="flex-1 py-4 border-2 border-gray-200 rounded-2xl font-black text-xs uppercase tracking-widest text-gray-600 hover:border-black hover:text-black transition-all text-center cursor-pointer"
//         >
//           Continue Shopping
//         </a>
//       </div>
//     </div>
//   </div>
// );

// // -----------------------------------------------------------------------------
// // Checkout � Main Page
// // -----------------------------------------------------------------------------
// const Checkout = () => {
//   const dispatch = useDispatch();
//   const navigate = useNavigate();

//   // Redux state
//   const quote = useSelector(selectQuote);
//   const quoteId = useSelector(selectQuoteId);
//   const confirmed = useSelector(selectConfirmed);
//   const placedOrder = useSelector(selectPlacedOrder);
//   const selectedAddressId = useSelector(selectSelectedAddressId);
//   const paymentMethod = useSelector(selectPaymentMethod);
//   const paymentPlan = useSelector(selectPaymentPlan);
//   const loading = useSelector(selectCheckoutLoading);
//   const error = useSelector(selectCheckoutError);
//   const razorpayKey = useSelector(selectRazorpayKey);
//   const razorpayKeyLoading = useSelector(selectRazorpayKeyLoading);
//   const razorpayKeyError = useSelector(selectRazorpayKeyError);
//   const paymentVerification = useSelector(selectPaymentVerification);

//   const defaultAddr = useSelector(selectDefaultAddress);
//   const otherAddrs = useSelector(selectOtherAddresses);
//   const cartItems = useSelector(selectCartItems);
//   const cartCount = useSelector(selectDisplayCartCount);
//   const user = useSelector(selectUser);

//   // Local state
//   const [step, setStep] = useState(1);
//   const [showAddressModal, setShowAddressModal] = useState(false);
//   const [showRazorpay, setShowRazorpay] = useState(false);
//   const [razorpayOrderData, setRazorpayOrderData] = useState(null);
//   const [paymentError, setPaymentError] = useState(null);
//   const [showPaymentErrorModal, setShowPaymentErrorModal] = useState(false);
//   const [isPlacingOrder, setIsPlacingOrder] = useState(false);

//   const allAddresses = [
//     ...(defaultAddr ? [defaultAddr] : []),
//     ...otherAddrs,
//   ];
//   const selectedAddress = allAddresses.find((a) => a._id === selectedAddressId);

//   // Fetch Razorpay key when online payment is selected
//   useEffect(() => {
//     if (paymentMethod === "online" && !razorpayKey && !razorpayKeyLoading && !razorpayKeyError) {
//       dispatch(getRazorpayKey());
//     }
//   }, [paymentMethod, razorpayKey, razorpayKeyLoading, razorpayKeyError, dispatch]);

//   // Guard: redirect to cart if cart is empty
//   useEffect(() => {
//     if (!loading.quote && cartItems.length === 0 && !placedOrder) {
//       navigate("/", { replace: true });
//     }
//   }, [cartItems.length, placedOrder, loading.quote, navigate]);

//   // Fetch quote when selected address changes and we're on step 2
//   useEffect(() => {
//     if (step === 2 && selectedAddressId && !quote && !loading.quote) {
//       handleFetchQuote();
//     }
//   }, [step, selectedAddressId]);

//   // Cleanup on unmount
//   useEffect(() => {
//     return () => {
//       dispatch(clearCheckoutErrors());
//       dispatch(resetPaymentVerification());
//     };
//   }, [dispatch]);

//   // -- Handlers --------------------------------------------------------------

//   const handleFetchQuote = async () => {
//     if (!selectedAddressId) return;
//     try {
//       await dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: paymentMethod,
//         })
//       ).unwrap();
//     } catch (e) {
//       toast.error(e?.message || "Could not get delivery quote", { theme: "dark" });
//     }
//   };

//   const handleStep1Next = () => {
//     if (!selectedAddressId) {
//       toast.error("Please select a delivery address", { theme: "dark" });
//       return;
//     }
//     setStep(2);
//     if (!quote) {
//       dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: paymentMethod,
//         })
//       );
//     }
//   };

//   const handlePaymentMethodSelect = (method) => {
//     dispatch(setPaymentMethod(method));
//     if (method === "online") {
//       // Reset payment plan to full when switching to online
//       dispatch(setPaymentPlan("full"));
//     }
//     // Re-fetch quote for the new payment method
//     if (quote && selectedAddressId) {
//       dispatch(resetQuote());
//       dispatch(setSelectedAddress(selectedAddressId));
//       dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: method,
//         })
//       );
//     }
//   };

//   const handlePaymentPlanSelect = (plan) => {
//     dispatch(setPaymentPlan(plan));
//     // Re-fetch quote for the new payment plan (affects totals for advance)
//     if (quote && selectedAddressId) {
//       dispatch(resetQuote());
//       dispatch(setSelectedAddress(selectedAddressId));
//       dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: paymentMethod,
//         })
//       );
//     }
//   };

//   const handlePlaceOrder = async () => {
//     if (!quoteId || !selectedAddressId) {
//       toast.error("Missing quote or address. Please refresh the page.", { theme: "dark" });
//       return;
//     }

//     setIsPlacingOrder(true);

//     try {
//       // Step 1: Confirm the quote
//       const confirmResult = await dispatch(
//         confirmCheckoutQuote({
//           quoteId,
//           paymentMethod,
//           paymentPlan,
//         })
//       ).unwrap();

//       // Step 2: Create order
//       const orderResult = await dispatch(
//         placeOrder({
//           addressId: selectedAddressId,
//           paymentMethod,
//           quoteId: confirmResult.quoteId || quoteId,
//           onlinePaymentMode: paymentPlan,
//         })
//       ).unwrap();

//       // Step 3: Handle based on payment method
//       if (paymentMethod === "cod") {
//         toast.success("?? Order placed successfully!", { theme: "dark", autoClose: 3000 });
//         // Wait a bit before redirecting so user sees success
//         setTimeout(() => {
//           dispatch(resetCheckout());
//           navigate("/account/userorders");
//         }, 1500);
//       } else if (paymentMethod === "online") {
//         // Check if we have razorpay order data
//         if (!orderResult.razorpayOrder) {
//           throw new Error(orderResult.razorpayErrorDetail?.description || "Failed to initiate payment. Please try again.");
//         }
        
//         // Check if razorpay key is available
//         if (!razorpayKey && !razorpayKeyLoading) {
//           await dispatch(getRazorpayKey()).unwrap();
//         }
        
//         if (!razorpayKey && razorpayKeyError) {
//           throw new Error("Payment gateway not configured. Please contact support or try COD.");
//         }
        
//         setRazorpayOrderData(orderResult.razorpayOrder);
//         setShowRazorpay(true);
//       }
//     } catch (e) {
//       const errorMessage = e?.message || "Failed to place order";
      
//       // Handle specific error cases
//       if (e?.code === "QUOTE_STALE") {
//         toast.info("Prices updated � please review and confirm", { theme: "dark" });
//         dispatch(fetchCheckoutQuote({ addressId: selectedAddressId, paymentMethodHint: paymentMethod }));
//       } else if (e?.code === "MISSING_RAZORPAY_ENV") {
//         toast.error("Payment not configured. Please use COD for now.", { theme: "dark" });
//       } else {
//         toast.error(errorMessage, { theme: "dark" });
//       }
      
//       setPaymentError(errorMessage);
//       setShowPaymentErrorModal(true);
//     } finally {
//       setIsPlacingOrder(false);
//     }
//   };

//   const handleRazorpaySuccess = async (response) => {
//     setShowRazorpay(false);
    
//     try {
//       // Verify payment on backend
//       await dispatch(
//         verifyRazorpayPayment({
//           razorpay_order_id: response.razorpay_order_id,
//           razorpay_payment_id: response.razorpay_payment_id,
//           razorpay_signature: response.razorpay_signature,
//           orderId: placedOrder?.order?.orderId,
//         })
//       ).unwrap();
      
//       toast.success("?? Payment successful! Order confirmed.", { theme: "dark", autoClose: 3000 });
      
//       // Clear checkout state and redirect
//       setTimeout(() => {
//         dispatch(resetCheckout());
//         navigate("/account/userorders");
//       }, 1500);
//     } catch (err) {
//       console.error("Payment verification failed:", err);
//       setPaymentError(err?.message || "Payment verification failed. Please contact support.");
//       setShowPaymentErrorModal(true);
//     }
//   };

//   const handleRazorpayFailure = (error) => {
//     setShowRazorpay(false);
//     setPaymentError(error || "Payment failed. Please try again.");
//     setShowPaymentErrorModal(true);
//   };

//   const handleRazorpayClose = () => {
//     setShowRazorpay(false);
//     toast.info("Payment cancelled. You can try again or choose COD.", { theme: "dark" });
//   };

//   const handleRetryPayment = () => {
//     setShowPaymentErrorModal(false);
//     setPaymentError(null);
//     // Retry the order placement
//     handlePlaceOrder();
//   };

//   // -- Order placed � show success screen -----------------------------------
//   if (placedOrder?.order && paymentMethod === "cod" && !paymentVerification.loading) {
//     return (
//       <OrderSuccess
//         order={{ ...placedOrder.order, paymentMethod: placedOrder.paymentMethod }}
//         onViewOrders={() => {
//           dispatch(resetCheckout());
//           navigate("/account/userorders");
//         }}
//       />
//     );
//   }

//   // For online orders, show success only after verification
//   if (placedOrder?.order && paymentMethod === "online" && paymentVerification.success) {
//     return (
//       <OrderSuccess
//         order={{ ...placedOrder.order, paymentMethod: placedOrder.paymentMethod }}
//         onViewOrders={() => {
//           dispatch(resetCheckout());
//           navigate("/account/userorders");
//         }}
//       />
//     );
//   }

//   // Calculate advance amount for display
//   const advanceAmount = quote?.amountPayable ? Math.round(quote.amountPayable * 25 / 100) : 0;

//   // -- Main render ----------------------------------------------------------
//   return (
//     <div className="min-h-screen bg-gray-50">
//       {/* Header */}
//       <header className="bg-white border-b border-gray-100 sticky top-0 z-40">
//         <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
//           <button
//             onClick={() => step === 1 ? navigate(-1) : setStep(1)}
//             className="flex items-center gap-2 text-gray-500 hover:text-black transition-colors cursor-pointer"
//           >
//             <ArrowLeft size={18} />
//             <span className="text-xs font-black uppercase tracking-widest">
//               {step === 1 ? "Back to Cart" : "Back"}
//             </span>
//           </button>

//           <h1 className="text-sm font-black uppercase tracking-widest text-gray-900">
//             Checkout
//           </h1>

//           <div className="flex items-center gap-2">
//             {[
//               { n: 1, label: "Address" },
//               { n: 2, label: "Payment" },
//             ].map(({ n, label }) => (
//               <div key={n} className="flex items-center gap-1.5">
//                 <div
//                   className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all ${
//                     step >= n ? "bg-black text-white" : "bg-gray-100 text-gray-400"
//                   }`}
//                 >
//                   {step > n ? "?" : n}
//                 </div>
//                 <span className={`text-[10px] font-bold uppercase tracking-wider hidden sm:block ${
//                   step >= n ? "text-gray-900" : "text-gray-400"
//                 }`}>
//                   {label}
//                 </span>
//                 {n < 2 && <ChevronRight size={12} className="text-gray-300" />}
//               </div>
//             ))}
//           </div>
//         </div>
//       </header>

//       {/* Body */}
//       <div className="max-w-5xl mx-auto px-4 py-8">
//         <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">

//           {/* -- Left Panel -- */}
//           <div className="space-y-6">

//             {/* Global error */}
//             {(error.quote || error.confirm || error.placeOrder) && (
//               <div className="flex items-start gap-3 bg-red-50 border border-red-100 rounded-2xl px-4 py-4">
//                 <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
//                 <div className="flex-1">
//                   <p className="text-xs font-bold text-red-700">
//                     {error.placeOrder?.message ||
//                       error.confirm?.message ||
//                       error.quote?.message}
//                   </p>
//                 </div>
//                 <button
//                   onClick={() => dispatch(clearCheckoutErrors())}
//                   className="text-red-400 hover:text-red-600 cursor-pointer"
//                 >
//                   <X size={14} />
//                 </button>
//               </div>
//             )}

//             {/* -- Step 1: Address -- */}
//             {step === 1 && (
//               <div className="bg-white rounded-[32px] p-6 sm:p-8 shadow-sm">
//                 <div className="flex items-center gap-3 mb-6">
//                   <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white text-xs font-black">1</div>
//                   <h2 className="text-lg font-black text-gray-900">Delivery Address</h2>
//                 </div>

//                 <AddressSelector
//                   onAddAddress={() => setShowAddressModal(true)}
//                 />

//                 <button
//                   onClick={handleStep1Next}
//                   disabled={!selectedAddressId}
//                   className="mt-6 w-full py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#F7A221] hover:text-black disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
//                 >
//                   Continue to Payment <ChevronRight size={16} />
//                 </button>
//               </div>
//             )}

//             {/* -- Step 2: Payment -- */}
//             {step === 2 && (
//               <div className="bg-white rounded-[32px] p-6 sm:p-8 shadow-sm">
//                 <div className="flex items-center gap-3 mb-6">
//                   <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white text-xs font-black">2</div>
//                   <h2 className="text-lg font-black text-gray-900">Payment Method</h2>
//                 </div>

//                 {/* Selected address summary */}
//                 {selectedAddress && (
//                   <div className="bg-gray-50 rounded-2xl p-4 mb-6 flex items-start gap-3">
//                     <MapPin size={14} className="text-[#F7A221] mt-0.5 flex-shrink-0" />
//                     <div className="flex-1 min-w-0">
//                       <p className="text-xs font-black text-gray-500 uppercase tracking-widest mb-1">
//                         Delivering to
//                       </p>
//                       <p className="text-sm font-black text-gray-900">{selectedAddress.fullName}</p>
//                       <p className="text-xs text-gray-500 font-medium mt-0.5 truncate">
//                         {[selectedAddress.houseNumber, selectedAddress.area, selectedAddress.city]
//                           .filter(Boolean)
//                           .join(", ")}{" "}
//                         � {selectedAddress.postalCode}
//                       </p>
//                     </div>
//                     <button
//                       onClick={() => { setStep(1); }}
//                       className="text-[10px] font-black uppercase tracking-widest text-[#F7A221] hover:text-black transition-colors cursor-pointer whitespace-nowrap"
//                     >
//                       Change
//                     </button>
//                   </div>
//                 )}

//                 {/* Payment options */}
//                 <div className="space-y-3">
//                   {/* COD */}
//                   <button
//                     type="button"
//                     onClick={() => handlePaymentMethodSelect("cod")}
//                     className={`w-full text-left p-4 rounded-[24px] border-2 transition-all cursor-pointer ${
//                       paymentMethod === "cod"
//                         ? "border-black bg-black/[0.02]"
//                         : "border-gray-100 hover:border-gray-300"
//                     }`}
//                   >
//                     <div className="flex items-center gap-3">
//                       <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
//                         paymentMethod === "cod" ? "border-black bg-black" : "border-gray-300"
//                       }`}>
//                         {paymentMethod === "cod" && <div className="w-2 h-2 bg-white rounded-full" />}
//                       </div>
//                       <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center flex-shrink-0">
//                         <Banknote size={18} className="text-green-600" />
//                       </div>
//                       <div>
//                         <p className="font-black text-sm text-gray-900">Cash on Delivery</p>
//                         <p className="text-xs text-gray-400 font-medium mt-0.5">
//                           Pay when your order arrives
//                         </p>
//                       </div>
//                     </div>
//                   </button>

//                   {/* Online / Razorpay */}
//                   <button
//                     type="button"
//                     onClick={() => handlePaymentMethodSelect("online")}
//                     className={`w-full text-left p-4 rounded-[24px] border-2 transition-all cursor-pointer ${
//                       paymentMethod === "online"
//                         ? "border-black bg-black/[0.02]"
//                         : "border-gray-100 hover:border-gray-300"
//                     }`}
//                   >
//                     <div className="flex items-center gap-3">
//                       <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
//                         paymentMethod === "online" ? "border-black bg-black" : "border-gray-300"
//                       }`}>
//                         {paymentMethod === "online" && <div className="w-2 h-2 bg-white rounded-full" />}
//                       </div>
//                       <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
//                         <CreditCard size={18} className="text-blue-500" />
//                       </div>
//                       <div>
//                         <p className="font-black text-sm text-gray-900">Pay Online</p>
//                         <p className="text-xs text-gray-400 font-medium mt-0.5">
//                           UPI, Cards, Net Banking via Razorpay
//                         </p>
//                       </div>
//                     </div>
//                   </button>
//                 </div>

//                 {/* Payment Plan Selector (only for online) */}
//                 {paymentMethod === "online" && (
//                   <div className="mt-5 pt-3 border-t border-gray-100">
//                     <p className="text-[10px] font-black uppercase tracking-widest text-gray-500 mb-3">
//                       Payment Plan
//                     </p>
//                     <div className="flex gap-3">
//                       <button
//                         onClick={() => handlePaymentPlanSelect("full")}
//                         className={`flex-1 p-3 rounded-xl border-2 transition-all ${
//                           paymentPlan === "full"
//                             ? "border-black bg-black text-white"
//                             : "border-gray-200 bg-white text-gray-700"
//                         }`}
//                       >
//                         <div className="text-center">
//                           <span className="text-xs font-black">Pay Full</span>
//                           <p className="text-[11px] mt-1 opacity-80">{fmt(quote?.amountPayable)}</p>
//                         </div>
//                       </button>
//                       <button
//                         onClick={() => handlePaymentPlanSelect("advance")}
//                         className={`flex-1 p-3 rounded-xl border-2 transition-all ${
//                           paymentPlan === "advance"
//                             ? "border-black bg-black text-white"
//                             : "border-gray-200 bg-white text-gray-700"
//                         }`}
//                       >
//                         <div className="text-center">
//                           <div className="flex items-center justify-center gap-1">
//                             <span className="text-xs font-black">Pay Advance</span>
//                             <Clock size={10} />
//                           </div>
//                           <p className="text-[11px] mt-1 opacity-80">
//                             {fmt(advanceAmount)} + {fmt(quote?.amountPayable - advanceAmount)} later
//                           </p>
//                         </div>
//                       </button>
//                     </div>
//                     {paymentPlan === "advance" && (
//                       <p className="text-[10px] text-blue-500 font-medium mt-2 text-center">
//                         Pay 25% now, remaining at delivery
//                       </p>
//                     )}
//                   </div>
//                 )}

//                 {/* Razorpay key error warning */}
//                 {paymentMethod === "online" && razorpayKeyError && (
//                   <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-2xl p-3">
//                     <p className="text-[11px] text-yellow-700 font-medium flex items-center gap-2">
//                       <AlertCircle size={12} />
//                       {razorpayKeyError}. Please use COD or try again later.
//                     </p>
//                   </div>
//                 )}

//                 {/* Place order button */}
//                 <button
//                   onClick={handlePlaceOrder}
//                   disabled={
//                     !quote ||
//                     loading.quote ||
//                     loading.confirm ||
//                     loading.placeOrder ||
//                     isPlacingOrder ||
//                     paymentVerification.loading ||
//                     (paymentMethod === "online" && (!razorpayKey && !razorpayKeyLoading && !razorpayKeyError))
//                   }
//                   className="mt-6 w-full py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#F7A221] hover:text-black disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
//                 >
//                   {loading.confirm || loading.placeOrder || isPlacingOrder || paymentVerification.loading ? (
//                     <><Loader2 size={16} className="animate-spin" /> 
//                       {paymentVerification.loading ? "Verifying Payment..." : "Placing Order�"}
//                     </>
//                   ) : loading.quote ? (
//                     <><Loader2 size={16} className="animate-spin" /> Getting Quote�</>
//                   ) : (
//                     <>Place Order � {paymentMethod === "online" && paymentPlan === "advance" ? fmt(advanceAmount) : fmt(quote?.amountPayable)}</>
//                   )}
//                 </button>

//                 <p className="text-center text-[10px] text-gray-400 font-bold mt-3">
//                   By placing this order you agree to our Terms & Conditions
//                 </p>
//               </div>
//             )}
//           </div>

//           {/* -- Right Panel � Order Summary -- */}
//           <div className="space-y-4">
//             <div className="bg-white rounded-[32px] p-6 shadow-sm">
//               <div className="flex items-center gap-2 mb-5">
//                 <ShoppingBag size={16} className="text-gray-400" />
//                 <h3 className="text-xs font-black uppercase tracking-widest text-gray-500">
//                   Order Summary
//                 </h3>
//                 <span className="ml-auto text-xs font-black text-gray-400">
//                   {cartCount} item{cartCount !== 1 ? "s" : ""}
//                 </span>
//               </div>

//               {/* Cart items preview */}
//               <div className="space-y-3 mb-5">
//                 {cartItems.slice(0, 3).map((item, i) => {
//                   const matchedVariant = item.product?.variants?.find(
//                     (v) => String(v._id) === String(item.variantId)
//                   ) ?? item.product?.variants?.[0];
//                   const image = matchedVariant?.images?.[0]?.url || null;
//                   const name = item.product?.title || item.product?.name || "Product";
//                   const price = item.price?.sale ?? item.price?.base;

//                   return (
//                     <div key={i} className="flex items-center gap-3">
//                       <div className="w-10 h-10 bg-gray-100 rounded-xl flex-shrink-0 overflow-hidden">
//                         {image ? (
//                           <img src={image} alt={name} className="w-full h-full object-cover" />
//                         ) : (
//                           <div className="w-full h-full flex items-center justify-center">
//                             <Package size={14} className="text-gray-300" />
//                           </div>
//                         )}
//                       </div>
//                       <div className="flex-1 min-w-0">
//                         <p className="text-xs font-bold text-gray-900 truncate">{name}</p>
//                         <p className="text-[11px] text-gray-400 font-medium">
//                           Qty: {item.quantity}
//                         </p>
//                       </div>
//                       <p className="text-xs font-black text-gray-900">
//                         {fmt(price * item.quantity)}
//                       </p>
//                     </div>
//                   );
//                 })}
//                 {cartItems.length > 3 && (
//                   <p className="text-[10px] text-gray-400 font-bold text-center">
//                     +{cartItems.length - 3} more item{cartItems.length - 3 > 1 ? "s" : ""}
//                   </p>
//                 )}
//               </div>

//               <div className="border-t border-gray-100 pt-4">
//                 {loading.quote && (
//                   <div className="flex items-center justify-center gap-2 py-4 text-gray-400">
//                     <Loader2 size={14} className="animate-spin" />
//                     <span className="text-xs font-bold">Calculating totals�</span>
//                   </div>
//                 )}

//                 {error.quote && !loading.quote && (
//                   <div className="space-y-3">
//                     <p className="text-xs text-red-500 font-bold">{error.quote.message}</p>
//                     {selectedAddressId && (
//                       <button
//                         onClick={handleFetchQuote}
//                         className="w-full py-3 text-xs font-black uppercase tracking-widest text-[#F7A221] hover:text-black border border-[#F7A221] rounded-2xl transition-colors cursor-pointer"
//                       >
//                         Retry Quote
//                       </button>
//                     )}
//                   </div>
//                 )}

//                 {quote && !loading.quote && (
//                   <PriceBreakdown
//                     quote={quote}
//                     itemCount={cartCount}
//                     paymentMethod={paymentMethod}
//                     paymentPlan={paymentPlan}
//                     compact
//                   />
//                 )}

//                 {!quote && !loading.quote && !error.quote && step === 1 && (
//                   <div className="text-center py-2">
//                     <p className="text-xs text-gray-400 font-medium">
//                       Select an address to see delivery charges & final total
//                     </p>
//                   </div>
//                 )}
//               </div>
//             </div>

//             {quote?.deliveryEstimate && (
//               <div className="bg-white rounded-[28px] p-5 shadow-sm flex items-center gap-3">
//                 <Truck size={18} className="text-[#F7A221] flex-shrink-0" />
//                 <div>
//                   <p className="text-xs font-black text-gray-900">Estimated Delivery</p>
//                   <p className="text-[11px] text-gray-500 font-medium mt-0.5">
//                     {quote.deliveryEstimate}
//                   </p>
//                 </div>
//               </div>
//             )}
//           </div>
//         </div>
//       </div>

//       {/* Address form modal */}
//       {showAddressModal && (
//         <AddressFormModal
//           initial={null}
//           onSubmit={async () => {
//             setShowAddressModal(false);
//           }}
//           onClose={() => setShowAddressModal(false)}
//           isSaving={false}
//           error={null}
//         />
//       )}

//       {/* Razorpay Checkout Modal */}
//       {showRazorpay && razorpayOrderData && razorpayKey && (
//         <RazorpayCheckout
//           razorpayOrder={razorpayOrderData}
//           razorpayKey={razorpayKey}
//           orderId={placedOrder?.order?.orderId}
//           totalAmount={quote?.amountPayable}
//           userEmail={user?.email}
//           userName={user?.name}
//           userPhone={selectedAddress?.phone}
//           onSuccess={handleRazorpaySuccess}
//           onFailure={handleRazorpayFailure}
//           onClose={handleRazorpayClose}
//           onRetry={handleRetryPayment}
//         />
//       )}

//       {/* Payment verification loading */}
//       {paymentVerification.loading && (
//         <PaymentLoadingModal message="Verifying your payment..." />
//       )}

//       {/* Payment Error Modal */}
//       {showPaymentErrorModal && (
//         <PaymentErrorModal
//           error={paymentError}
//           onRetry={handleRetryPayment}
//           onClose={() => {
//             setShowPaymentErrorModal(false);
//             setPaymentError(null);
//           }}
//         />
//       )}
//     </div>
//   );
// };

// export default Checkout;
// upper code getting update by addding online razropay etc >>?>?>?>?>???????????>>>>>>>>>>>>>>>>>>>>>

// import React, { useEffect, useState } from "react";
// import { useNavigate } from "react-router-dom";
// import { useDispatch, useSelector } from "react-redux";
// import { toast } from "react-toastify";
// import {
//   ChevronRight, ChevronLeft, Loader2, MapPin,
//   CreditCard, Truck, CheckCircle2, Package,
//   AlertCircle, ArrowLeft, ShoppingBag, Banknote,
//   X,
// } from "lucide-react";

// // Redux � checkout
// import {
//   fetchCheckoutQuote,
//   confirmCheckoutQuote,
//   placeOrder,
//   setSelectedAddress,
//   setPaymentMethod,
//   resetCheckout,
//   clearCheckoutErrors,
//   selectQuote,
//   selectQuoteId,
//   selectConfirmed,
//   selectPlacedOrder,
//   selectSelectedAddressId,
//   selectPaymentMethod,
//   selectCheckoutLoading,
//   selectCheckoutError,
// } from "../../components/REDUX_FEATURES/REDUX_SLICES/checkoutSlice/checkoutSlice";

// // Redux � address
// import {
//   selectDefaultAddress,
//   selectOtherAddresses,
// } from "../../components/REDUX_FEATURES/REDUX_SLICES/Useraddressslice";

// // Redux � cart
// import {
//   selectCartItems,
//   selectDisplayCartCount,
//   selectCartTotalAmount,
// } from "../../components/REDUX_FEATURES/REDUX_SLICES/userCartSlice";

// // Components
// import AddressSelector from "./AddressSelector/AddressSelector";
// import PriceBreakdown from "./PriceBreakdown/PriceBreakdown";
// import AddressFormModal from "../User_Dash_Segment/UserSubPages/UserAddress"; // reuse existing modal

// const fmt = (n) =>
//   new Intl.NumberFormat("en-IN", {
//     style: "currency",
//     currency: "INR",
//     maximumFractionDigits: 0,
//   }).format(n ?? 0);

// // -----------------------------------------------------------------------------
// // Coming Soon Modal � for online/Razorpay
// // -----------------------------------------------------------------------------
// const ComingSoonModal = ({ onClose }) => (
//   <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
//     <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onClose} />
//     <div className="relative bg-white rounded-[32px] w-full max-w-sm p-8 shadow-2xl text-center">
//       <div className="w-16 h-16 bg-amber-50 rounded-full flex items-center justify-center mx-auto mb-5">
//         <CreditCard size={28} className="text-[#F7A221]" />
//       </div>
//       <h3 className="text-xl font-black text-gray-900 mb-2">Coming Soon!</h3>
//       <p className="text-sm text-gray-500 font-medium mb-6 leading-relaxed">
//         Online payment via Razorpay is coming very soon. For now, please use
//         Cash on Delivery.
//       </p>
//       <button
//         onClick={onClose}
//         className="w-full py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#F7A221] hover:text-black transition-all cursor-pointer"
//       >
//         Got it, use COD
//       </button>
//     </div>
//   </div>
// );

// // -----------------------------------------------------------------------------
// // Order Success Screen
// // -----------------------------------------------------------------------------
// const OrderSuccess = ({ order, onViewOrders }) => (
//   <div className="min-h-screen bg-white flex items-center justify-center p-6">
//     <div className="max-w-md w-full text-center space-y-6">
//       {/* Animated checkmark */}
//       <div className="w-24 h-24 bg-green-50 rounded-full flex items-center justify-center mx-auto">
//         <CheckCircle2 size={48} className="text-green-500" />
//       </div>

//       <div>
//         <h1 className="text-3xl font-black text-gray-900 tracking-tight">Order Placed!</h1>
//         <p className="text-gray-500 font-medium mt-2">
//           We've received your order and will process it shortly.
//         </p>
//       </div>

//       {/* Order summary card */}
//       <div className="bg-gray-50 rounded-[28px] p-6 text-left space-y-3">
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Order ID</span>
//           <span className="text-sm font-black text-gray-900">{order.orderId}</span>
//         </div>
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Total Paid</span>
//           <span className="text-sm font-black text-gray-900">{fmt(order.totalAmount)}</span>
//         </div>
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Payment</span>
//           <span className="text-sm font-black text-gray-900 uppercase">
//             {order.paymentMethod === "cod" ? "Cash on Delivery" : "Online"}
//           </span>
//         </div>
//         <div className="flex justify-between items-center">
//           <span className="text-xs font-black uppercase tracking-widest text-gray-400">Status</span>
//           <span className="text-xs font-black uppercase tracking-widest text-green-600 bg-green-50 px-3 py-1.5 rounded-full">
//             {order.orderStatus}
//           </span>
//         </div>
//       </div>

//       <div className="flex gap-3">
//         <button
//           onClick={onViewOrders}
//           className="flex-1 py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-[#F7A221] hover:text-black transition-all cursor-pointer"
//         >
//           View Orders
//         </button>
//         <a
//           href="/"
//           className="flex-1 py-4 border-2 border-gray-200 rounded-2xl font-black text-xs uppercase tracking-widest text-gray-600 hover:border-black hover:text-black transition-all text-center cursor-pointer"
//         >
//           Continue Shopping
//         </a>
//       </div>
//     </div>
//   </div>
// );

// // -----------------------------------------------------------------------------
// // Checkout � Main Page
// // -----------------------------------------------------------------------------
// const Checkout = () => {
//   const dispatch = useDispatch();
//   const navigate = useNavigate();

//   // Redux state
//   const quote = useSelector(selectQuote);
//   const quoteId = useSelector(selectQuoteId);
//   const confirmed = useSelector(selectConfirmed);
//   const placedOrder = useSelector(selectPlacedOrder);
//   const selectedAddressId = useSelector(selectSelectedAddressId);
//   const paymentMethod = useSelector(selectPaymentMethod);
//   const loading = useSelector(selectCheckoutLoading);
//   const error = useSelector(selectCheckoutError);

//   const defaultAddr = useSelector(selectDefaultAddress);
//   const otherAddrs = useSelector(selectOtherAddresses);
//   const cartItems = useSelector(selectCartItems);
//   const cartCount = useSelector(selectDisplayCartCount);
//   const cartTotal = useSelector(selectCartTotalAmount);

//   // Local state
//   const [step, setStep] = useState(1); // 1 = address, 2 = payment
//   const [showAddressModal, setShowAddressModal] = useState(false);
//   const [showComingSoon, setShowComingSoon] = useState(false);

//   // Build full address list for display
//   const allAddresses = [
//     ...(defaultAddr ? [defaultAddr] : []),
//     ...otherAddrs,
//   ];

//   const selectedAddress = allAddresses.find((a) => a._id === selectedAddressId);

//   // Guard: redirect to cart if cart is empty
//   useEffect(() => {
//     if (!loading.quote && cartItems.length === 0 && !placedOrder) {
//       navigate("/", { replace: true });
//     }
//   }, [cartItems.length, placedOrder, loading.quote, navigate]);

//   // Fetch quote whenever selected address changes and we're on step 2
//   useEffect(() => {
//     if (step === 2 && selectedAddressId && !quote && !loading.quote) {
//       handleFetchQuote();
//     }
//   }, [step, selectedAddressId]);

//   // Cleanup on unmount
//   useEffect(() => {
//     return () => {
//       dispatch(clearCheckoutErrors());
//     };
//   }, [dispatch]);

//   // -- Handlers --------------------------------------------------------------

//   const handleFetchQuote = async () => {
//     if (!selectedAddressId) return;
//     try {
//       await dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: "cod",
//         })
//       ).unwrap();
//     } catch (e) {
//       toast.error(e?.message || "Could not get delivery quote", { theme: "dark" });
//     }
//   };

//   const handleStep1Next = () => {
//     if (!selectedAddressId) {
//       toast.error("Please select a delivery address", { theme: "dark" });
//       return;
//     }
//     setStep(2);
//     // Fetch quote for selected address
//     if (!quote) {
//       dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: "cod",
//         })
//       );
//     }
//   };

//   const handlePaymentMethodSelect = (method) => {
//     if (method === "online") {
//       setShowComingSoon(true);
//       return;
//     }
//     dispatch(setPaymentMethod(method));
//     // Re-fetch quote if method changed and quote exists
//     if (quote && selectedAddressId) {
//       dispatch(resetCheckout());
//       dispatch(setSelectedAddress(selectedAddressId));
//       dispatch(
//         fetchCheckoutQuote({
//           addressId: selectedAddressId,
//           paymentMethodHint: method,
//         })
//       );
//     }
//   };

//   const handlePlaceOrder = async () => {
//     if (!quoteId || !selectedAddressId) return;

//     try {
//       // Step 1: Confirm the quote
//       const confirmResult = await dispatch(
//         confirmCheckoutQuote({
//           quoteId,
//           paymentMethod: "cod",
//           paymentPlan: "full",
//         })
//       ).unwrap();

//       // Step 2: Place the order using the confirmed quoteId
//       await dispatch(
//         placeOrder({
//           addressId: selectedAddressId,
//           paymentMethod: "cod",
//           quoteId: confirmResult.quoteId || quoteId,
//         })
//       ).unwrap();

//       toast.success("?? Order placed successfully!", { theme: "dark", autoClose: 3000 });
//     } catch (e) {
//       const msg = e?.message || "Failed to place order";

//       // If quote stale � re-fetch automatically
//       if (e?.code === "QUOTE_STALE") {
//         toast.info("Prices updated � please review and confirm", { theme: "dark" });
//         dispatch(fetchCheckoutQuote({ addressId: selectedAddressId, paymentMethodHint: "cod" }));
//         return;
//       }

//       toast.error(msg, { theme: "dark" });
//     }
//   };

//   // -- Order placed � show success screen -----------------------------------
//   if (placedOrder?.order) {
//     return (
//       <OrderSuccess
//         order={{ ...placedOrder.order, paymentMethod: placedOrder.paymentMethod }}
//         onViewOrders={() => {
//           dispatch(resetCheckout());
//           navigate("/account/orders");
//         }}
//       />
//     );
//   }

//   // -- Main render ----------------------------------------------------------
//   return (
//     <div className="min-h-screen bg-gray-50">
//       {/* Header */}
//       <header className="bg-white border-b border-gray-100 sticky top-0 z-40">
//         <div className="max-w-5xl mx-auto px-4 py-4 flex items-center justify-between">
//           <button
//             onClick={() => step === 1 ? navigate(-1) : setStep(1)}
//             className="flex items-center gap-2 text-gray-500 hover:text-black transition-colors cursor-pointer"
//           >
//             <ArrowLeft size={18} />
//             <span className="text-xs font-black uppercase tracking-widest">
//               {step === 1 ? "Back to Cart" : "Back"}
//             </span>
//           </button>

//           <h1 className="text-sm font-black uppercase tracking-widest text-gray-900">
//             Checkout
//           </h1>

//           {/* Step indicators */}
//           <div className="flex items-center gap-2">
//             {[
//               { n: 1, label: "Address" },
//               { n: 2, label: "Payment" },
//             ].map(({ n, label }) => (
//               <div key={n} className="flex items-center gap-1.5">
//                 <div
//                   className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-black transition-all ${
//                     step >= n ? "bg-black text-white" : "bg-gray-100 text-gray-400"
//                   }`}
//                 >
//                   {step > n ? "?" : n}
//                 </div>
//                 <span className={`text-[10px] font-bold uppercase tracking-wider hidden sm:block ${
//                   step >= n ? "text-gray-900" : "text-gray-400"
//                 }`}>
//                   {label}
//                 </span>
//                 {n < 2 && <ChevronRight size={12} className="text-gray-300" />}
//               </div>
//             ))}
//           </div>
//         </div>
//       </header>

//       {/* Body */}
//       <div className="max-w-5xl mx-auto px-4 py-8">
//         <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">

//           {/* -- Left Panel -- */}
//           <div className="space-y-6">

//             {/* Global error */}
//             {(error.quote || error.confirm || error.placeOrder) && (
//               <div className="flex items-start gap-3 bg-red-50 border border-red-100 rounded-2xl px-4 py-4">
//                 <AlertCircle size={16} className="text-red-500 flex-shrink-0 mt-0.5" />
//                 <div className="flex-1">
//                   <p className="text-xs font-bold text-red-700">
//                     {error.placeOrder?.message ||
//                       error.confirm?.message ||
//                       error.quote?.message}
//                   </p>
//                 </div>
//                 <button
//                   onClick={() => dispatch(clearCheckoutErrors())}
//                   className="text-red-400 hover:text-red-600 cursor-pointer"
//                 >
//                   <X size={14} />
//                 </button>
//               </div>
//             )}

//             {/* -- Step 1: Address -- */}
//             {step === 1 && (
//               <div className="bg-white rounded-[32px] p-6 sm:p-8 shadow-sm">
//                 <div className="flex items-center gap-3 mb-6">
//                   <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white text-xs font-black">1</div>
//                   <h2 className="text-lg font-black text-gray-900">Delivery Address</h2>
//                 </div>

//                 <AddressSelector
//                   onAddAddress={() => setShowAddressModal(true)}
//                 />

//                 <button
//                   onClick={handleStep1Next}
//                   disabled={!selectedAddressId}
//                   className="mt-6 w-full py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#F7A221] hover:text-black disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
//                 >
//                   Continue to Payment <ChevronRight size={16} />
//                 </button>
//               </div>
//             )}

//             {/* -- Step 2: Payment -- */}
//             {step === 2 && (
//               <div className="bg-white rounded-[32px] p-6 sm:p-8 shadow-sm">
//                 <div className="flex items-center gap-3 mb-6">
//                   <div className="w-8 h-8 bg-black rounded-full flex items-center justify-center text-white text-xs font-black">2</div>
//                   <h2 className="text-lg font-black text-gray-900">Payment Method</h2>
//                 </div>

//                 {/* Selected address summary */}
//                 {selectedAddress && (
//                   <div className="bg-gray-50 rounded-2xl p-4 mb-6 flex items-start gap-3">
//                     <MapPin size={14} className="text-[#F7A221] mt-0.5 flex-shrink-0" />
//                     <div className="flex-1 min-w-0">
//                       <p className="text-xs font-black text-gray-500 uppercase tracking-widest mb-1">
//                         Delivering to
//                       </p>
//                       <p className="text-sm font-black text-gray-900">{selectedAddress.fullName}</p>
//                       <p className="text-xs text-gray-500 font-medium mt-0.5 truncate">
//                         {[selectedAddress.houseNumber, selectedAddress.area, selectedAddress.city]
//                           .filter(Boolean)
//                           .join(", ")}{" "}
//                         � {selectedAddress.postalCode}
//                       </p>
//                     </div>
//                     <button
//                       onClick={() => { setStep(1); }}
//                       className="text-[10px] font-black uppercase tracking-widest text-[#F7A221] hover:text-black transition-colors cursor-pointer whitespace-nowrap"
//                     >
//                       Change
//                     </button>
//                   </div>
//                 )}

//                 {/* Payment options */}
//                 <div className="space-y-3">
//                   {/* COD */}
//                   <button
//                     type="button"
//                     onClick={() => handlePaymentMethodSelect("cod")}
//                     className={`w-full text-left p-4 rounded-[24px] border-2 transition-all cursor-pointer ${
//                       paymentMethod === "cod"
//                         ? "border-black bg-black/[0.02]"
//                         : "border-gray-100 hover:border-gray-300"
//                     }`}
//                   >
//                     <div className="flex items-center gap-3">
//                       <div className={`w-5 h-5 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
//                         paymentMethod === "cod" ? "border-black bg-black" : "border-gray-300"
//                       }`}>
//                         {paymentMethod === "cod" && <div className="w-2 h-2 bg-white rounded-full" />}
//                       </div>
//                       <div className="w-10 h-10 bg-green-50 rounded-xl flex items-center justify-center flex-shrink-0">
//                         <Banknote size={18} className="text-green-600" />
//                       </div>
//                       <div>
//                         <p className="font-black text-sm text-gray-900">Cash on Delivery</p>
//                         <p className="text-xs text-gray-400 font-medium mt-0.5">
//                           Pay when your order arrives
//                         </p>
//                       </div>
//                     </div>
//                   </button>

//                   {/* Online / Razorpay � coming soon */}
//                   <button
//                     type="button"
//                     onClick={() => handlePaymentMethodSelect("online")}
//                     className="w-full text-left p-4 rounded-[24px] border-2 border-gray-100 hover:border-gray-300 transition-all cursor-pointer opacity-60"
//                   >
//                     <div className="flex items-center gap-3">
//                       <div className="w-5 h-5 rounded-full border-2 border-gray-300 flex-shrink-0" />
//                       <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
//                         <CreditCard size={18} className="text-blue-500" />
//                       </div>
//                       <div className="flex-1">
//                         <div className="flex items-center gap-2">
//                           <p className="font-black text-sm text-gray-900">Pay Online</p>
//                           <span className="text-[8px] font-black uppercase tracking-widest bg-amber-100 text-amber-600 px-2 py-0.5 rounded-full">
//                             Coming Soon
//                           </span>
//                         </div>
//                         <p className="text-xs text-gray-400 font-medium mt-0.5">
//                           UPI, Cards, Net Banking via Razorpay
//                         </p>
//                       </div>
//                     </div>
//                   </button>
//                 </div>

//                 {/* Place order button */}
//                 <button
//                   onClick={handlePlaceOrder}
//                   disabled={
//                     !quote ||
//                     loading.quote ||
//                     loading.confirm ||
//                     loading.placeOrder ||
//                     paymentMethod !== "cod"
//                   }
//                   className="mt-6 w-full py-4 bg-black text-white rounded-2xl font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 hover:bg-[#F7A221] hover:text-black disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer"
//                 >
//                   {loading.confirm || loading.placeOrder ? (
//                     <><Loader2 size={16} className="animate-spin" /> Placing Order�</>
//                   ) : loading.quote ? (
//                     <><Loader2 size={16} className="animate-spin" /> Getting Quote�</>
//                   ) : (
//                     <>Place Order � {fmt(quote?.amountPayable)}</>
//                   )}
//                 </button>

//                 <p className="text-center text-[10px] text-gray-400 font-bold mt-3">
//                   By placing this order you agree to our Terms & Conditions
//                 </p>
//               </div>
//             )}
//           </div>

//           {/* -- Right Panel � Order Summary -- */}
//           <div className="space-y-4">
//             {/* Cart summary */}
//             <div className="bg-white rounded-[32px] p-6 shadow-sm">
//               <div className="flex items-center gap-2 mb-5">
//                 <ShoppingBag size={16} className="text-gray-400" />
//                 <h3 className="text-xs font-black uppercase tracking-widest text-gray-500">
//                   Order Summary
//                 </h3>
//                 <span className="ml-auto text-xs font-black text-gray-400">
//                   {cartCount} item{cartCount !== 1 ? "s" : ""}
//                 </span>
//               </div>

//               {/* Cart items preview */}
//               <div className="space-y-3 mb-5">
//                 {cartItems.slice(0, 3).map((item, i) => {
//                   const matchedVariant = item.product?.variants?.find(
//                     (v) => String(v._id) === String(item.variantId)
//                   ) ?? item.product?.variants?.[0];
//                   const image = matchedVariant?.images?.[0]?.url || null;
//                   const name = item.product?.title || item.product?.name || "Product";
//                   const price = item.price?.sale ?? item.price?.base;

//                   return (
//                     <div key={i} className="flex items-center gap-3">
//                       <div className="w-10 h-10 bg-gray-100 rounded-xl flex-shrink-0 overflow-hidden">
//                         {image ? (
//                           <img src={image} alt={name} className="w-full h-full object-cover" />
//                         ) : (
//                           <div className="w-full h-full flex items-center justify-center">
//                             <Package size={14} className="text-gray-300" />
//                           </div>
//                         )}
//                       </div>
//                       <div className="flex-1 min-w-0">
//                         <p className="text-xs font-bold text-gray-900 truncate">{name}</p>
//                         <p className="text-[11px] text-gray-400 font-medium">
//                           Qty: {item.quantity}
//                         </p>
//                       </div>
//                       <p className="text-xs font-black text-gray-900">
//                         {fmt(price * item.quantity)}
//                       </p>
//                     </div>
//                   );
//                 })}
//                 {cartItems.length > 3 && (
//                   <p className="text-[10px] text-gray-400 font-bold text-center">
//                     +{cartItems.length - 3} more item{cartItems.length - 3 > 1 ? "s" : ""}
//                   </p>
//                 )}
//               </div>

//               <div className="border-t border-gray-100 pt-4">
//                 {/* Quote loading */}
//                 {loading.quote && (
//                   <div className="flex items-center justify-center gap-2 py-4 text-gray-400">
//                     <Loader2 size={14} className="animate-spin" />
//                     <span className="text-xs font-bold">Calculating totals�</span>
//                   </div>
//                 )}

//                 {/* Quote error */}
//                 {error.quote && !loading.quote && (
//                   <div className="space-y-3">
//                     <p className="text-xs text-red-500 font-bold">{error.quote.message}</p>
//                     {selectedAddressId && (
//                       <button
//                         onClick={handleFetchQuote}
//                         className="w-full py-3 text-xs font-black uppercase tracking-widest text-[#F7A221] hover:text-black border border-[#F7A221] rounded-2xl transition-colors cursor-pointer"
//                       >
//                         Retry Quote
//                       </button>
//                     )}
//                   </div>
//                 )}

//                 {/* Price breakdown */}
//                 {quote && !loading.quote && (
//                   <PriceBreakdown
//                     quote={quote}
//                     itemCount={cartCount}
//                     paymentMethod={paymentMethod}
//                     compact
//                   />
//                 )}

//                 {/* No quote yet (step 1) */}
//                 {!quote && !loading.quote && !error.quote && step === 1 && (
//                   <div className="text-center py-2">
//                     <p className="text-xs text-gray-400 font-medium">
//                       Select an address to see delivery charges & final total
//                     </p>
//                   </div>
//                 )}
//               </div>
//             </div>

//             {/* Delivery info */}
//             {quote?.deliveryEstimate && (
//               <div className="bg-white rounded-[28px] p-5 shadow-sm flex items-center gap-3">
//                 <Truck size={18} className="text-[#F7A221] flex-shrink-0" />
//                 <div>
//                   <p className="text-xs font-black text-gray-900">Estimated Delivery</p>
//                   <p className="text-[11px] text-gray-500 font-medium mt-0.5">
//                     {quote.deliveryEstimate}
//                   </p>
//                 </div>
//               </div>
//             )}
//           </div>

//         </div>
//       </div>

//       {/* Address form modal */}
//       {showAddressModal && (
//         <AddressFormModal
//           initial={null}
//           onSubmit={async (formData) => {
//             // Parent handles add via existing UserAddress dispatch
//             // We just close the modal here � AddressSelector will re-fetch
//             setShowAddressModal(false);
//           }}
//           onClose={() => setShowAddressModal(false)}
//           isSaving={false}
//           error={null}
//         />
//       )}

//       {/* Coming soon modal for online payment */}
//       {showComingSoon && <ComingSoonModal onClose={() => setShowComingSoon(false)} />}
//     </div>
//   );
// };

// export default Checkout;
