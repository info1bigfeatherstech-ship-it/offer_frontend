import { motion } from "framer-motion";
const Tabs = ({
  tabs,
  activeTab,
  onChange,
  variant = "pill"
}) => {
  if (variant === "pill") {
    return <div className="inline-flex items-center p-1.5 bg-slate-100 rounded-2xl border border-slate-200/60">
        {tabs.map((tab) => {
      const isActive = activeTab === tab.id;
      return <button
        key={tab.id}
        onClick={() => onChange(tab.id)}
        className={`relative px-4 py-2 text-sm font-medium rounded-xl transition-colors duration-200 flex items-center gap-2 z-10 ${isActive ? "text-brand-600 font-semibold" : "text-slate-600 hover:text-slate-900"}`}
      >
              {tab.icon && <span>{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.count !== void 0 && <span
        className={`text-xs px-2 py-0.5 rounded-full ${isActive ? "bg-brand-100 text-brand-700" : "bg-slate-200/70 text-slate-600"}`}
      >
                  {tab.count}
                </span>}
              {isActive && <motion.div
        layoutId="activeTabPill"
        className="absolute inset-0 bg-white rounded-xl shadow-soft -z-10 border border-slate-200/60"
        transition={{ type: "spring", stiffness: 450, damping: 35 }}
      />}
            </button>;
    })}
      </div>;
  }
  return <div className="flex items-center gap-4 border-b border-slate-200">
      {tabs.map((tab) => {
    const isActive = activeTab === tab.id;
    return <button
      key={tab.id}
      onClick={() => onChange(tab.id)}
      className={`relative pb-3 text-sm font-medium transition-colors flex items-center gap-2 ${isActive ? "text-brand-600 font-semibold" : "text-slate-500 hover:text-slate-800"}`}
    >
            {tab.icon && <span>{tab.icon}</span>}
            <span>{tab.label}</span>
            {tab.count !== void 0 && <span
      className={`text-xs px-2 py-0.5 rounded-full ${isActive ? "bg-brand-100 text-brand-700" : "bg-slate-100 text-slate-500"}`}
    >
                {tab.count}
              </span>}
            {isActive && <motion.div
      layoutId="activeTabUnderline"
      className="absolute bottom-0 left-0 right-0 h-0.5 bg-brand-600 rounded-full"
      transition={{ type: "spring", stiffness: 500, damping: 35 }}
    />}
          </button>;
  })}
    </div>;
};
export {
  Tabs
};
