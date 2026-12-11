import React from "react";
import { motion } from "framer-motion";

const StatCard = React.memo(
  ({
    label,
    mobileLabel,
    value,
    subtext,
    mobileSubtext,
    icon,
    accent = "indigo",
    isActive = false,
    onClick
  }) => {
    const accentClasses = {
      indigo: {
        iconBg: "bg-brand-50 text-brand-600",
        // border-2 stays inside the box (ring paints outside and gets clipped on mobile overflow-x)
        activeBorder: "border-brand-600",
        activeBg: "bg-brand-50/40"
      },
      amber: {
        iconBg: "bg-amber-50 text-amber-600",
        activeBorder: "border-amber-500",
        activeBg: "bg-amber-50/50"
      },
      emerald: {
        iconBg: "bg-emerald-50 text-emerald-600",
        activeBorder: "border-emerald-500",
        activeBg: "bg-emerald-50/40"
      },
      blue: {
        iconBg: "bg-blue-50 text-blue-600",
        activeBorder: "border-blue-500",
        activeBg: "bg-blue-50/40"
      },
      rose: {
        iconBg: "bg-rose-50 text-rose-600",
        activeBorder: "border-rose-500",
        activeBg: "bg-rose-50/40"
      }
    };
    const currentAccent = accentClasses[accent] || accentClasses.indigo;

    return (
      <motion.button
        type="button"
        whileHover={onClick ? { y: -2 } : undefined}
        transition={{ duration: 0.15 }}
        onClick={onClick}
        disabled={!onClick}
        className={`relative w-full text-left bg-white rounded-2xl p-3.5 sm:p-5 shadow-soft transition-all min-w-0 box-border border-2 ${
          onClick ? "cursor-pointer hover:shadow-soft-lg" : "cursor-default"
        } ${
          isActive
            ? `${currentAccent.activeBorder} ${currentAccent.activeBg}`
            : "border-slate-200/80"
        }`}
      >
        <div className="flex items-start justify-between gap-2 sm:gap-3 min-w-0">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] sm:text-xs font-semibold text-slate-500 uppercase tracking-wide leading-tight">
              <span className="sm:hidden">{mobileLabel || label}</span>
              <span className="hidden sm:inline">{label}</span>
            </p>
            <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-0.5 sm:mt-1 tabular-nums">
              {value}
            </h3>
            {subtext || mobileSubtext ? (
              <p className="text-[10px] sm:text-xs text-slate-500 mt-0.5 sm:mt-1 leading-snug line-clamp-1 sm:line-clamp-2">
                <span className="sm:hidden">{mobileSubtext || subtext}</span>
                <span className="hidden sm:inline">{subtext}</span>
              </p>
            ) : null}
          </div>
          <div
            className={`p-2 sm:p-3 rounded-xl shrink-0 ${currentAccent.iconBg}`}
          >
            {icon}
          </div>
        </div>
      </motion.button>
    );
  }
);

export { StatCard };
