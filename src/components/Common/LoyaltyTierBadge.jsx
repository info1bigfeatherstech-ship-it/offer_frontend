import React from 'react';
import { Award, Crown, Gem, Shield } from 'lucide-react';

const TIER_CONFIG = {
  bronze: {
    label: 'Bronze',
    Icon: Shield,
    pillBg: 'bg-gradient-to-br from-amber-600 to-amber-800',
    innerRing: 'ring-1 ring-amber-900/70',
    iconColor: 'text-white',
    chipClass: 'bg-amber-100 text-amber-900 border-amber-300',
  },
  silver: {
    label: 'Silver',
    Icon: Award,
    pillBg: 'bg-gradient-to-br from-slate-200 to-slate-400',
    innerRing: 'ring-1 ring-slate-500/80',
    iconColor: 'text-slate-900',
    chipClass: 'bg-slate-100 text-slate-800 border-slate-300',
  },
  gold: {
    label: 'Gold',
    Icon: Crown,
    pillBg: 'bg-gradient-to-br from-yellow-400 to-amber-600',
    innerRing: 'ring-1 ring-amber-700/80',
    iconColor: 'text-white',
    chipClass: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  platinum: {
    label: 'Platinum',
    Icon: Gem,
    pillBg: 'bg-gradient-to-br from-slate-800 to-slate-950',
    innerRing: 'ring-1 ring-slate-300',
    iconColor: 'text-slate-50',
    chipClass: 'bg-slate-900 text-slate-100 border-slate-700',
  },
};

/**
 * Resolve customer loyalty tier from user object or live badge API; defaults to null if no badge yet,
 * or falls back to "silver" when user has a tier string.
 */
export const resolveUserLoyaltyTier = (user, badge = null) => {
  const raw =
    badge?.slug ||
    badge?.name ||
    user?.currentBadge?.slug ||
    user?.currentBadge?.name ||
    user?.loyaltyTier ||
    user?.tier ||
    user?.membershipTier ||
    user?.badge ||
    'silver';
  const normalized = String(raw).trim().toLowerCase();
  return TIER_CONFIG[normalized] ? normalized : 'silver';
};

/**
 * Compact corner badge for the header profile icon (Option 1: cutout ring + progressive icon).
 */
export const ProfileTierCornerBadge = ({ user, badge = null, className = '' }) => {
  const tierKey = resolveUserLoyaltyTier(user, badge);
  const cfg = TIER_CONFIG[tierKey];
  const { Icon } = cfg;

  return (
    <span
      title={`${badge?.name || cfg.label} Member`}
      aria-label={`${badge?.name || cfg.label} Tier Member`}
      className={`inline-flex items-center justify-center w-[17px] h-[17px] rounded-full border-2 border-[#FFFBEB] shadow-sm ${cfg.pillBg} ${cfg.innerRing} ${className}`}
    >
      <Icon className={`w-2.5 h-2.5 ${cfg.iconColor}`} strokeWidth={2.4} />
    </span>
  );
};

/**
 * Inline tier pill for the account dropdown header.
 */
export const ProfileTierPill = ({ user, badge = null }) => {
  const tierKey = resolveUserLoyaltyTier(user, badge);
  const cfg = TIER_CONFIG[tierKey];
  const { Icon } = cfg;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${cfg.chipClass}`}
    >
      <Icon className="w-3 h-3" strokeWidth={2.3} />
      {badge?.name || cfg.label}
    </span>
  );
};
