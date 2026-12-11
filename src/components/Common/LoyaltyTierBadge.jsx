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
  /** Real API badge whose slug/name is not bronze/silver/gold/platinum */
  member: {
    label: 'Member',
    Icon: Award,
    pillBg: 'bg-gradient-to-br from-orange-400 to-amber-600',
    innerRing: 'ring-1 ring-amber-700/70',
    iconColor: 'text-white',
    chipClass: 'bg-orange-50 text-orange-900 border-orange-200',
  },
};

const hasBadgePayload = (badge) =>
  Boolean(
    badge &&
      (badge._id ||
        badge.id ||
        (typeof badge.slug === 'string' && badge.slug.trim()) ||
        (typeof badge.name === 'string' && badge.name.trim()))
  );

const normalizeTierKey = (raw) => {
  if (raw == null) return '';
  return String(raw).trim().toLowerCase();
};

/**
 * Resolve loyalty tier key for styling.
 * Returns null when the user has no real badge — never invents "silver".
 *
 * @param {object|null|undefined} user
 * @param {object|null|undefined} badge — live `/loyalty-badges/me` currentBadge (prefer this)
 * @returns {string|null} tier config key or null
 */
export const resolveUserLoyaltyTier = (user, badge = null) => {
  // Prefer live badge API. Explicit null/empty → not a member (do not fall back to fake silver).
  if (badge !== undefined) {
    if (!hasBadgePayload(badge)) return null;

    const fromBadge = normalizeTierKey(badge.slug || badge.name);
    if (TIER_CONFIG[fromBadge] && fromBadge !== 'member') return fromBadge;
    // Unknown but real badge name (e.g. "Elite") — style as member, label from badge.name
    return 'member';
  }

  // badge omitted: best-effort from user object only when a real currentBadge exists
  const fromUser = hasBadgePayload(user?.currentBadge)
    ? normalizeTierKey(user.currentBadge.slug || user.currentBadge.name)
    : normalizeTierKey(
        user?.loyaltyTier || user?.tier || user?.membershipTier || user?.badge || ''
      );

  if (!fromUser) return null;
  if (TIER_CONFIG[fromUser] && fromUser !== 'member') return fromUser;
  // Stale string fields without a badge payload — do not invent a tier
  if (!hasBadgePayload(user?.currentBadge)) return null;
  return 'member';
};

/**
 * Compact corner badge for the header profile icon.
 * Renders nothing when user has no earned badge.
 */
export const ProfileTierCornerBadge = ({ user, badge = null, className = '' }) => {
  const tierKey = resolveUserLoyaltyTier(user, badge);
  if (!tierKey) return null;

  const cfg = TIER_CONFIG[tierKey] || TIER_CONFIG.member;
  const { Icon } = cfg;
  const label = badge?.name || cfg.label;

  return (
    <span
      title={`${label} Member`}
      aria-label={`${label} Tier Member`}
      className={`inline-flex items-center justify-center w-[17px] h-[17px] rounded-full border-2 border-[#FFFBEB] shadow-sm ${cfg.pillBg} ${cfg.innerRing} ${className}`}
    >
      <Icon className={`w-2.5 h-2.5 ${cfg.iconColor}`} strokeWidth={2.4} />
    </span>
  );
};

/**
 * Inline tier pill for the account dropdown header.
 * Renders nothing when user has no earned badge.
 */
export const ProfileTierPill = ({ user, badge = null }) => {
  const tierKey = resolveUserLoyaltyTier(user, badge);
  if (!tierKey) return null;

  const cfg = TIER_CONFIG[tierKey] || TIER_CONFIG.member;
  const { Icon } = cfg;
  const label = badge?.name || cfg.label;

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${cfg.chipClass}`}
    >
      <Icon className="w-3 h-3" strokeWidth={2.3} />
      {label}
    </span>
  );
};
