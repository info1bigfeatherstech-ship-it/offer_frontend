const formatCurrency = (amount) => {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(amount);
};
/** Avoid `new Date(null)` → Jan 1 1970 (Unix epoch). */
function toValidDate(value) {
  if (value == null || value === "") return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  // Guard accidental epoch from null/0-ish inputs
  if (date.getTime() === 0) return null;
  return date;
}

const formatDate = (dateString) => {
  const date = toValidDate(dateString);
  if (!date) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    }).format(date);
  } catch {
    return "—";
  }
};
const formatDateTime = (dateString) => {
  const date = toValidDate(dateString);
  if (!date) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    }).format(date);
  } catch {
    return "—";
  }
};
const calculateMargin = (dropshipPrice, retailPrice) => {
  const profit = Math.max(0, retailPrice - dropshipPrice);
  const percentage = retailPrice > 0 ? Math.round(profit / retailPrice * 100) : 0;
  return { profit, percentage };
};
const calculateDeliveryDate = (estimatedDaysStr) => {
  const match = String(estimatedDaysStr || "").match(/\d+/);
  const daysToAdd = match ? Math.max(1, parseInt(match[0], 10)) : 3;
  const d = /* @__PURE__ */ new Date();
  d.setDate(d.getDate() + daysToAdd);
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short"
  }).format(d);
};
export {
  calculateDeliveryDate,
  calculateMargin,
  formatCurrency,
  formatDate,
  formatDateTime
};
