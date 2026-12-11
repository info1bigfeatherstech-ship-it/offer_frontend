import React from "react";
import {
  Clock,
  CheckCircle2,
  Truck,
  PackageCheck,
  XCircle,
  AlertTriangle,
  Ban
} from "lucide-react";
const STATUS_CONFIGS = {
  pending: {
    label: "Pending Approval",
    bg: "bg-amber-50",
    text: "text-amber-700",
    border: "border-amber-200/80",
    dot: "bg-amber-500 animate-pulse",
    icon: Clock
  },
  approved: {
    label: "Approved",
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    border: "border-emerald-200/80",
    dot: "bg-emerald-500",
    icon: CheckCircle2
  },
  shipped: {
    label: "Shipped",
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200/80",
    dot: "bg-blue-500",
    icon: Truck
  },
  delivered: {
    label: "Delivered",
    bg: "bg-teal-50",
    text: "text-teal-700",
    border: "border-teal-200/80",
    dot: "bg-teal-500",
    icon: PackageCheck
  },
  cancelled: {
    label: "Cancelled",
    bg: "bg-slate-100",
    text: "text-slate-700",
    border: "border-slate-300/80",
    dot: "bg-slate-500",
    icon: Ban
  },
  rejected: {
    label: "Rejected",
    bg: "bg-rose-50",
    text: "text-rose-700",
    border: "border-rose-200/80",
    dot: "bg-rose-500",
    icon: XCircle
  }
};
const StatusBadge = React.memo(({ status, size = "md" }) => {
  const config = STATUS_CONFIGS[status] || STATUS_CONFIGS.pending;
  const IconComponent = config.icon;
  const iconClass = size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5";
  return <span
    className={`inline-flex items-center gap-1.5 font-medium rounded-full border transition-colors ${size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-xs"} ${config.bg} ${config.text} ${config.border}`}
  >
      <span className={`w-1.5 h-1.5 rounded-full ${config.dot}`} />
      <IconComponent className={iconClass} />
      <span>{config.label}</span>
    </span>;
});
const StockBadge = React.memo(({ status, count }) => {
  switch (status) {
    case "in_stock":
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full bg-emerald-50/95 text-emerald-700 border border-emerald-200/80 shadow-xs backdrop-blur-md">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
          <span>In Stock {count !== void 0 && `(${count})`}</span>
        </span>;
    case "low_stock":
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full bg-amber-50/95 text-amber-700 border border-amber-200/80 shadow-xs backdrop-blur-md">
          <AlertTriangle className="w-3 h-3 text-amber-600 shrink-0" />
          <span>Low Stock {count !== void 0 && `(${count})`}</span>
        </span>;
    case "out_of_stock":
      return <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-full bg-rose-50/95 text-rose-700 border border-rose-200/80 shadow-xs backdrop-blur-md">
          <XCircle className="w-3 h-3 text-rose-500 shrink-0" />
          <span>Out of Stock</span>
        </span>;
  }
});
export {
  StatusBadge,
  StockBadge
};
