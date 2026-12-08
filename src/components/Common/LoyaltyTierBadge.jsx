import React, { useState } from 'react';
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

const parseHexRgb = (hex) => {
  if (typeof hex !== 'string') return null;
  const clean = hex.trim().replace(/^#/, '');
  if (!/^[0-9a-fA-F]{3}$|^[0-9a-fA-F]{6}$/.test(clean)) return null;
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
};

const isLightColor = (hex) => {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  const luminance = (0.299 * rgb.r + 0.587 * rgb.g + 0.114 * rgb.b) / 255;
  return luminance > 0.68;
};

const pickIconForBadge = (rawSlugOrName) => {
  const s = String(rawSlugOrName || '').toLowerCase();
  if (s.includes('platinum') || s.includes('diamond')) return Gem;
  if (s.includes('gold') || s.includes('premium') || s.includes('vip') || s.includes('elite')) return Crown;
  if (s.includes('bronze')) return Shield;
  return Award;
};

/**
 * Resolve customer loyalty badge metadata from live badge API or user object.
 * Returns null if the user has no badge unlocked.
 */
export const resolveUserBadgeMeta = (user, badge = null) => {
  const activeBadge = badge || user?.currentBadge || null;
  const rawName =
    activeBadge?.name ||
    activeBadge?.slug ||
    user?.loyaltyTier ||
    user?.tier ||
    user?.membershipTier ||
    user?.badge ||
    '';

  const trimmed = String(rawName).trim();
  if (!trimmed) return null;

  const normalized = trimmed.toLowerCase();
  const preset = TIER_CONFIG[normalized] || null;
  const customColor =
    activeBadge?.badgeColor && parseHexRgb(activeBadge.badgeColor)
      ? activeBadge.badgeColor.trim()
      : null;

  return {
    label: activeBadge?.name || preset?.label || trimmed,
    Icon: preset?.Icon || pickIconForBadge(activeBadge?.slug || trimmed),
    iconUrl: activeBadge?.iconUrl ? String(activeBadge.iconUrl).trim() : '',
    badgeColor: customColor,
    preset,
  };
};

export const resolveUserLoyaltyTier = (user, badge = null) => {
  const meta = resolveUserBadgeMeta(user, badge);
  if (!meta) return null;
  const normalized = String(meta.label).trim().toLowerCase();
  return TIER_CONFIG[normalized] ? normalized : 'silver';
};

const DynamicBadgeIcon = ({ meta, imgClassName, iconClassName, strokeWidth = 2.4 }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const { Icon, iconUrl, label } = meta;

  if (iconUrl && !imgFailed) {
    return (
      <img
        src={iconUrl}
        alt={label}
        onError={() => setImgFailed(true)}
        className={imgClassName}
      />
    );
  }
  return <Icon className={iconClassName} strokeWidth={strokeWidth} />;
};

/**
 * Compact corner badge for the header profile icon — dynamically styled from Admin badgeColor, iconUrl & name.
 */
export const ProfileTierCornerBadge = ({ user, badge = null, className = '' }) => {
  const meta = resolveUserBadgeMeta(user, badge);
  if (!meta) return null;

  const { label, badgeColor, preset } = meta;

  if (badgeColor) {
    const light = isLightColor(badgeColor);
    const rgb = parseHexRgb(badgeColor);
    const darker = rgb
      ? `rgb(${Math.max(0, rgb.r - 36)}, ${Math.max(0, rgb.g - 36)}, ${Math.max(0, rgb.b - 36)})`
      : badgeColor;

    return (
      <span
        title={`${label} Member`}
        aria-label={`${label} Tier Member`}
        style={{
          background: `linear-gradient(135deg, ${badgeColor}, ${darker})`,
          boxShadow: `0 1px 4px rgba(${rgb?.r ?? 0}, ${rgb?.g ?? 0}, ${rgb?.b ?? 0}, 0.45)`,
          color: light ? '#0f172a' : '#ffffff',
        }}
        className={`inline-flex items-center justify-center w-[18px] h-[18px] rounded-full border-2 border-[#FFFBEB] ${className}`}
      >
        <DynamicBadgeIcon
          meta={meta}
          imgClassName="w-2.5 h-2.5 object-contain rounded-full"
          iconClassName="w-2.5 h-2.5"
          strokeWidth={2.4}
        />
      </span>
    );
  }

  const cfg = preset || TIER_CONFIG.silver;
  return (
    <span
      title={`${label} Member`}
      aria-label={`${label} Tier Member`}
      className={`inline-flex items-center justify-center w-[18px] h-[18px] rounded-full border-2 border-[#FFFBEB] shadow-sm ${cfg.pillBg} ${cfg.innerRing} ${className}`}
    >
      <DynamicBadgeIcon
        meta={meta}
        imgClassName="w-2.5 h-2.5 object-contain rounded-full"
        iconClassName={`w-2.5 h-2.5 ${cfg.iconColor}`}
        strokeWidth={2.4}
      />
    </span>
  );
};

/**
 * Inline tier pill for the account dropdown header — dynamically styled from Admin badgeColor, iconUrl & name.
 */
export const ProfileTierPill = ({ user, badge = null }) => {
  const meta = resolveUserBadgeMeta(user, badge);
  if (!meta) return null;

  const { label, badgeColor, preset } = meta;

  if (badgeColor) {
    const rgb = parseHexRgb(badgeColor);
    const light = isLightColor(badgeColor);
    return (
      <span
        style={{
          backgroundColor: rgb ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.14)` : badgeColor,
          borderColor: rgb ? `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, 0.45)` : badgeColor,
          color: light ? '#1e293b' : badgeColor,
        }}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border"
      >
        <DynamicBadgeIcon
          meta={meta}
          imgClassName="w-3 h-3 object-contain rounded-full"
          iconClassName="w-3 h-3"
          strokeWidth={2.3}
        />
        {label}
      </span>
    );
  }

  const cfg = preset || TIER_CONFIG.silver;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider border ${cfg.chipClass}`}
    >
      <DynamicBadgeIcon
        meta={meta}
        imgClassName="w-3 h-3 object-contain rounded-full"
        iconClassName="w-3 h-3"
        strokeWidth={2.3}
      />
      {label}
    </span>
  );
};
