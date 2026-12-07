import { lazy } from "react";

const MarketingTab = lazy(() => import("./MarketingTab"));
const LoyaltyDashboard = lazy(() => import("./LoyaltyDashboard/LoyaltyDashboard"));
const ReferralDashboard = lazy(() => import("./ReferralDashboard/ReferralDashboard"));
const LoyaltyBadgesDashboard = lazy(() => import("./LoyaltyBadgesDashboard/LoyaltyBadgesDashboard"));

export const MARKETING_TAB_REGISTRY = [
  {
    id: "overview",
    label: "Overview",
    icon: "M11 5L6 9H2v6h4l5 4V5zm8 4a5 5 0 010 6m-3-3a2 2 0 010 2",
    component: MarketingTab,
  },
  {
    id: "loyalty",
    label: "Loyalty Points",
    icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z",
    component: LoyaltyDashboard,
  },
  {
    id: "referral",
    label: "Referral Engine",
    icon: "M20 12v10H4V12M2 7h20v5H2zM12 22V7M12 7H7.5a2.5 2.5 0 010-5C11 2 12 7 12 7zm0 0h4.5a2.5 2.5 0 000-5C13 2 12 7 12 7z",
    component: ReferralDashboard,
  },
  {
    id: "loyalty-badges",
    label: "Loyalty Badges",
    icon: "M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138 3.42 3.42 0 00-.806-1.946 3.42 3.42 0 010-4.438 3.42 3.42 0 00.806-1.946 3.42 3.42 0 013.138-3.138z",
    component: LoyaltyBadgesDashboard,
  },
];
