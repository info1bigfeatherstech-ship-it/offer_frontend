import React, {
  useState,
  useEffect,
  useRef,
  useMemo,
  useCallback,
} from "react";
import { ArrowRight, Zap, Flame, Sparkles, Crown } from "lucide-react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchProducts,
  selectAllProducts,
  selectProductsLoading,
} from "../REDUX_FEATURES/REDUX_SLICES/userProductsSlice";

const getProductImage = (product) => {
  if (Array.isArray(product?.variants)) {
    for (const variant of product.variants) {
      const firstImg = variant?.images?.[0];
      if (typeof firstImg === "string" && firstImg) return firstImg;
      if (firstImg?.url) return firstImg.url;
    }
  }
  const fallbackImg = product?.images?.[0];
  if (typeof fallbackImg === "string" && fallbackImg) return fallbackImg;
  if (fallbackImg?.url) return fallbackImg.url;
  return null;
};

const PriceBanners = () => {
  const [isInView, setIsInView] = useState(true);
  const sectionRef = useRef(null);
  const hasRequestedRef = useRef(false);
  const dispatch = useDispatch();
  const products = useSelector(selectAllProducts);
  const loadingState = useSelector(selectProductsLoading);

  useEffect(() => {
    if (
      (!Array.isArray(products) || products.length === 0) &&
      !loadingState?.products &&
      !hasRequestedRef.current
    ) {
      hasRequestedRef.current = true;
      dispatch(fetchProducts({ page: 1, limit: 2000 }));
    }
  }, [dispatch, products, loadingState?.products]);

  const getEffectivePrice = useCallback((product) => {
    if (!Array.isArray(product?.variants) || product.variants.length === 0)
      return null;
    let minPrice = null;
    for (const variant of product.variants) {
      if (!variant?.price) continue;
      const { base, sale } = variant.price;
      let effective = null;
      if (
        sale !== undefined &&
        sale !== null &&
        base !== undefined &&
        base !== null
      ) {
        effective = sale < base ? sale : base;
      } else if (base !== undefined && base !== null) {
        effective = base;
      } else if (sale !== undefined && sale !== null) {
        effective = sale;
      }
      if (
        effective !== null &&
        typeof effective === "number" &&
        !isNaN(effective) &&
        (minPrice === null || effective < minPrice)
      ) {
        minPrice = effective;
      }
    }
    return minPrice;
  }, []);

  // Exclusive price ranges: count products & pick the first available product image per tier
  const priceData = useMemo(() => {
    const counts = { under29: 0, under49: 0, under79: 0, above99: 0 };
    const images = {
      under29: null,
      under49: null,
      under79: null,
      above99: null,
    };

    if (!products || !Array.isArray(products)) {
      return { counts, images };
    }

    for (const product of products) {
      const price = getEffectivePrice(product);
      if (price === null) continue;

      if (price > 0 && price <= 29) {
        counts.under29++;
        if (!images.under29) images.under29 = getProductImage(product);
      } else if (price > 29 && price <= 49) {
        counts.under49++;
        if (!images.under49) images.under49 = getProductImage(product);
      } else if (price > 49 && price <= 79) {
        counts.under79++;
        if (!images.under79) images.under79 = getProductImage(product);
      } else if (price > 99) {
        counts.above99++;
        if (!images.above99) images.above99 = getProductImage(product);
      }
    }

    return { counts, images };
  }, [products, getEffectivePrice]);

  const bannerConfigs = useMemo(
    () => [
      {
        key: "under29",
        badge: "BEST VALUE",
        Icon: Zap,
        subtitle: "POCKET STEALS",
        price: "Under ₹29",
        slug: "under-rs-29",
        count: priceData.counts.under29,
        image: priceData.images.under29,
        badgeStyle: "bg-emerald-500 text-zinc-950 border-emerald-400 shadow-sm",
        glowColor: "from-emerald-950/20",
      },
      {
        key: "under49",
        badge: "MUST BUY",
        Icon: Flame,
        subtitle: "TRENDING GADGETS",
        price: "Under ₹49",
        slug: "under-rs-49",
        count: priceData.counts.under49,
        image: priceData.images.under49,
        badgeStyle: "bg-amber-400 text-zinc-950 border-amber-300 shadow-sm",
        glowColor: "from-amber-950/20",
      },
      {
        key: "under79",
        badge: "SUPER SAVER",
        Icon: Sparkles,
        subtitle: "HOME & LIFESTYLE",
        price: "Under ₹79",
        slug: "under-rs-79",
        count: priceData.counts.under79,
        image: priceData.images.under79,
        badgeStyle: "bg-purple-600 text-white border-purple-400 shadow-sm",
        glowColor: "from-purple-950/20",
      },
      {
        key: "above99",
        badge: "PREMIUM",
        Icon: Crown,
        subtitle: "EXCLUSIVE DROPS",
        price: "₹99 & Above",
        slug: "above-rs-99",
        count: priceData.counts.above99,
        image: priceData.images.above99,
        badgeStyle: "bg-yellow-400 text-zinc-950 border-yellow-300 shadow-sm",
        glowColor: "from-yellow-950/20",
      },
    ],
    [priceData],
  );

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0, rootMargin: "0px" },
    );

    if (sectionRef.current) {
      observer.observe(sectionRef.current);
    }

    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={sectionRef}
      className={`container mx-auto px-4 py-6 md:py-10 transition-all duration-700 ease-out ${
        isInView ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
      }`}
    >
      {/* Section Header */}
      <div className="flex items-center justify-between mb-5 md:mb-7">
        <div className="space-y-1.5">
          <div className="flex items-center gap-3">
            <span className="w-2 h-7 md:h-9 bg-[#f7a221] rounded-full shadow-[0_0_15px_rgba(247,162,33,0.5)]"></span>
            <div>
              <h3 className="text-xl sm:text-2xl md:text-3xl font-normal text-gray-900 tracking-tight leading-none">
                Shop By Price
              </h3>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-5 h-[1.5px] bg-[#f7a221]" />
            <span className="text-[12px] sm:text-[11px] font-bold uppercase tracking-[0.15em] text-red-500">
              DEALS FOR EVERY BUDGET
            </span>
          </div>
        </div>
      </div>

      {/* 4 Cards Grid - Full Bleed Designer Image Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 md:gap-5">
        {bannerConfigs.map((banner, idx) => {
          const { Icon } = banner;

          return (
            <Link
              to={`/shopbyprice/${banner.slug}`}
              key={banner.label || banner.key}
              className={`group relative h-64 sm:h-72 md:h-80 lg:h-84 rounded-2xl sm:rounded-3xl overflow-hidden cursor-pointer shadow-xs hover:shadow-md transition-all duration-500 hover:-translate-y-1 flex flex-col justify-between p-4 sm:p-5 md:p-6 bg-zinc-950 ${
                isInView ? "opacity-100 scale-100" : "opacity-0 scale-95"
              }`}
              style={{ transitionDelay: `${idx * 90}ms` }}
            >
              {/* ── 1. Full-Bleed Image Spanning Entire Card ── */}
              {banner.image && (
                <img
                  src={banner.image}
                  alt={banner.price}
                  loading="lazy"
                  className="absolute inset-0 w-full h-full object-cover object-center group-hover:scale-110 transition-transform duration-700 ease-out pointer-events-none"
                />
              )}

              {/* ── 2. Top Scrim for Crystal-Clear Badge Readability on Any Image ── */}
              <div className="absolute top-0 inset-x-0 h-28 bg-gradient-to-b from-black/50 via-black/15 to-transparent pointer-events-none" />

              {/* ── 3. Cinematic Gradient Scrim for Contrast & Designer Mood ── */}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent group-hover:via-black/20 transition-colors duration-500 pointer-events-none" />

              {/* ── 3. Subtle Ambient Tier Glow ── */}
              <div
                className={`absolute inset-0 bg-gradient-to-br ${banner.glowColor} via-transparent to-transparent opacity-25 group-hover:opacity-40 transition-opacity duration-500 pointer-events-none`}
              />

              {/* ── 4. Diagonal Shimmer Reflection on Hover ── */}
              <div className="absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-transparent translate-x-[-150%] group-hover:translate-x-[150%] transition-transform duration-1000 ease-in-out pointer-events-none" />

              {/* ── Top Header Bar ── */}
              <div className="relative z-10 flex items-center justify-between w-full">
                {/* Glowing Pill Badge */}
                <div
                  className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-xs font-black tracking-wider uppercase backdrop-blur-md border ${banner.badgeStyle}`}
                >
                  <Icon size={12} className="stroke-[2.5]" />
                  <span>{banner.badge}</span>
                </div>
              </div>

              {/* ── Bottom Content & Designer Pricing ── */}
              <div className="relative z-10 space-y-2 sm:space-y-2.5 pt-6">
                {/* Kicker / Subtitle */}
                <p className="text-[10px] sm:text-xs font-bold text-white/75 tracking-[0.2em] uppercase">
                  {banner.subtitle}
                </p>

                {/* Big Designer Price Headline */}
                <h4 className="text-2xl sm:text-3xl md:text-3xl lg:text-[34px] font-medium text-white tracking-tight leading-none drop-shadow-[0_1px_4px_rgba(0,0,0,0.5)]">
                  {banner.price}
                </h4>

                {/* CTA Link with Arrow */}
                <div className="pt-1 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black uppercase tracking-wider text-white/90 group-hover:text-white transition-colors">
                    <span>Explore</span>
                    <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center group-hover:bg-white group-hover:text-black group-hover:translate-x-1 transition-all duration-300 shadow-sm">
                      <ArrowRight size={11} className="sm:w-3 sm:h-3" />
                    </span>
                  </span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
};

export default PriceBanners;
