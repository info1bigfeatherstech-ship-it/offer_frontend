import React, { useCallback, memo, useState, useRef, useEffect, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { forceLogout } from '../REDUX_FEATURES/REDUX_SLICES/authSlice';
import {
  selectWishlistCount,
  selectWishlistGuestItems,
} from '../REDUX_FEATURES/REDUX_SLICES/userWishlistSlice';
import { fetchAllCategories, selectHierarchicalCategories } from "../REDUX_FEATURES/REDUX_SLICES/userCategoriesSlice";
import { selectDisplayCartCount } from '../REDUX_FEATURES/REDUX_SLICES/userCartSlice';
import CartSidebar from './CartSidebar';
import {
  Search, User, Heart, ShoppingCart, Menu, X, Mail, Clock, Bell,
  ChevronRight, ChevronDown, LayoutGrid, Home, Flame, Tag, Ticket, HeadphonesIcon,
  Smartphone, ChefHat, Shirt, Dumbbell, Plane, Book, Baby, Car, Box, Gift,
  MapPin, LogOut, UserCircle, Settings, Sparkles, Gem, TrendingUp, Star, Zap, Award
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { scrollWindowToTop } from '../../utils/scrollWindowToTop';
import homeIcon from "../../assets/home (2).png";
import audio from "../../assets/headphone.png";
import navLogo from "../../assets/owb logo video new final.mp4";
import arrivals from "../../assets/nav-arrived.svg";
import SaleIcon from "../../assets/nav-sale.svg";
import deal from "../../assets/nav-deal.svg";
import bulkIcon from "../../assets/nav-bulk.svg";
import giftIcon from "../../assets/nav-gift.svg";
import WishlistSidebar from './WishlistSidebar';
import { selectDefaultAddress, fetchAddresses } from '../REDUX_FEATURES/REDUX_SLICES/Useraddressslice';
import { USER_ACCESS_TOKEN_KEY } from '../../SERVICES/axiosInstance';
import { isCustomerTokenCompatible } from '../../SERVICES/authPortalSession';
import SearchModal from './Search_Modal/SearchModal';
import MobileBottomNav from './Mobilebottomnav';
import NotificationBellIcon from './NotificationBellIcon';
import NotificationsModal from './NotificationsModal';
import { useGetUnreadNotificationCountQuery } from '../REDUX_FEATURES/REDUX_SLICES/notificationsApi';
import ShinyText from '../ui/ShinyText';
import Marquee from '../ui/Marquee';
import useTypewriterPlaceholder from '../../hooks/useTypewriterPlaceholder';
import {
  TodaysDealIcon,
  JustArrivedIcon,
  FestivalSaleIcon,
  BulkIcon,
  CustomizeGiftIcon,
} from './NavAnimatedIcons';
import { ProfileTierCornerBadge, ProfileTierPill } from './LoyaltyTierBadge';
import { getMyLoyaltyBadge } from '../../SERVICES/loyaltyReferralApi';

// ─────────────────────────────────────────────────────────────────────────────
// Sub-Components
// ─────────────────────────────────────────────────────────────────────────────

const FABUNIQO_PROMO_URL = 'https://fabuniqo.com';
const FABUNIQO_COUPON_CODE = 'BABA10';
/** Min gap between loyalty-badge refetches on tab visibility (ms). */
const BADGE_REFETCH_TTL_MS = 3 * 60 * 1000;

/**
 * Fabuniqo jewellery promo — pill + clickable coupon popover.
 * Hover/focus keeps the panel open (with a short leave delay) so users can
 * move onto it and click through to fabuniqo.com.
 */
const FabuniqoJewelleryPromo = memo(function FabuniqoJewelleryPromo({ compact = false }) {
  const [open, setOpen] = useState(false);
  const closeTimerRef = useRef(null);

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const showPanel = useCallback(() => {
    clearCloseTimer();
    setOpen(true);
  }, [clearCloseTimer]);

  const hidePanelSoon = useCallback(() => {
    clearCloseTimer();
    closeTimerRef.current = setTimeout(() => setOpen(false), 180);
  }, [clearCloseTimer]);

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer]);

  useEffect(() => {
    if (!open || compact) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, compact]);

  const pillClass = `inline-flex items-center shrink-0 cursor-pointer rounded-full border border-[#C9A84C]/55 bg-gradient-to-r from-[#FBF6E8] via-white to-[#FDF0F5] text-slate-900 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C9A84C] hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D68] gap-1 px-1.5 py-0.5 xl:gap-1.5 xl:px-2 xl:py-1 2xl:px-2.5`;

  const pillInner = (
    <>
      <span className="inline-flex items-center justify-center rounded-full bg-gradient-to-br from-[#C9A84C] to-[#E11D68] text-white shrink-0 h-3.5 w-3.5 xl:h-4 xl:w-4 2xl:h-5 2xl:w-5">
        <Gem size={10} aria-hidden strokeWidth={2.25} />
      </span>
      <span className="font-extrabold uppercase tracking-tight leading-[1.1] text-slate-900 text-[8px] xl:text-[9px] 2xl:text-[10px]">
        <span className="block 2xl:inline">Artificial</span>
        <span className="block 2xl:inline 2xl:ml-0.5">Jewellery</span>
      </span>
    </>
  );

  /* Mobile-only: compact pill — fits after Menu without clipping */
  if (compact) {
    return (
      <a
        href={FABUNIQO_PROMO_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Artificial Jewellery — get 10% extra discount with coupon ${FABUNIQO_COUPON_CODE}`}
        className="group relative inline-flex shrink-0 items-center gap-0.5 rounded-xl border border-[#C9A84C] bg-gradient-to-br from-[#FFF8E7] via-white to-[#FCE7F0] px-1.5 py-1 shadow-[0_1px_6px_rgba(201,168,76,0.28)] transition-transform duration-150 active:scale-[0.96] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D68]"
      >
        <span className="relative inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#C9A84C] via-[#E11D68] to-[#C9A84C] text-white shadow-sm ring-1 ring-white">
          <Gem className="relative h-2 w-2" aria-hidden strokeWidth={2.5} />
        </span>
        <span className="relative flex flex-col items-start justify-center leading-none">
          <span className="font-bold uppercase tracking-tight text-[6px] text-slate-900">
            Artificial
          </span>
          <span className="mt-px font-bold uppercase tracking-tight text-[6px] text-[#E11D68]">
            Jewellery
          </span>
        </span>
      </a>
    );
  }

  return (
    <div
      className="relative inline-flex shrink-0"
      onMouseEnter={showPanel}
      onMouseLeave={hidePanelSoon}
    >
      <a
        href={FABUNIQO_PROMO_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Artificial Jewellery — open Fabuniqo (coupon ${FABUNIQO_COUPON_CODE})`}
        onFocus={showPanel}
        className={pillClass}
      >
        {pillInner}
      </a>

      {/* Invisible bridge so cursor can travel from pill → panel without closing */}
      <div
        className={`absolute right-0 top-full z-[69] h-3 w-full min-w-[17rem] ${open ? 'block' : 'hidden'}`}
        aria-hidden
      />

      <a
        href={FABUNIQO_PROMO_URL}
        target="_blank"
        rel="noopener noreferrer"
        role="dialog"
        aria-label={`Open Fabuniqo — use coupon ${FABUNIQO_COUPON_CODE}`}
        onMouseEnter={showPanel}
        onMouseLeave={hidePanelSoon}
        className={`absolute right-0 top-full z-[70] mt-2 w-[17rem] cursor-pointer rounded-2xl border border-[#C9A84C]/35 bg-white p-3.5 text-left shadow-2xl transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#E11D68] ${
          open
            ? 'visible opacity-100 translate-y-0 pointer-events-auto'
            : 'invisible opacity-0 translate-y-1 pointer-events-none'
        }`}
      >
        <span className="absolute -top-1.5 right-10 h-3 w-3 rotate-45 border-l border-t border-[#C9A84C]/35 bg-white" aria-hidden />
        <span className="block text-[10px] font-bold uppercase tracking-widest text-[#C9A84C] mb-1">
          Fabuniqo partner
        </span>
        <span className="block text-[13px] font-semibold text-slate-800 leading-snug">
          Get 10% extra discount with coupon
        </span>
        <span className="mt-2.5 flex items-center justify-center rounded-xl border border-[#C9A84C]/40 bg-[#FBF6E8] px-3 py-2">
          <span className="font-black text-lg tracking-[0.18em] text-slate-900">{FABUNIQO_COUPON_CODE}</span>
        </span>
        <span className="mt-2 block text-[11px] font-semibold text-[#E11D68]">
          Click to visit fabuniqo.com →
        </span>
      </a>
    </div>
  );
});

/** Contact us — sits right after Search in the main header row */
const HeaderContactLink = memo(function HeaderContactLink() {
  return (
    <Link
      to="/contact"
      className="group relative flex items-center gap-1.5 xl:gap-2 shrink-0 px-2 xl:px-3 py-2 rounded-2xl transition-all duration-200 hover:bg-amber-500/10 whitespace-nowrap"
    >
      <div className="flex-shrink-0 w-8 h-8 xl:w-9 xl:h-9 flex items-center justify-center rounded-xl group-hover:scale-105 transition-all duration-200">
        <img src={audio} alt="Contact" className="w-5 h-5 xl:w-7 xl:h-7 object-contain" />
      </div>
      <span className="hidden xl:inline font-semibold text-zinc-900 group-hover:text-[#F7A221] text-xs xl:text-sm tracking-wide transition-colors">
        Contact us
      </span>
      <svg
        className="hidden xl:block w-3 h-3 text-zinc-500 group-hover:translate-x-0.5 transition-transform shrink-0"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
        strokeWidth={2.5}
        aria-hidden
      >
        <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
      </svg>
    </Link>
  );
});

const ActionIcon = memo(({ item, onClick, isLoggedIn }) => (
  <div
    onClick={onClick}
    className="flex flex-col items-center cursor-pointer relative group text-black hover:text-[#F7A221] transition-colors min-w-[40px] xl:min-w-[50px]"
  >
    <div className="p-1 lg:p-1.5 xl:p-2 rounded-xl group-hover:bg-gray-50 group-hover:scale-110 transition-all duration-300 relative">
      {item.icon}
      {item.cornerBadge}
    </div>
    {item.count !== undefined && (
      <span className={`absolute top-0 right-0 lg:right-1 xl:top-1 xl:right-2 ${item.badge} text-white text-[9px] w-4 h-4 rounded-full flex items-center justify-center border-2 border-white font-bold shadow-sm group-hover:animate-bounce`}>
        {item.count}
      </span>
    )}
    <span className="text-[9px] lg:text-[10px] mt-0.5 font-bold uppercase tracking-tighter whitespace-nowrap">
      {item.label}
    </span>
  </div>
));

// ── User Account Dropdown ─────────────────────────────────────────────────────
const UserAccountDropdown = ({ user, badge = null, onLogout, onClose, dropdownRef, onOpenNotifications, unreadCount = 0 }) => {
  const navigate = useNavigate();

  const menuItems = [
    { icon: <UserCircle size={16} />, label: 'My Profile', path: '/account/userprofile' },
    { icon: <Heart size={16} />, label: 'My Wishlist', path: '/account/userwishlist' },
    { icon: <ShoppingCart size={16} />, label: 'My Orders', path: '/account/userorders' },
    // { icon: <Award size={16} />, label: 'Loyalty Badges', path: '/account/badges' },
    {
      icon: <Bell size={16} />,
      label: unreadCount > 0 ? `Notifications (${unreadCount > 9 ? '9+' : unreadCount})` : 'Notifications',
      action: 'notifications'
    },
    // Hidden until dropshipper public flow is fully tested
    // { icon: <Package size={16} />, label: 'Become a Dropshipper', path: '/become-dropshipper' },
  ];

  return (
    <div
      ref={dropdownRef}
      className="absolute top-full right-0 mt-2 w-64 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-[500] animate-slideDown"
    >
      <div className="bg-gradient-to-r from-[#F7A221]/10 to-transparent p-4 border-b">
        <div className="flex items-center justify-between gap-2 mb-1">
          <p className="text-xs text-gray-500">Welcome back,</p>
          <ProfileTierPill user={user} badge={badge} />
        </div>
        <p className="font-black text-black text-lg truncate">{user?.name || user?.email}</p>
        <p className="text-xs text-gray-500 mt-1 truncate">{user?.email}</p>
      </div>
      <div className="py-2">
        {menuItems.map((item, index) => (
          <button
            key={index}
            onClick={() => {
              if (item.action === 'notifications') {
                onOpenNotifications?.();
                onClose();
              } else {
                navigate(item.path);
                onClose();
              }
            }}
            className="w-full px-4 py-3 flex items-center gap-3 hover:bg-orange-50 transition-colors text-left group"
          >
            <span className="text-gray-500 group-hover:text-[#F7A221] transition-colors">{item.icon}</span>
            <span className="text-sm font-bold text-gray-700 group-hover:text-black">{item.label}</span>
          </button>
        ))}
      </div>
      <div className="border-t p-2">
        <button
          onClick={() => { onLogout(); onClose(); }}
          className="w-full px-4 py-3 flex items-center gap-3 hover:bg-red-50 transition-colors rounded-xl text-left group"
        >
          <LogOut size={16} className="text-red-500 group-hover:scale-110 transition-transform" />
          <span className="text-sm font-bold text-red-600">Logout</span>
        </button>
      </div>
    </div>
  );
};

// ── Guest Account Dropdown (not logged in) ────────────────────────────────────
const GuestAccountDropdown = ({ onLogin, onClose, dropdownRef }) => {
  return (
    <div
      ref={dropdownRef}
      className="absolute top-full right-0 mt-2 w-60 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden z-[500] animate-slideDown"
    >
      <div className="bg-gradient-to-r from-[#F7A221]/10 to-transparent px-4 py-3 border-b border-gray-100">
        <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">Welcome</p>
        <p className="text-sm font-black text-gray-900">Choose how to continue</p>
      </div>
      <div className="p-2 space-y-1">
        <button
          type="button"
          onClick={() => {
            onClose();
            onLogin?.();
          }}
          className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-orange-50 rounded-xl transition-colors text-left group"
        >
          <span className="text-gray-600 group-hover:text-[#F7A221] transition-colors">
            <UserCircle size={18} />
          </span>
          <div>
            <p className="text-sm font-bold text-gray-800 group-hover:text-black">Login</p>
            <p className="text-[11px] text-gray-500">Customer account sign in</p>
          </div>
        </button>

        {/* Hidden until dropshipper public flow is fully tested
        <button
          type="button"
          onClick={() => {
            onClose();
            navigate('/become-dropshipper');
          }}
          className="w-full px-3.5 py-2.5 flex items-center gap-3 hover:bg-orange-50 rounded-xl transition-colors text-left group"
        >
          <span className="text-gray-600 group-hover:text-[#F7A221] transition-colors">
            <Package size={18} />
          </span>
          <div>
            <p className="text-sm font-bold text-gray-800 group-hover:text-black">Become a Dropshipper</p>
            <p className="text-[11px] text-gray-500">Apply &amp; sell with us</p>
          </div>
        </button>
        */}
      </div>
    </div>
  );
};

// ── Location Display ──────────────────────────────────────────────────────────
const LocationDisplay = ({ isLoggedIn, onOpenAuth, userAddress }) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  let navigate = useNavigate();

  let handleAddress = () => {
    if (isLoggedIn) { navigate('/account/useraddress'); }
    else { onOpenAuth(); }
  };

  const getDisplayAddress = () => {
    if (isLoggedIn && userAddress) {
      const parts = [];
      if (userAddress.city) parts.push(userAddress.city);
      if (userAddress.postalCode) parts.push(userAddress.postalCode);
      if (parts.length > 0) return parts.join(', ');
      if (userAddress.addressLine1) return userAddress.addressLine1.substring(0, 20);
      return "Select Address";
    }
    return isLoggedIn ? "SELECT ADDRESS" : "ADDRESS";
  };
  let address = getDisplayAddress();

  const destinations = [
    address === !"ADDRESS" ? getDisplayAddress() : address,
    "HOME",
    "OFFICE",
  ];

  useEffect(() => {
    const interval = setInterval(() => {
      setIsAnimating(true);
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % destinations.length);
        setIsAnimating(false);
      }, 300);
    }, 2000);
    return () => clearInterval(interval);
  }, [isLoggedIn, userAddress]);

  return (
    <div className="hidden xl:flex items-center gap-3 cursor-pointer hover:bg-amber-500/10 px-3 py-2 rounded-xl transition-all group">
      <MapPin size={20} className="text-red-500 animate-bounce" />
      <div onClick={handleAddress} className="flex flex-col w-44 overflow-hidden">
        <span className="text-[10px] text-gray-500 font-semibold uppercase leading-none">Deliver to</span>
        <div className="flex items-center mt-1">
          {!isLoggedIn && (
            <span className="text-sm font-medium text-gray-700 mr-1 whitespace-nowrap">Your</span>
          )}
          <div className="relative h-[20px] overflow-hidden flex-1">
            <span
              className="absolute left-0 w-full text-sm font-semibold text-gray-900 leading-[20px] transition-transform duration-500 ease-in-out"
              style={{
                top: 0,
                transform: isAnimating && !isLoggedIn || isAnimating && (isLoggedIn && address === "SELECT ADDRESS") ? "translateY(-100%)" : "translateY(0)",
              }}
            >
              {isLoggedIn && !(isLoggedIn && address === "SELECT ADDRESS") ? address : destinations[currentIndex]}
            </span>
            <span
              className="absolute left-0 w-full text-sm font-semibold text-gray-900 leading-[20px] transition-transform duration-500 ease-in-out"
              style={{
                top: "100%",
                transform: isAnimating && !isLoggedIn ? "translateY(-100%)" : "translateY(0)",
                transitionDelay: isAnimating && !isLoggedIn ? "0.25s" : "0s",
              }}
            >
              {isLoggedIn ? address : destinations[(currentIndex + 1) % destinations.length]}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Category Pill Chips — used inside MegaDropdown ────────────────────────────
const CategoryPills = ({ topCategories, bottomCategories }) => {
  const allCategories = [...topCategories, ...bottomCategories];

  return (
    <div className="max-w-7xl mx-auto px-6 py-6">
      <div className="flex items-center mb-4">
        <p className="text-xs font-bold uppercase tracking-widest text-gray-400">
          Shop by Category
        </p>
        <div className="h-px flex-1 ml-4 bg-gray-200" />
      </div>
      <div className="flex flex-wrap gap-2">
        {allCategories.map((cat, i) => (
          <Link
            key={i}
            to={cat.path}
            className="category-pill inline-flex items-center px-8 py-5 rounded-full border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-[#F7A221] hover:text-white hover:border-[#F7A221] transition-all duration-200 active:scale-[.96] whitespace-nowrap"
          >
            {cat.label}
          </Link>
        ))}
      </div>
    </div>
  );
};

// ── Mega Dropdown — pill chip layout ─────────────────────────────────────────
const MegaDropdown = ({ isOpen, topCategories, bottomCategories }) => {
  if (!isOpen) return null;

  return (
    <div className="absolute top-full left-0 w-full bg-white border-t border-gray-200 shadow-2xl z-50 hidden lg:block animate-slideDown">
      <CategoryPills topCategories={topCategories} bottomCategories={bottomCategories} />
    </div>
  );
};

// ── All Categories nav item ────────────────────────────────────────────────────
const NavItemWithDropdown = ({ link, topCategories, bottomCategories }) => {
  const [isOpen, setIsOpen] = useState(false);
  const timeoutRef = useRef(null);

  const handleMouseEnter = () => {
    clearTimeout(timeoutRef.current);
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    timeoutRef.current = setTimeout(() => setIsOpen(false), 150);
  };

  return (
    <div
      className="static"
      onClick={() => setIsOpen(!isOpen)}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div
        className={`
          all-cat-btn flex items-center gap-0.5 xl:gap-1.5 2xl:gap-2 cursor-pointer
          px-1.5 xl:px-2.5 2xl:px-4 py-1.5 xl:py-2 rounded-lg xl:rounded-xl
          font-bold text-[9px] xl:text-[11px] 2xl:text-xs uppercase tracking-wide
          transition-all duration-200
          ${isOpen
            ? 'bg-[#F7A221]/35 text-black'
            : 'bg-[#F7A221]/25 text-black hover:bg-[#F7A221]/40 hover:text-black'
          }
        `}
      >
        <span className="leading-tight text-center xl:whitespace-nowrap">
          <span className="xl:hidden">All<br />Categories</span>
          <span className="hidden xl:inline">{link.label}</span>
        </span>
        <ChevronRight
          size={14}
          className={`transition-transform duration-300 flex-shrink-0 hidden xl:block ${isOpen ? 'rotate-90' : ''}`}
        />
      </div>

      <div onMouseEnter={handleMouseEnter} onMouseLeave={handleMouseLeave}>
        <MegaDropdown
          isOpen={isOpen}
          topCategories={topCategories}
          bottomCategories={bottomCategories}
        />
      </div>
    </div>
  );
};

// ── Image icon helper ─────────────────────────────────────────────────────────
const ImageIcon = ({ src, alt, className = "w-10 h-10", animation = "animate-bounce-soft" }) => (
  <img
    src={src}
    alt={alt}
    className={`object-contain ${animation} ${className}`}
    style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.1))' }}
  />
);

