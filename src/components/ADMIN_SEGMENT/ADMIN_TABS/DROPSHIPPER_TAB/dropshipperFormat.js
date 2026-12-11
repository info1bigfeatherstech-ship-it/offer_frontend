export function apiErrorMessage(err, fallback = "Something went wrong") {
  return err?.response?.data?.message || err?.message || fallback;
}

export function formatInr(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatDateTime(value) {
  if (value == null || value === "") return "—";
  const date = new Date(value);
  // null → Date(0) = Jan 1 1970; treat as empty for display
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function formatDate(value) {
  if (value == null || value === "") return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function labelize(value) {
  const raw = String(value || "").trim();
  if (!raw) return "—";
  return raw.replace(/_/g, " ");
}

/** Admin label for a dropship partner — person name first, business secondary. */
export function partnerDisplayName(partner, fallback = "Partner") {
  if (!partner || typeof partner !== "object") return fallback;
  return (
    String(partner.fullName || "").trim() ||
    String(partner.displayName || "").trim() ||
    String(partner.businessName || "").trim() ||
    String(partner.email || "").trim() ||
    fallback
  );
}

/** Compact admin chip label for subscription / min-order warnings. */
export function warningChipLabel(warning) {
  if (!warning || typeof warning !== "object") return null;
  if (warning.type === "subscription_expiring") {
    const days = Number(warning.daysLeft);
    if (Number.isFinite(days) && days === 0) return "Expires today";
    if (Number.isFinite(days) && days > 0) {
      return `Expires in ${days} day${days === 1 ? "" : "s"}`;
    }
    return "Expiring soon";
  }
  if (warning.type === "min_orders_short") {
    const placed = Number(warning.ordersThisMonth);
    const min = Number(warning.minOrdersPerMonth);
    if (Number.isFinite(placed) && Number.isFinite(min)) {
      return `Min orders ${placed}/${min}`;
    }
    return "Below min orders";
  }
  return null;
}

/** Short reason for WhatsApp warn CTA (expiry / min orders / both). */
export function whatsappWarnReason(warnings) {
  const list = Array.isArray(warnings) ? warnings : [];
  const expiry = list.some((w) => w?.type === "subscription_expiring");
  const minOrders = list.some((w) => w?.type === "min_orders_short");
  if (expiry && minOrders) return "Warn: expiry + min orders";
  if (expiry) return "Warn: expiry";
  if (minOrders) return "Warn: min orders";
  return "Warn on WhatsApp";
}

export function statusPillClass(status) {
  const key = String(status || "").toLowerCase();
  if (["approved", "active", "paid"].includes(key)) {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }
  if (["rejected", "failed", "suspended"].includes(key)) {
    return "bg-rose-50 text-rose-800 border-rose-200";
  }
  if (key === "expired") return "bg-slate-100 text-slate-700 border-slate-200";
  if (key === "pending" || key.startsWith("pending") || key === "draft") {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  return "bg-gray-50 text-gray-700 border-gray-200";
}
