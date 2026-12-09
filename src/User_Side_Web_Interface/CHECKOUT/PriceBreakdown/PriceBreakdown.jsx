import React, { useMemo } from "react";
import { Tag, Truck, Receipt, ShieldCheck, Clock } from "lucide-react";
import { computeCheckoutPsychologyPricing } from "../../../utils/checkoutPriceDisplay";
import { formatInr as fmt } from "../../../utils/formatInr";

/**
 * PriceBreakdown
 *
 * Pure presentational — receives quote data and renders breakdown.
 * No Redux, no API calls.
 *
 * Props:
 *   quote           — quote object from checkoutSlice (fetchCheckoutQuote result)
 *   itemCount       — number of items in cart
 *   cartItems       — optional; when set, shows SubTotal + base→sale discount + coupon (same logic as order summary)
 *   paymentMethod   — "cod" | "online"
 *   paymentPlan     — "full" | "advance"
 *   advancePercent  — optional; server policy % (1–100) for partial pay-now display
 *   compact         — smaller version for sidebar/summary
 */
const PriceBreakdown = ({
  quote,
  itemCount,
  cartItems = null,
  paymentMethod = "cod",
  paymentPlan = "full",
  advancePercent: advancePercentProp,
  compact = false,
}) => {
  if (!quote) return null;

  const psych = useMemo(
    () =>
      Array.isArray(cartItems) && cartItems.length > 0
        ? computeCheckoutPsychologyPricing(cartItems, quote)
        : null,
    [cartItems, quote]
  );

  const {
    itemsSubtotal,
    promotionDiscount,
    loyaltyPointsRedeemed = 0,
    loyaltyPointsDiscount: legacyLoyaltyDiscount = 0,
    loyaltyDiscount: quoteLoyaltyDiscount,
    creditPointsRedeemed = 0,
    creditDiscount: quoteCreditDiscount = 0,
    appliedReferralCode,
    referralApplied,
    badgeOfferApplied,
    deliveryCharges,
    taxes,
    amountPayable,
    couponApplied,
    deliveryEstimate,
    codAvailable,
  } = quote;

  const loyaltyPointsDiscount = Number(quoteLoyaltyDiscount ?? legacyLoyaltyDiscount ?? 0);
<<<<<<< HEAD
  const referralLabel =
    typeof referralApplied === "object" && referralApplied !== null
      ? referralApplied.code
      : referralApplied;
  const activePromoLabel = couponApplied || referralLabel || appliedReferralCode;
=======
  const activePromoLabel = couponApplied || referralApplied || appliedReferralCode;
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
  const badgeDiscountInr = Number(badgeOfferApplied?.discountInr ?? 0);
  const badgeBonusPts = Number(badgeOfferApplied?.bonusPoints ?? 0);

  const advancePercent =
    advancePercentProp != null && Number.isFinite(Number(advancePercentProp))
      ? Math.min(100, Math.max(1, Number(advancePercentProp)))
      : 25;
  const advanceAmount = Math.round((amountPayable * advancePercent) / 100);
  const balanceAmount = amountPayable - advanceAmount;

  const hideShipping = quote?.deliveryMode === "same_day";
  const shippingRow = hideShipping
    ? []
    : [
        {
          label: psych ? "Shipping" : "Delivery Charges",
          value:
            deliveryCharges === 0 ? (
              <span className="text-green-600 font-black">FREE</span>
            ) : (
              fmt(deliveryCharges)
            ),
          icon: <Truck size={12} className="text-gray-400" />,
          green: deliveryCharges === 0,
        },
      ];

  const rows = psych
    ? [
        { label: "SubTotal", value: fmt(psych.mrpTotal), icon: null, green: false },
        ...(psych.catalogDiscount > 0
          ? [
              {
                label: "Discount",
                value: <span className="text-green-600">− {fmt(psych.catalogDiscount)}</span>,
                icon: null,
                green: true,
              },
            ]
          : []),
        ...(promotionDiscount > 0
          ? [
              {
                label: `Additional discount${activePromoLabel ? ` (${activePromoLabel})` : ""}`,
                value: <span className="text-green-600">− {fmt(promotionDiscount)}</span>,
                icon: <Tag size={12} className="text-green-500" />,
                green: true,
              },
            ]
          : []),
        ...(loyaltyPointsDiscount > 0
          ? [
              {
                label: `Loyalty Points${loyaltyPointsRedeemed ? ` (${loyaltyPointsRedeemed} pts)` : ""}`,
                value: <span className="text-green-600">− {fmt(loyaltyPointsDiscount)}</span>,
                icon: <Tag size={12} className="text-green-500" />,
                green: true,
              },
            ]
          : []),
        ...(Number(quoteCreditDiscount) > 0
          ? [
              {
                label: `Credit Points${creditPointsRedeemed ? ` (${creditPointsRedeemed} pts)` : ""}`,
                value: <span className="text-green-600">− {fmt(quoteCreditDiscount)}</span>,
                icon: <Tag size={12} className="text-emerald-600" />,
                green: true,
              },
            ]
          : []),
        ...(badgeOfferApplied
          ? [
              {
                label: `${badgeOfferApplied.badgeName || "Member"} Offer (${badgeOfferApplied.title})`,
                value:
                  badgeDiscountInr > 0 ? (
                    <span className="text-green-600">− {fmt(badgeDiscountInr)}</span>
                  ) : badgeOfferApplied.giftSnapshot ? (
<<<<<<< HEAD
                    <span className="text-green-600">
                      {badgeOfferApplied.giftSnapshot.giftTitle
                        ? `Free Gift: ${badgeOfferApplied.giftSnapshot.giftTitle} (₹0)`
                        : "Free Gift (₹0)"}
                    </span>
=======
                    <span className="text-green-600">Free Gift (₹0)</span>
>>>>>>> 6681d3041eabd2562b6559ba596ed3400b489c5d
                  ) : badgeOfferApplied.freeShippingInr > 0 ? (
                    <span className="text-green-600">Free Shipping</span>
                  ) : badgeBonusPts > 0 ? (
                    <span className="text-amber-700">+{badgeBonusPts} Bonus Pts</span>
                  ) : (
                    <span className="text-green-600">Applied</span>
                  ),
                icon: <Tag size={12} className="text-amber-500" />,
                green: true,
              },
            ]
          : []),
        ...shippingRow,
        {
          label: "Other taxes",
          value: fmt(taxes),
          icon: <Receipt size={12} className="text-gray-400" />,
          green: false,
        },
      ]
    : [
    {
      label: `Item Total${itemCount ? ` (${itemCount} item${itemCount > 1 ? "s" : ""})` : ""}`,
      value: fmt(itemsSubtotal),
      icon: null,
    },
    ...shippingRow,
    ...(promotionDiscount > 0
      ? [{
          label: `Discount${activePromoLabel ? ` (${activePromoLabel})` : ""}`,
          value: <span className="text-green-600">- {fmt(promotionDiscount)}</span>,
          icon: <Tag size={12} className="text-green-500" />,
        }]
      : []),
    ...(loyaltyPointsDiscount > 0
      ? [{
          label: `Loyalty Points${loyaltyPointsRedeemed ? ` (${loyaltyPointsRedeemed} pts)` : ""}`,
          value: <span className="text-green-600">- {fmt(loyaltyPointsDiscount)}</span>,
          icon: <Tag size={12} className="text-green-500" />,
        }]
      : []),
    {
      label: "Other taxes",
      value: fmt(taxes),
      icon: <Receipt size={12} className="text-gray-400" />,
    },
  ];

  return (
    <div className={compact ? "space-y-2" : "space-y-3"}>
      {/* Line items */}
      {rows.map((row, i) => (
        <div key={i} className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {row.icon}
            <span className={`text-gray-500 font-medium ${compact ? "text-xs" : "text-sm"}`}>
              {row.label}
            </span>
          </div>
          <span
            className={`font-bold text-gray-800 ${compact ? "text-xs" : "text-sm"}`}
            style={row.green ? { color: "#15803d" } : undefined}
          >
            {row.value}
          </span>
        </div>
      ))}

      {/* Divider */}
      <div className="border-t border-gray-200 pt-3">
        <div className="flex items-center justify-between">
          <span className={`font-black text-gray-900 ${compact ? "text-sm" : "text-base"}`}>
            Total Payable
          </span>
          <span className={`font-black text-gray-900 ${compact ? "text-sm" : "text-xl"}`}>
            {fmt(amountPayable)}
          </span>
        </div>

        {paymentMethod === "cod" && (
          <p className="text-[10px] font-bold text-gray-400 mt-1 text-right uppercase tracking-widest">
            Cash on Delivery
          </p>
        )}
        {paymentMethod === "online" && paymentPlan === "full" && (
          <p className="text-[10px] font-bold text-gray-400 mt-1 text-right uppercase tracking-widest">
            Pay full amount online
          </p>
        )}
        {paymentMethod === "online" && paymentPlan === "advance" && (
          <p className="text-[10px] font-bold text-blue-500 mt-1 text-right uppercase tracking-widest">
            Pay {fmt(advanceAmount)} now · Balance {fmt(balanceAmount)} later
          </p>
        )}
      </div>

      {/* Advance payment breakdown */}
      {paymentMethod === "online" && paymentPlan === "advance" && !compact && (
        <div className="bg-blue-50 border border-blue-100 rounded-2xl px-3 py-2.5 mt-2">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[11px] font-black text-blue-700">
              Advance Payment ({advancePercent}%)
            </span>
            <span className="text-[11px] font-black text-blue-700">{fmt(advanceAmount)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-blue-600 font-medium">Balance to pay at delivery</span>
            <span className="text-[10px] text-blue-600 font-bold">{fmt(balanceAmount)}</span>
          </div>
          <p className="text-[9px] text-blue-500 mt-1.5">
            <Clock size={9} className="inline mr-1" />
            Balance can be paid via COD or online link sent to your email
          </p>
        </div>
      )}

      {/* Delivery estimate */}
      {deliveryEstimate && !hideShipping && (
        <div className="bg-green-50 border border-green-100 rounded-2xl px-3 py-2.5 flex items-center gap-2">
          <Truck size={13} className="text-green-500 flex-shrink-0" />
          <p className="text-[11px] text-green-700 font-bold">{deliveryEstimate}</p>
        </div>
      )}

      {/* COD warning */}
      {paymentMethod === "cod" && codAvailable === false && (
        <div className="bg-red-50 border border-red-100 rounded-2xl px-3 py-2.5">
          <p className="text-[11px] text-red-600 font-bold">
            COD not available for this pincode. Please choose online payment.
          </p>
        </div>
      )}

      {/* Online payment info */}
      {paymentMethod === "online" && !compact && (
        <div className="flex items-center justify-center gap-1.5 pt-1">
          <ShieldCheck size={12} className="text-gray-400" />
          <span className="text-[10px] text-gray-400 font-bold">Secured by Razorpay</span>
        </div>
      )}

      {/* Trust badge for COD */}
      {paymentMethod === "cod" && !compact && (
        <div className="flex items-center justify-center gap-1.5 pt-1">
          <ShieldCheck size={12} className="text-gray-400" />
          <span className="text-[10px] text-gray-400 font-bold">100% Secure Checkout</span>
        </div>
      )}
    </div>
  );
};

export default PriceBreakdown;