const NavLogo = ({ className }) => {
  const videoRef = useRef(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = true;
    el.defaultMuted = true;
    if (el.paused) {
      el.play().catch(() => {});
    }
  }, []);

  return (
    <video
      ref={videoRef}
      src={navLogo}
      autoPlay
      loop
      muted
      playsInline
      preload="auto"
      onCanPlay={(e) => {
        const el = e.currentTarget;
        el.muted = true;
        if (el.paused) {
          el.play().catch(() => {});
        }
      }}
      aria-label="Offer Wale Baba"
      className={`mix-blend-multiply contrast-[1.18] [transform:translateZ(0)] ${className}`}
    />
  );
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Navbar
// ─────────────────────────────────────────────────────────────────────────────
const Navbar = ({ searchQuery, setSearchQuery, isMenuOpen, setIsMenuOpen, isLoggedIn, user, onOpenAuth }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [isAccountDropdownOpen, setIsAccountDropdownOpen] = useState(false);
  const [isMobileCategoriesOpen, setIsMobileCategoriesOpen] = useState(false);
  const accountTriggerMobileRef = useRef(null);
  const accountTriggerDesktopRef = useRef(null);
  const accountDropdownMobileRef = useRef(null);
  const accountDropdownDesktopRef = useRef(null);
  const wishlistCount = useSelector(selectWishlistCount);
  const guestItems = useSelector(selectWishlistGuestItems);
  const cartCount = useSelector(selectDisplayCartCount);
  const userAddress = useSelector(selectDefaultAddress);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isWishCartOpen, setIsWishCartOpen] = useState(false);
  const displayCount = isLoggedIn ? wishlistCount : guestItems.length;
  const [isSearchModalOpen, setIsSearchModalOpen] = useState(false);
  const [showSearchTooltip, setShowSearchTooltip] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const { data: unreadCount = 0 } = useGetUnreadNotificationCountQuery(undefined, {
    skip: !isLoggedIn,
    refetchOnMountOrArgChange: true,
    refetchOnFocus: false,
    refetchOnReconnect: false
  });

  const openNotifications = useCallback(() => setNotificationsOpen(true), []);
  const closeNotifications = useCallback(() => setNotificationsOpen(false), []);
  const hasUnreadNotifications = isLoggedIn && unreadCount > 0;

  useEffect(() => {
    if (!isLoggedIn) setNotificationsOpen(false);
  }, [isLoggedIn]);

  // ── Dynamic categories from Redux ──────────────────────────────────────────
  const allCategories = useSelector(selectHierarchicalCategories);

  useEffect(() => {
    if (allCategories.length === 0) {
      dispatch(fetchAllCategories());
    }
  }, [dispatch, allCategories.length]);

  const [currentBadge, setCurrentBadge] = useState(null);

  const currentUserId = user?._id || user?.id || null;

  // Throttle loyalty-badge refetch on tab focus so visibility churn cannot
  // burn account/write rate-limit budgets during normal browsing.
  useEffect(() => {
    if (!isLoggedIn) {
      setCurrentBadge(null);
      return undefined;
    }
    let cancelled = false;
    let lastFetchedAt = 0;
    let inFlight = false;
    setCurrentBadge(null);

    const loadBadge = ({ force = false } = {}) => {
      if (cancelled || inFlight) return;
      const now = Date.now();
      if (!force && lastFetchedAt > 0 && now - lastFetchedAt < BADGE_REFETCH_TTL_MS) {
        return;
      }
      inFlight = true;
      getMyLoyaltyBadge()
        .then((res) => {
          if (cancelled) return;
          lastFetchedAt = Date.now();
          if (res?.settings?.enabled === false) {
            setCurrentBadge(null);
            return;
          }
          setCurrentBadge(res?.currentBadge || null);
        })
        .catch(() => {
          if (!cancelled) setCurrentBadge(null);
        })
        .finally(() => {
          inFlight = false;
        });
    };

    loadBadge({ force: true });

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        loadBadge({ force: false });
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isLoggedIn, currentUserId]);

  const activeCategories = allCategories.filter(cat => cat.status === 'active');
  const half = Math.ceil(activeCategories.length / 2);

  const topCategories = activeCategories.slice(0, half).map(cat => ({
    label: cat.name,
    path: `/category/${cat.slug || cat.name.toLowerCase().replace(/\s+/g, '-')}`
  }));
  const bottomCategories = activeCategories.slice(half).map(cat => ({
    label: cat.name,
    path: `/category/${cat.slug || cat.name.toLowerCase().replace(/\s+/g, '-')}`
  }));
  const mobileCategories = activeCategories.map(cat => ({
    label: cat.name,
    path: `/category/${cat.slug || cat.name.toLowerCase().replace(/\s+/g, '-')}`
  }));

  // Typewriter placeholder cycling through categories (starts with Home & Kitchen, Baby items, etc.)
  const categoryNamesForSearch = useMemo(() => {
    const defaultPriority = [
      'Home & Kitchen',
      'Baby Items & Toys',
      'Electronics & Gadgets',
      'Jewellery & Accessories',
      'Home Decor',
      'Kitchen & Dining',
      'Travel & Outdoor',
      'Sports & Fitness',
      'Stationery & Office',
      'Gifts & Lifestyle',
    ];
    if (!activeCategories || activeCategories.length === 0) return defaultPriority;
    const names = activeCategories.map((c) => c.name).filter(Boolean);
    const kitchenHome = [];
    const babyToys = [];
    const others = [];
    names.forEach((name) => {
      const lower = name.toLowerCase();
      if (lower.includes('kitchen') || lower.includes('home')) {
        kitchenHome.push(name);
      } else if (lower.includes('baby') || lower.includes('toy')) {
        babyToys.push(name);
      } else {
        others.push(name);
      }
    });
    const combined = [...kitchenHome, ...babyToys, ...others];
    return combined.length > 0 ? combined : defaultPriority;
  }, [activeCategories]);

  const searchPlaceholder = useTypewriterPlaceholder(categoryNamesForSearch);

  // Fetch user address when logged in with a valid ecomm customer session
  useEffect(() => {
    try {
      if (!isLoggedIn) return;
      const token = localStorage.getItem(USER_ACCESS_TOKEN_KEY);
      if (!isCustomerTokenCompatible(token, "ecomm")) return;
      dispatch(fetchAddresses());
    } catch {
      /* never block navbar */
    }
  }, [dispatch, isLoggedIn]);

  // Show tooltip on first visit
  useEffect(() => {
    const hasSeenSearchTooltip = localStorage.getItem('hasSeenSearchTooltip');
    if (!hasSeenSearchTooltip) {
      setShowSearchTooltip(true);
      const timer = setTimeout(() => {
        setShowSearchTooltip(false);
        localStorage.setItem('hasSeenSearchTooltip', 'true');
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, []);

  useEffect(() => {
    if (!isAccountDropdownOpen) return;

    const handleClickOutside = (event) => {
      const target = event.target;
      const inTrigger =
        accountTriggerMobileRef.current?.contains(target) ||
        accountTriggerDesktopRef.current?.contains(target);
      const inDropdown =
        accountDropdownMobileRef.current?.contains(target) ||
        accountDropdownDesktopRef.current?.contains(target);
      if (!inTrigger && !inDropdown) {
        setIsAccountDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isAccountDropdownOpen]);

  const handleSearchFocus = useCallback(() => setIsSearchModalOpen(true), []);

  const handleLogout = async () => {
    await dispatch(forceLogout());
    setIsAccountDropdownOpen(false);
  };

  /** When already on `/`, React Router won't remount — still force top. */
  const handleHomeClick = useCallback(() => {
    if (location.pathname === "/" && !location.hash) {
      scrollWindowToTop();
    }
  }, [location.pathname, location.hash]);

  const handleAccountClick = () => {
    setIsAccountDropdownOpen((prev) => !prev);
  };

  const handleWishlist = () => {
    if (isLoggedIn) navigate('/account/userwishlist');
    else setIsWishCartOpen(true);
  };

  const actionIcons = [
    {
      icon: <User size={20} />,
      cornerBadge: isLoggedIn ? (
        <ProfileTierCornerBadge user={user} badge={currentBadge} className="absolute -top-0.5 -right-0.5" />
      ) : null,
      label: isLoggedIn ? (user?.name?.split(' ')[0]?.slice(0, 6) || "Hi") : "Login",
      onClick: handleAccountClick,
    },
    { icon: <Heart size={20} />,       label: "Wishlist", count: displayCount, badge: "bg-red-600", onClick: handleWishlist },
    { icon: <ShoppingCart size={20} />, label: "Cart",    count: cartCount,    badge: "bg-black",   onClick: () => setIsCartOpen(true) },
  ];

  // ── Bottom nav links (used in desktop nav + mobile sidebar) ────────────────
  const bottomNavLinks = [
    {
      label: "Today's Deal",
      path: "/today-arrival#tagProducts-top",
      icon: <TodaysDealIcon className="w-6 h-6 xl:w-8 xl:h-8 2xl:w-9 2xl:h-9" />,
    },
    {
      label: "Just Arrived",
      path: "/#best-sellers",
      icon: <JustArrivedIcon className="w-6 h-6 xl:w-8 xl:h-8 2xl:w-9 2xl:h-9" />,
    },
    {
      label: "Sale is Live",
      shortLabel: "Sale is Live",
      path: "/on-sale#tagProducts-top",
      icon: <FestivalSaleIcon className="w-6 h-6 xl:w-8 xl:h-8 2xl:w-9 2xl:h-9" />,
    },
    {
      label: "Bulk",
      path: "/bulk",
      icon: <BulkIcon className="w-6 h-6 xl:w-8 xl:h-8 2xl:w-9 2xl:h-9" />,
    },
    {
      label: "Customize Gift",
      path: "/customize-gift",
      icon: <CustomizeGiftIcon className="w-6 h-6 xl:w-8 xl:h-8 2xl:w-9 2xl:h-9" />,
    },
  ];

  return (
    <>
      {/* ── Top Info Bar (tablet + desktop) ─────────────────────────────────── */}
      <div className="bg-black text-white py-2 lg:py-2.5 px-4 hidden md:block border-b border-white/10 overflow-hidden">
        <div className="container mx-auto flex items-center justify-between text-[10px] lg:text-[11px] font-bold uppercase tracking-wider gap-4">
          <div className="flex items-center gap-4 shrink-0 z-10">
            <a
              href="mailto:support.offerwalebaba@gmail.com"
              className="flex items-center gap-2 hover:text-[#F7A221] cursor-pointer transition-colors group"
            >
              <Mail size={12} className="text-[#F7A221] group-hover:scale-110" /> support.offerwalebaba@gmail.com
            </a>
          </div>

          {/* Marquee ticker going right to left */}
          <div className="flex-1 overflow-hidden min-w-0 px-4 select-text">
            <Marquee
              speed={22}
              pauseOnHover={true}
              gap="gap-6"
              items={[
                <span className="flex items-center gap-1.5 text-white whitespace-nowrap select-text cursor-text">
                  <span>Refer & Earn –</span>
                  <span className="text-yellow-300 font-extrabold">Get Exciting Discounts</span>
                </span>,
                <span className="flex items-center gap-1.5 text-white whitespace-nowrap select-text cursor-text">
                  <span>Earn Loyalty Points &</span>
                  <span className="text-yellow-300 font-extrabold">Redeem Them for Discounts</span>
                </span>,
                <span className="flex items-center gap-1.5 text-white whitespace-nowrap select-text cursor-text">
                  <span>Shop More,</span>
                  <span className="text-yellow-300 font-extrabold">Enjoy Exclusive Travel Benefits</span>
                </span>,
              ]}
            />
          </div>

          <div className="flex items-center gap-2 shrink-0 z-10 text-white/80">
            <Clock size={12} className="text-[#F7A221] animate-pulse" />
            <span className="hidden xl:inline">24/7 Support</span>
          </div>
        </div>
      </div>

      {/* ── Sticky Header ───────────────────────────────────────────────────── */}
      <header data-owb-site-nav="true" className="bg-[#FFFBEB] sticky top-0 z-50 shadow-lg overflow-x-clip relative">
        <div className="container mx-auto px-3 sm:px-4">

          {/* ══ MOBILE LAYOUT (lg:hidden) ════════════════════════════════════ */}
          <div className="lg:hidden">
            <div className="relative flex min-w-0 flex-nowrap items-center gap-1 py-0.5 sm:gap-2 sm:py-1 md:py-1.5 border-b border-gray-100">

              {/* Logo */}
              <Link
                to="/"
                aria-label="Offer Wale Baba home"
                onClick={handleHomeClick}
                className="inline-flex h-[6.5rem] w-[6.5rem] sm:h-[7.25rem] sm:w-[7.25rem] md:h-[8rem] md:w-[8rem] -my-2 shrink-0 items-center justify-center self-center"
              >
                <NavLogo className="block h-full w-full object-contain object-center pointer-events-none" />
              </Link>

              {/* Search — phones: centered between logo and right actions */}
              <div className="md:hidden relative flex flex-1 flex-col items-center justify-center min-w-0">
                {showSearchTooltip && (
                  <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full bg-black/80 text-white text-[9px] font-bold px-2.5 py-1 rounded-full whitespace-nowrap z-20 backdrop-blur-sm pointer-events-none">
                    🔍 Tap to search
                    <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-2 h-2 bg-black/80 rotate-45" />
                  </div>
                )}
                <button
                  onClick={handleSearchFocus}
                  type="button"
                  className="flex flex-col items-center justify-center cursor-pointer group active:scale-95 transition-transform duration-200 bg-transparent border-0 p-0"
                >
                  <div className="p-1 rounded-xl group-hover:bg-gray-50 group-hover:scale-110 transition-all duration-300">
                    <Search size={20} className="w-5 h-5 sm:w-[22px] sm:h-[22px] text-gray-700 group-hover:text-[#F7A221] transition-colors" strokeWidth={2} />
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-bold mt-0.5 uppercase tracking-tighter text-gray-600 group-hover:text-[#F7A221] transition-colors leading-none">
                    Search
                  </span>
                </button>
              </div>

              {/* Inline search bar — tablet only (md → lg) */}
              <div className="hidden md:flex flex-1 items-center relative max-w-md mx-2">
                <input
                  type="text"
                  placeholder={searchPlaceholder}
                  onClick={handleSearchFocus}
                  readOnly
                  className="w-full py-2.5 pl-10 pr-[5.5rem] rounded-xl text-black focus:outline-none bg-transparent border border-black/15 focus:border-[#F7A221] transition-all font-bold text-xs cursor-pointer truncate placeholder:text-gray-500 placeholder:font-semibold"
                />
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={18} />
                <button
                  type="button"
                  onClick={handleSearchFocus}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 bg-black text-white py-1.5 px-3 rounded-lg hover:bg-[#F7A221] transition-all shadow-md font-bold text-[10px] uppercase tracking-wider"
                >
                  Search
                </button>
              </div>

              {/* Right actions — Login / Cart / Menu + jewellery (phones) */}
              <div className="flex items-center gap-2.5 sm:gap-3.5 md:gap-5 relative z-[500] shrink-0">
                {/* User */}
                <div ref={accountTriggerMobileRef} onClick={handleAccountClick} className="relative flex flex-col items-center cursor-pointer group">
                  <div className="p-1 md:p-1.5 rounded-xl group-hover:bg-gray-50 group-hover:scale-110 transition-all duration-300">
                    <User size={20} className="w-5 h-5 sm:w-[22px] sm:h-[22px] md:w-6 md:h-6 text-gray-700 group-hover:text-[#F7A221] transition-colors" />
                  </div>
                  <span className="text-[9px] sm:text-[10px] md:text-[11px] font-bold mt-0.5 uppercase tracking-tighter text-gray-600 group-hover:text-[#F7A221]">
                    {isLoggedIn ? (user?.name?.split(' ')[0]?.slice(0, 6) || "Hi") : "Login"}
                  </span>
                  {isLoggedIn && (
                    <ProfileTierCornerBadge user={user} badge={currentBadge} className="absolute -top-1 -right-1" />
                  )}
                </div>

                {/* Cart */}
                <div onClick={() => setIsCartOpen(true)} className="relative flex flex-col items-center cursor-pointer group">
                  <div className="p-1 md:p-1.5 rounded-xl group-hover:bg-gray-50 group-hover:scale-110 transition-all duration-300">
                    <ShoppingCart size={20} className="w-5 h-5 sm:w-[22px] sm:h-[22px] md:w-6 md:h-6 text-gray-700 group-hover:text-[#F7A221] transition-colors" />
                  </div>
                  {cartCount > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 bg-black text-white text-[9px] md:text-[10px] w-4 h-4 md:w-[18px] md:h-[18px] rounded-full flex items-center justify-center border border-white font-bold shadow-sm">
                      {cartCount > 99 ? '99+' : cartCount}
                    </span>
                  )}
                  <span className="text-[9px] sm:text-[10px] md:text-[11px] font-bold mt-0.5 uppercase tracking-tighter text-gray-600 group-hover:text-[#F7A221]">Cart</span>
                </div>

                {/* Menu ↔ Notification bell swap (logged-in + unread) */}
                {hasUnreadNotifications ? (
                  <NotificationBellIcon
                    count={unreadCount}
                    onClick={openNotifications}
                    variant="header"
                    shaking
                    className="shrink-0"
                  />
                ) : (
                  <button
                    onClick={() => setIsMenuOpen(true)}
                    className="flex flex-col items-center cursor-pointer group bg-transparent border-0 p-0"
                    type="button"
                    aria-label="Open menu"
                  >
                    <div className="p-1 md:p-1.5 rounded-xl group-hover:bg-gray-50 group-hover:scale-110 transition-all duration-300">
                      <Menu size={20} className="w-5 h-5 sm:w-[22px] sm:h-[22px] md:w-6 md:h-6 text-gray-700 group-hover:text-[#F7A221] transition-colors" />
                    </div>
                    <span className="text-[9px] sm:text-[10px] md:text-[11px] font-bold mt-0.5 uppercase tracking-tighter text-gray-600 group-hover:text-[#F7A221]">Menu</span>
                  </button>
                )}

                {/* Jewellery promo — phones only, after Menu (last in row) */}
                <div className="md:hidden flex items-center self-center">
                  <FabuniqoJewelleryPromo compact />
                </div>

                {/* Account dropdown — mobile */}
                {isLoggedIn && isAccountDropdownOpen && (
                  <UserAccountDropdown
                    user={user}
                    badge={currentBadge}
                    onLogout={handleLogout}
                    onClose={() => setIsAccountDropdownOpen(false)}
                    dropdownRef={accountDropdownMobileRef}
                    onOpenNotifications={openNotifications}
                    unreadCount={unreadCount}
                  />
                )}
                {!isLoggedIn && isAccountDropdownOpen && (
                  <GuestAccountDropdown
                    onLogin={onOpenAuth}
                    onClose={() => setIsAccountDropdownOpen(false)}
                    dropdownRef={accountDropdownMobileRef}
                  />
                )}
              </div>
            </div>

            {/* ── Mobile Category Pills Row ────────────────────────────────── */}
            {/* {mobileCategories.length > 0 && (
              <div className="py-2.5 border-b border-gray-100">
                <div
                  className="flex gap-2 overflow-x-auto scrollbar-hide px-1"
                  style={{ WebkitOverflowScrolling: 'touch' }}
                >
                  {mobileCategories.map((cat, i) => (
                    <Link
                      key={i}
                      to={cat.path}
                      className="flex-shrink-0 px-3 py-1.5 rounded-full border border-gray-200 bg-white text-[11px] font-semibold text-gray-700 hover:bg-[#F7A221] hover:text-white hover:border-[#F7A221] transition-all duration-200 whitespace-nowrap active:scale-[.95]"
                    >
                      {cat.label}
                    </Link>
                  ))}
                </div>
              </div>
            )} */}
          </div>

          {/* ══ DESKTOP LAYOUT (lg:flex) — original + Contact after Search ══ */}
          <div className="hidden lg:flex items-center justify-between lg:gap-3 xl:gap-6 2xl:gap-8 h-24">

            {/* Keeps first-row layout; actual logo is overlaid across both header rows */}
            <div className="w-[124px] xl:w-[160px] 2xl:w-[205px] shrink-0" aria-hidden="true" />

            {/* Location */}
            <LocationDisplay isLoggedIn={isLoggedIn} onOpenAuth={onOpenAuth} userAddress={userAddress} />

            {/* Search bar — extra right padding so placeholder never crowds the button */}
            <div className="flex-1 lg:max-w-sm xl:max-w-lg 2xl:max-w-xl relative min-w-0">
              <input
                type="text"
                placeholder={searchPlaceholder}
                className="w-full lg:py-3 xl:py-3.5 pl-10 xl:pl-12 pr-[5.75rem] xl:pr-[6.75rem] 2xl:pr-28 rounded-2xl text-black focus:outline-none bg-transparent border border-black/15 focus:border-[#F7A221] transition-all font-bold lg:text-xs xl:text-sm truncate placeholder:text-gray-500 placeholder:font-semibold"
                onClick={handleSearchFocus}
                readOnly
              />
              <Search className="absolute left-3 xl:left-4 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" size={18} />
              <button
                type="button"
                onClick={handleSearchFocus}
                className="absolute right-1.5 xl:right-2 top-1/2 -translate-y-1/2 bg-black text-white py-1.5 px-3 xl:py-2 xl:px-4 2xl:px-5 rounded-xl hover:bg-[#F7A221] transition-all shadow-md font-bold text-[10px] xl:text-xs uppercase tracking-wide"
              >
                Search
              </button>
            </div>

            {/* Contact us — right after search */}
            <HeaderContactLink />

            {/* Action icons */}
            <div className="flex items-center lg:gap-3 xl:gap-5 2xl:gap-8 relative z-[500]">
              {hasUnreadNotifications && (
                <NotificationBellIcon
                  count={unreadCount}
                  onClick={openNotifications}
                  variant="header"
                  shaking
                  className="shrink-0 hidden lg:flex"
                />
              )}
              {actionIcons.map((item, idx) => (
                <div key={idx} ref={idx === 0 ? accountTriggerDesktopRef : undefined}>
                  <ActionIcon item={item} onClick={item.onClick} isLoggedIn={isLoggedIn} />
                </div>
              ))}
              {isLoggedIn && isAccountDropdownOpen && (
                <UserAccountDropdown
                  user={user}
                  badge={currentBadge}
                  onLogout={handleLogout}
                  onClose={() => setIsAccountDropdownOpen(false)}
                  dropdownRef={accountDropdownDesktopRef}
                  onOpenNotifications={openNotifications}
                  unreadCount={unreadCount}
                />
              )}
              {!isLoggedIn && isAccountDropdownOpen && (
                <GuestAccountDropdown
                  onLogin={onOpenAuth}
                  onClose={() => setIsAccountDropdownOpen(false)}
                  dropdownRef={accountDropdownDesktopRef}
                />
              )}
            </div>
          </div>
        </div>

        {/* ══ DESKTOP BOTTOM NAV — jewellery promo in old Contact slot ══ */}
        <nav className="hidden lg:block w-full">
          <div className="container mx-auto px-3 xl:px-4">
            <div className="flex items-center gap-1 xl:gap-2 2xl:gap-4 py-1.5 xl:py-2 min-w-0">

              {/* Matches live: keep Home off the far left, under the logo column */}
              <div className="w-[124px] xl:w-[160px] 2xl:w-[205px] shrink-0" aria-hidden="true" />

              {/* Left Zone: Home + All Categories */}
              <div className="flex items-center gap-0.5 xl:gap-2 shrink-0 min-w-0">

                <Link
                  to="/"
                  onClick={handleHomeClick}
                  className="home-nav-btn flex flex-col xl:flex-row items-center gap-0.5 xl:gap-2
                             px-1 xl:px-2.5 2xl:px-3 py-1 xl:py-2 rounded-lg xl:rounded-xl
                             font-bold text-[9px] xl:text-[11px] 2xl:text-xs uppercase tracking-wide
                             transition-all duration-200 hover:bg-[#F7A221]/10 text-gray-700
                             hover:text-[#F7A221] group"
                >
                  <img
                    src={homeIcon}
                    alt="Home"
                    className="w-4 h-4 xl:w-[18px] xl:h-[18px] 2xl:w-5 2xl:h-5 object-cover animate-bounce-soft group-hover:scale-110 transition-transform shrink-0"
                  />
                  <span>Home</span>
                </Link>

                <div className="h-5 xl:h-6 w-px bg-gray-200 mx-0.5 xl:mx-1 shrink-0 hidden xl:block" />

                <NavItemWithDropdown
                  link={{ label: "All Categories" }}
                  topCategories={topCategories}
                  bottomCategories={bottomCategories}
                />
              </div>

              {/* Center Zone: Deal/Arrived/Sale — scales down on small laptops so jewellery never overlaps */}
              <div className="flex-1 flex items-stretch justify-evenly min-w-0 overflow-hidden">
                {bottomNavLinks.map((link, idx) => (
                  <Link
                    key={idx}
                    to={link.path}
                    title={link.label}
                    className="relative min-w-0 flex-1 xl:flex-none max-w-[5.2rem] xl:max-w-none
                               flex flex-col xl:flex-row items-center justify-center
                               px-1 xl:px-2 2xl:px-3 py-1 xl:py-1.5 2xl:py-2
                               gap-0 xl:gap-1 2xl:gap-1.5
                               hover:bg-amber-100/60 rounded-lg xl:rounded-xl transition-all duration-200 group"
                  >
                    {link.label === "Sale is Live" && (
                      <span className="absolute top-1 right-1 flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                      </span>
                    )}
                    {link.label === "Bulk" && (
                      <span className="absolute top-1 right-1 flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                      </span>
                    )}
                    <div
                      className={
                        link.label === "Just Arrived"
                          ? "transition-transform duration-300 group-hover:scale-110 shrink-0 [&_img]:!w-7 [&_img]:!h-7 xl:[&_img]:!w-9 xl:[&_img]:!h-9 2xl:[&_img]:!w-14 2xl:[&_img]:!h-14"
                          : "transition-transform duration-300 group-hover:scale-110 shrink-0 [&_img]:!w-6 [&_img]:!h-6 xl:[&_img]:!w-8 xl:[&_img]:!h-8 2xl:[&_img]:!w-10 2xl:[&_img]:!h-10"
                      }
                    >
                      {link.icon}
                    </div>
                    <span className="font-bold text-black relative z-10 text-center min-w-0 max-w-full
                                     text-[9px] leading-[1.15] xl:text-[11px] xl:leading-none
                                     2xl:text-[0.85rem]
                                     line-clamp-2 xl:line-clamp-none xl:whitespace-nowrap">
                      {link.shortLabel ? (
                        <>
                          <span className="2xl:hidden">{link.shortLabel}</span>
                          <span className="hidden 2xl:inline">{link.label}</span>
                        </>
                      ) : (
                        link.label
                      )}
                    </span>
                  </Link>
                ))}
              </div>

              {/* Right Zone: Artificial Jewellery promo — never shrink off the page */}
              <div className="hidden lg:flex items-center justify-end shrink-0 relative z-[60] pl-1">
                <FabuniqoJewelleryPromo />
              </div>

            </div>
          </div>
        </nav>

        {/* Desktop logo: centered in the full header (search row + Home row) */}
        <div className="pointer-events-none absolute inset-0 hidden lg:block">
          <div className="container mx-auto flex h-full px-4">
            <Link
              to="/"
              aria-label="Offer Wale Baba home"
              onClick={handleHomeClick}
              className="pointer-events-auto flex h-full w-[124px] xl:w-[160px] 2xl:w-[205px] shrink-0 items-center justify-center"
            >
              <NavLogo className="block h-[96%] w-full -translate-y-1 object-contain object-center" />
            </Link>
          </div>
        </div>
      </header>

      {/* ── Mobile Sidebar Overlay ───────────────────────────────────────────── */}
      {isMenuOpen && (
        <div
          className="fixed inset-0 z-[200] flex justify-end bg-black/60 lg:hidden backdrop-blur-sm transition-opacity"
          onClick={() => setIsMenuOpen(false)}
        >
          <div
            className="h-full w-[85%] max-w-[320px] bg-white shadow-2xl animate-slideRight"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b flex justify-between items-center bg-gradient-to-r from-[#F7A221]/5 to-transparent">
              <div className="flex items-center gap-2">
                <Sparkles size={18} className="text-[#F7A221]" />
                <span className="text-lg font-black uppercase tracking-tighter text-[#F7A221]">Menu</span>
              </div>
              <button onClick={() => setIsMenuOpen(false)} className="p-2 bg-white rounded-full shadow-sm text-black hover:rotate-90 transition-transform">
                <X size={20} />
              </button>
            </div>

            <div className="overflow-y-auto h-[calc(100%-80px)]">
              <div className="p-4 space-y-4">

                {/* Logged-in user card */}
                {isLoggedIn && user && (
                  <div
                    className="bg-gradient-to-r from-[#F7A221]/15 to-transparent p-4 rounded-2xl mb-4 border border-[#F7A221]/20 cursor-pointer"
                    onClick={() => { navigate('/account/userprofile'); setIsMenuOpen(false); }}
                  >
                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-wider">Welcome back,</p>
                    <p className="font-black text-black text-lg">{user?.name || "User"}</p>
                    <p className="text-xs text-gray-600 mt-1">{user?.email}</p>
                  </div>
                )}

                {/* Notifications — opens shared modal (above Quick Links) */}
                {isLoggedIn && (
                  <NotificationBellIcon
                    variant="drawerRow"
                    count={unreadCount}
                    shaking={unreadCount > 0}
                    onClick={() => {
                      setIsMenuOpen(false);
                      openNotifications();
                    }}
                  />
                )}

                {/* Quick links */}
                <p className="text-[10px] font-black uppercase text-gray-400 tracking-[0.2em] mb-2">✨ Quick Links</p>

                {/* 1. Home */}
                <Link
                  to="/"
                  onClick={() => {
                    handleHomeClick();
                    setIsMenuOpen(false);
                  }}
                  className="flex items-center gap-4 p-3 hover:bg-orange-50 rounded-xl transition-all font-bold text-sm group"
                >
                  <span className="p-2 bg-gray-50 rounded-lg group-hover:scale-110 transition-transform">
                    <img src={homeIcon} alt="Home" className="w-[40px] h-[40px] object-contain animate-bounce-soft" style={{ filter: 'drop-shadow(0 4px 6px rgba(0,0,0,0.1))' }} />
                  </span>
                  <span className="group-hover:text-[#F7A221]">Home</span>
                </Link>

                {/* 2. Categories (Expandable Accordion) */}
                <div>
                  <button
                    type="button"
                    onClick={() => setIsMobileCategoriesOpen((prev) => !prev)}
                    className="w-full flex items-center justify-between p-3 hover:bg-orange-50 rounded-xl transition-all font-bold text-sm group cursor-pointer text-left"
                  >
                    <div className="flex items-center gap-4">
                      <span className="p-2 bg-gray-50 rounded-lg group-hover:scale-110 transition-transform w-[56px] h-[56px] flex items-center justify-center shrink-0">
                        <LayoutGrid size={24} className="text-[#F7A221] animate-bounce-soft" />
                      </span>
                      <span className="group-hover:text-[#F7A221]">Categories</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-gray-500 font-bold bg-gray-100 px-2 py-0.5 rounded-full">
                        {mobileCategories.length}
                      </span>
                      <ChevronDown
                        size={16}
                        className={`text-gray-400 transition-transform duration-200 ${
                          isMobileCategoriesOpen ? "rotate-180 text-[#F7A221]" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {/* Category Pills inside Accordion */}
                  {isMobileCategoriesOpen && (
                    <div className="pl-6 pr-2 pt-1 pb-3 flex flex-wrap gap-1.5 animate-fadeIn">
                      {mobileCategories.map((cat, i) => (
                        <div
                          key={i}
                          onClick={() => {
                            setIsMenuOpen(false);
                            setTimeout(() => navigate(cat.path), 150);
                          }}
                          className="px-3 py-1.5 rounded-full border border-gray-200 bg-white text-[11px] font-semibold text-gray-700 hover:bg-[#F7A221] hover:text-white hover:border-[#F7A221] transition-all cursor-pointer whitespace-nowrap active:scale-[.95]"
                        >
                          {cat.label}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 3. Customized Gift */}
                <Link
                  to="/customize-gift"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center gap-4 p-3 hover:bg-orange-50 rounded-xl transition-all font-bold text-sm group"
                >
                  <span className="p-2 bg-gray-50 rounded-lg group-hover:scale-110 transition-transform">
                    <ImageIcon src={giftIcon} alt="Customized Gift" animation="animate-float" />
                  </span>
                  <span className="group-hover:text-[#F7A221]">Customized Gift</span>
                </Link>

                {/* 4. Today's Deal */}
                <Link
                  to="/today-arrival#tagProducts-top"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center gap-4 p-3 hover:bg-orange-50 rounded-xl transition-all font-bold text-sm group"
                >
                  <span className="p-2 bg-gray-50 rounded-lg group-hover:scale-110 transition-transform">
                    <ImageIcon src={deal} alt="Today's Deal" animation="animate-swing" />
                  </span>
                  <span className="group-hover:text-[#F7A221]">Today's Deal</span>
                </Link>

                {/* 5. Just Arrived */}
                <Link
                  to="/#best-sellers"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center gap-4 p-3 hover:bg-orange-50 rounded-xl transition-all font-bold text-sm group"
                >
                  <span className="p-2 bg-gray-50 rounded-lg group-hover:scale-110 transition-transform [&_img]:!h-14 [&_img]:!w-14">
                    <ImageIcon
                      src={arrivals}
                      alt="Just Arrived"
                      animation="animate-float"
                      className="object-center"
                    />
                  </span>
                  <span className="group-hover:text-[#F7A221]">Just Arrived</span>
                </Link>

                {/* 6. Sale is Live */}
                <Link
                  to="/on-sale#tagProducts-top"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center gap-4 p-3 hover:bg-orange-50 rounded-xl transition-all font-bold text-sm group"
                >
                  <span className="p-2 bg-gray-50 rounded-lg group-hover:scale-110 transition-transform">
                    <ImageIcon src={SaleIcon} alt="Sale is Live" animation="animate-flicker" />
                  </span> 
                  <span className="group-hover:text-[#F7A221]">Sale is Live</span>
                </Link>

                {/* 7. Bulk */}
                <Link
                  to="/bulk"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center gap-4 p-3 hover:bg-orange-50 rounded-xl transition-all font-bold text-sm group"
                >
                  <span className="p-2 bg-gray-50 rounded-lg group-hover:scale-110 transition-transform">
                    <ImageIcon src={bulkIcon} alt="Bulk" animation="animate-bounce-soft" />
                  </span>
                  <span className="group-hover:text-[#F7A221]">Bulk</span>
                </Link>

                {/* 8. Contact Us */}
                <Link
                  to="/contact"
                  onClick={() => setIsMenuOpen(false)}
                  className="flex items-center gap-4 p-3 hover:bg-orange-50 rounded-xl transition-all font-bold text-sm group"
                >
                  <span className="p-2 bg-gray-50 rounded-lg group-hover:scale-110 transition-transform">
                    <ImageIcon src={audio} alt="Contact Us" animation="animate-float" />
                  </span>
                  <span className="group-hover:text-[#F7A221]">Contact Us</span>
                </Link>

                {/* Contact / help block */}
                <div className="pt-6">
                  <div className="bg-gradient-to-r from-black to-gray-900 rounded-2xl p-4 text-white">
                    <p className="text-[10px] font-bold opacity-60 uppercase mb-2 flex items-center gap-1">
                      <HeadphonesIcon size={10} /> Need Help?
                    </p>
                    <div className="flex flex-col gap-1">
                      <a href="mailto:support.offerwalebaba@gmail.com" className="text-sm font-black break-all">
                        support.offerwalebaba@gmail.com
                      </a>
                    </div>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </div>
      )}

      {isLoggedIn && (
        <NotificationsModal
          open={notificationsOpen}
          onClose={closeNotifications}
          isLoggedIn={isLoggedIn}
        />
      )}

      {/* ── Cart Sidebar ─────────────────────────────────────────────────────── */}
      <CartSidebar
        isOpen={isCartOpen}
        isLoggedIn={isLoggedIn}
        onOpenAuth={onOpenAuth}
        user={user}
        onClose={() => setIsCartOpen(false)}
      />

      {/* ── Wishlist Sidebar ──────────────────────────────────────────────────── */}
      <WishlistSidebar
        isOpen={isWishCartOpen}
        onOpenAuth={onOpenAuth}
        onClose={() => setIsWishCartOpen(false)}
      />

      {/* ── Search Modal ──────────────────────────────────────────────────────── */}
      <SearchModal
        isOpen={isSearchModalOpen}
        onClose={() => setIsSearchModalOpen(false)}
        initialQuery={searchQuery}
      />

      {/* ── Global styles ─────────────────────────────────────────────────────── */}
      <style>{`
        .nav-link {
          padding: 10px 18px;
          font-size: 12px;
          font-weight: 800;
          text-transform: uppercase;
          border-radius: 12px;
          transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
          letter-spacing: 0.03em;
          color: #000000 !important;
        }
        .nav-link:hover {
          background: rgba(247, 162, 33, 0.1);
          transform: translateY(-2px);
        }
        .home-nav-btn {
          transition: all 0.25s ease;
        }
        .home-nav-btn:hover {
          transform: translateY(-2px);
        }
        .all-cat-btn {
          letter-spacing: 0.03em;
        }
        .all-cat-btn:hover {
          transform: translateY(-1px);
        }
        .category-pill {
          transition: all 0.2s ease;
        }
        .category-pill:hover {
          transform: translateY(-1px);
        }
        @keyframes slideRight {
          from { transform: translateX(100%); }
          to   { transform: translateX(0); }
        }
        .animate-slideRight { animation: slideRight 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }

        @keyframes swing {
          0%   { transform: rotate(0deg); }
          20%  { transform: rotate(15deg); }
          40%  { transform: rotate(-10deg); }
          60%  { transform: rotate(5deg); }
          80%  { transform: rotate(-5deg); }
          100% { transform: rotate(0deg); }
        }
        .animate-swing { animation: swing 2.5s ease-in-out infinite; transform-origin: top center; }

        @keyframes flicker {
          0%, 100% { transform: scale(1); opacity: 1; }
          50%       { transform: scale(1.15); opacity: 0.9; }
          70%       { transform: scale(1.05); opacity: 1; }
        }
        .animate-flicker { animation: flicker 1s ease-in-out infinite; }

        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50%       { transform: translateY(-4px); }
        }
        .animate-float { animation: float 3s ease-in-out infinite; }

        @keyframes bounce-soft {
          0%, 100% { transform: translateY(0); }
          50%       { transform: translateY(-3px); }
        }
        .animate-bounce-soft { animation: bounce-soft 2s ease-in-out infinite; }

        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25%       { transform: translateX(-2px); }
          75%       { transform: translateX(2px); }
        }
        .animate-shake { animation: shake 0.5s ease-in-out infinite; }

        @keyframes slideDown {
          from { opacity: 0; transform: translateY(-15px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        .animate-slideDown { animation: slideDown 0.4s cubic-bezier(0.16, 1, 0.3, 1) forwards; }

        @keyframes flush-continuous {
          0%   { transform: translate(0,0) scale(0.5) rotate(0deg); opacity: 0; }
          20%  { opacity: 1; }
          100% { transform: translate(var(--target-x), var(--target-y)) scale(1.2) rotate(var(--target-rot)); opacity: 0; }
        }
        .animate-flush-continuous {
          pointer-events: none;
          animation: flush-continuous 1s ease-out forwards;
        }

        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }

        @keyframes spin3d {
          from { transform: rotateY(0deg); }
          to   { transform: rotateY(360deg); }
        }
        .animate-float-slow { animation: float 4s ease-in-out infinite; }
        .animate-spin-3d {
          animation: spin3d 4s linear infinite;
          transform-style: preserve-3d;
          display: inline-block;
        }
      `}</style>
    </>
  );
};

export default memo(Navbar);
