import React, { Suspense } from "react";
import { useSearchParams } from "react-router-dom";
import { MARKETING_TAB_REGISTRY } from "./marketingTabRegistry";

const MarketingDashboard = () => {
  const [searchParams] = useSearchParams();
  const activeCtab = searchParams.get("ctab") || MARKETING_TAB_REGISTRY[0]?.id;
  const activeTabConfig =
    MARKETING_TAB_REGISTRY.find((t) => t.id === activeCtab) ||
    MARKETING_TAB_REGISTRY[0];
  const SubTabComponent = activeTabConfig?.component ?? null;

  return (
    <div className="w-full font-sans">
      <Suspense
        fallback={
          <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        }
      >
        {SubTabComponent ? (
          <SubTabComponent />
        ) : (
          <div className="flex items-center justify-center h-64 text-gray-400 text-sm font-medium">
            Sub-tab not found
          </div>
        )}
      </Suspense>
    </div>
  );
};

export default MarketingDashboard;
