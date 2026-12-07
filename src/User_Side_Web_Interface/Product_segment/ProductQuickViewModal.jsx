import React, { useEffect, useState, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { toast } from "react-toastify";
import {
  X,
  Heart,
  Star,
  Minus,
  Plus,
  Loader2,
  ShoppingCart,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  Package,
} from "lucide-react";

import axiosInstance from "../../SERVICES/axiosInstance";
import { lockBodyScroll, unlockBodyScroll } from "../../utils/lockBodyScroll";
import { getProductRatingDisplay } from "../../utils/productRatingDisplay";
import {
  resolveVariantTitle,
  resolveVariantDescription,
} from "../../utils/variantCatalogForm";
import {
  addToWishlist,
  removeFromWishlist,
  addGuestItem,
  removeGuestItem,
  selectIsWishlisted,
} from "../../components/REDUX_FEATURES/REDUX_SLICES/userWishlistSlice";
import {
  addToCart,
  updateCartItem,
  removeCartItem,
  addGuestCartItem,
  updateGuestCartItem,
  removeGuestCartItem,
  selectCartItemBySlug,
} from "../../components/REDUX_FEATURES/REDUX_SLICES/userCartSlice";

// Module-level cache so re-opening the same product is 100% instant with 0 network calls
const quickViewCache = new Map();

const formatPrice = (n) => {
  if (n == null) return "—";
  return new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(n);
};

const ProductQuickViewModal = ({
  product: initialProduct,
  categoryName,
  onClose,
}) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const slug = initialProduct?.slug;
  const cachedProduct = slug ? quickViewCache.get(slug) : null;

  const [fullProduct, setFullProduct] = useState(
    cachedProduct || initialProduct,
  );
  const [hydrating, setHydrating] = useState(false);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [busy, setBusy] = useState({ cart: false, wishlist: false });

  const { isLoggedIn } = useSelector((s) => s.auth);
  const wishlisted = useSelector(selectIsWishlisted(slug));
  const cartItem = useSelector(selectCartItemBySlug(slug));

  const displayProduct = fullProduct || initialProduct;

  // Hydrate full details in the background only if description/attributes are missing
  useEffect(() => {
    if (!slug) return;
    if (quickViewCache.has(slug)) {
      setFullProduct(quickViewCache.get(slug));
      return;
    }

    const hasDesc = Boolean(
      initialProduct?.description || initialProduct?.variants?.[0]?.description,
    );
    if (hasDesc) {
      quickViewCache.set(slug, initialProduct);
      return;
    }

    const controller = new AbortController();
    setHydrating(true);

    axiosInstance
      .get(`/products/${slug}`, { signal: controller.signal })
      .then((res) => {
        const fetched = res?.data?.product;
        if (fetched) {
          quickViewCache.set(slug, fetched);
          setFullProduct(fetched);
        }
      })
      .catch(() => {
        /* Silent fallback — modal already displays initialProduct cleanly */
      })
      .finally(() => {
        if (!controller.signal.aborted) setHydrating(false);
      });

    return () => controller.abort();
  }, [slug, initialProduct]);

  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Lock body scroll & handle Escape key (mount/unmount only so parent re-renders never flicker the scrollbar)
  useEffect(() => {
    lockBodyScroll();

    const handleKeyDown = (e) => {
      if (e.key === "Escape") onCloseRef.current?.();
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      unlockBodyScroll();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  const variants = useMemo(
    () =>
      Array.isArray(displayProduct?.variants) ? displayProduct.variants : [],
    [displayProduct],
  );

  const activeVariant = variants[selectedVariantIdx] || variants[0] || {};

  const images = useMemo(() => {
    const vImgs = Array.isArray(activeVariant?.images)
      ? activeVariant.images
          .map((img) => (typeof img === "string" ? img : img?.url))
          .filter(Boolean)
      : [];
    if (vImgs.length > 0) return vImgs;
    const pImgs = Array.isArray(displayProduct?.images)
      ? displayProduct.images
          .map((img) => (typeof img === "string" ? img : img?.url))
          .filter(Boolean)
      : [];
    return pImgs;
  }, [activeVariant, displayProduct]);

  useEffect(() => {
    setSelectedImageIdx(0);
  }, [selectedVariantIdx]);

  const title = resolveVariantTitle(activeVariant, displayProduct);
  const description = resolveVariantDescription(activeVariant, displayProduct);

  const salePrice =
    activeVariant?.price?.sale ?? activeVariant?.price?.base ?? null;
  const basePrice = activeVariant?.price?.base ?? null;
  const hasDiscount =
    basePrice != null && salePrice != null && basePrice > salePrice;
  const discountPct =
    activeVariant?.discountPercentage ??
    (hasDiscount
      ? Math.round(((basePrice - salePrice) / basePrice) * 100)
      : null);

  const maxStock = activeVariant?.inventory?.trackInventory
    ? (activeVariant?.inventory?.quantity ?? 0)
    : Infinity;
  const inStock = maxStock > 0;

  const isInCart = !!cartItem;
  const currentQty = cartItem?.quantity ?? 0;
  const isAtMaxStock = currentQty >= maxStock && maxStock !== Infinity;

  const ratingUi = getProductRatingDisplay(displayProduct);

  const variantAttributes = useMemo(() => {
    const rawAttrs =
      Array.isArray(activeVariant?.attributes) && activeVariant.attributes.length > 0
        ? activeVariant.attributes
        : Array.isArray(displayProduct?.attributes) && displayProduct.attributes.length > 0
          ? displayProduct.attributes
          : activeVariant?.attributes;

    if (!rawAttrs) return [];

    if (Array.isArray(rawAttrs)) {
      return rawAttrs
        .map((attr) => {
          if (!attr || typeof attr !== "object") return null;
          const k = attr.key || attr.name || attr.label || "";
          const v = attr.value;
          if (!k || v === undefined || v === null || String(v).trim() === "") return null;
          return [String(k), String(v)];
        })
        .filter(Boolean);
    }

    if (typeof rawAttrs === "object") {
      return Object.entries(rawAttrs)
        .filter(([, v]) => v !== undefined && v !== null && typeof v !== "object" && String(v).trim() !== "")
        .map(([k, v]) => [k, String(v)]);
    }

    return [];
  }, [activeVariant, displayProduct]);

  const getVariantLabel = useCallback((v, idx) => {
    if (Array.isArray(v?.attributes) && v.attributes.length > 0) {
      const vals = v.attributes.map((a) => a?.value).filter(Boolean);
      if (vals.length > 0) return vals.join(" / ");
    } else if (v?.attributes && typeof v.attributes === "object") {
      const vals = Object.values(v.attributes)
        .filter((val) => val && typeof val !== "object");
      if (vals.length > 0) return vals.join(" / ");
    }
    if (v?.title && v.title.trim()) return v.title.trim();
    return `Option ${idx + 1}`;
  }, []);

  const handleWishlist = async (e) => {
    e.stopPropagation();
    if (!slug) return;
    const vId = activeVariant?._id?.toString() || undefined;
    if (isLoggedIn) {
      setBusy((p) => ({ ...p, wishlist: true }));
      try {
        if (wishlisted) {
          await dispatch(removeFromWishlist({ productSlug: slug })).unwrap();
          toast.info("Removed from wishlist");
        } else {
          await dispatch(addToWishlist({ productSlug: slug, variantId: vId })).unwrap();
          toast.success("Added to wishlist");
        }
      } catch (err) {
        toast.error(err?.message || "Failed to update wishlist");
      } finally {
        setBusy((p) => ({ ...p, wishlist: false }));
      }
    } else {
      if (wishlisted) {
        dispatch(removeGuestItem(slug));
        toast.info("Removed from wishlist");
      } else {
        dispatch(addGuestItem(displayProduct));
        toast.success("Added to wishlist");
      }
    }
  };

  const handleAddToCart = async () => {
    if (!inStock) return toast.error("Out of stock");
    const vId = activeVariant?._id?.toString() || "";
    if (isLoggedIn) {
      setBusy((p) => ({ ...p, cart: true }));
      try {
        await dispatch(
          addToCart({
            productId: String(displayProduct._id),
            variantId: vId,
            quantity: 1,
            productSlug: slug,
          }),
        ).unwrap();
        toast.success("Added to cart");
      } catch (err) {
        toast.error(err?.message || "Failed to add to cart");
      } finally {
        setBusy((p) => ({ ...p, cart: false }));
      }
    } else {
      dispatch(
        addGuestCartItem({
          product: displayProduct,
          variantId: vId,
          quantity: 1,
        }),
      );
      toast.success("Added to cart");
    }
  };

  const handleQtyChange = async (delta) => {
    const newQty = currentQty + delta;
    if (delta > 0 && newQty > maxStock) {
      return toast.warning(`Only ${maxStock} left in stock`);
    }
    const vId = activeVariant?._id?.toString() || "";

    if (isLoggedIn) {
      setBusy((p) => ({ ...p, cart: true }));
      try {
        if (newQty <= 0) {
          await dispatch(
            removeCartItem({
              productId: String(
                cartItem?.productId?._id || cartItem?.productId,
              ),
              variantId: String(cartItem?.variantId),
              productSlug: slug,
            }),
          ).unwrap();
          toast.info("Removed from cart");
        } else {
          await dispatch(
            updateCartItem({
              productId: String(
                cartItem?.productId?._id || cartItem?.productId,
              ),
              variantId: String(cartItem?.variantId),
              quantity: newQty,
              productSlug: slug,
            }),
          ).unwrap();
        }
      } catch (err) {
        toast.error(err?.message || "Failed to update cart");
      } finally {
        setBusy((p) => ({ ...p, cart: false }));
      }
    } else {
      if (newQty <= 0) {
        dispatch(removeGuestCartItem({ productSlug: slug, variantId: vId }));
        toast.info("Removed from cart");
      } else {
        dispatch(
          updateGuestCartItem({
            productSlug: slug,
            variantId: vId,
            quantity: newQty,
          }),
        );
      }
    }
  };

  const handleGoToProduct = (e) => {
    e?.stopPropagation();
    onClose();
    if (slug) navigate(`/products/${slug}`);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3 sm:p-5 bg-black/60 animate-fadeIn overscroll-contain"
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Quick view ${title}`}
    >
      <div
        className="relative w-full max-w-4xl lg:max-w-5xl min-h-[440px] md:min-h-[520px] max-h-[92vh] bg-white rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col md:flex-row"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          aria-label="Close preview"
          className="absolute top-3 right-3 z-20 w-8 h-8 rounded-full bg-white/95 border border-zinc-200 text-zinc-700 hover:bg-zinc-900 hover:text-white flex items-center justify-center shadow-sm transition-colors cursor-pointer"
        >
          <X size={16} />
        </button>

        {/* Left: Image Gallery */}
        <div className="w-full md:w-[48%] bg-zinc-50 p-3 sm:p-5 flex flex-col gap-3 shrink-0">
          <div className="relative w-full flex-1 aspect-square min-h-[260px] sm:min-h-[340px] md:min-h-[400px] max-h-[340px] sm:max-h-[400px] md:max-h-[500px] rounded-xl bg-white border border-zinc-100 overflow-hidden flex items-center justify-center">
            {images[selectedImageIdx] ? (
              <img
                src={images[selectedImageIdx]}
                alt={title}
                className="w-full h-full object-cover"
              />
            ) : (
              <Package size={40} className="text-zinc-300" />
            )}

            {discountPct && inStock && (
              <span className="absolute top-2.5 left-2.5 bg-[#EB4C4C] text-white text-[11px] font-bold px-2 py-0.5 rounded-md shadow-sm">
                {discountPct}% OFF
              </span>
            )}
          </div>

          {images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {images.slice(0, 6).map((imgUrl, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedImageIdx(i)}
                  className={`w-12 h-12 rounded-lg overflow-hidden border-2 shrink-0 bg-white transition-all cursor-pointer ${
                    selectedImageIdx === i
                      ? "border-[#F7A221] shadow-sm"
                      : "border-zinc-200 opacity-70 hover:opacity-100"
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt={`${title} ${i + 1}`}
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Details */}
        <div className="flex-1 p-5 sm:p-7 overflow-y-auto flex flex-col gap-3.5">
          {/* Category & Stock */}
          <div className="flex flex-wrap items-center gap-2 pr-8">
            {categoryName && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                {categoryName}
              </span>
            )}
            {displayProduct?.brand && (
              <span className="text-[10px] font-semibold text-zinc-500 bg-zinc-100 px-2 py-0.5 rounded-full">
                {displayProduct.brand}
              </span>
            )}
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                inStock
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-red-50 text-red-600"
              }`}
            >
              {inStock ? <CheckCircle2 size={11} /> : <AlertCircle size={11} />}
              {inStock
                ? maxStock !== Infinity && maxStock <= 10
                  ? `Only ${maxStock} left`
                  : "In Stock"
                : "Out of Stock"}
            </span>
          </div>

          {/* Title */}
          <h2 className="text-base sm:text-xl font-bold text-zinc-900 leading-snug">
            {title}
          </h2>

          {/* Rating & Sold */}
          <div className="flex items-center gap-3 text-xs text-zinc-600">
            <div className="flex items-center gap-1 bg-amber-50 px-2 py-0.5 rounded-md font-semibold text-zinc-800">
              <Star size={13} className="text-yellow-400 fill-yellow-400" />
              <span>{Number(ratingUi.average).toFixed(1)}</span>
              {ratingUi.count > 0 && (
                <span className="text-zinc-400 font-normal">
                  ({ratingUi.count})
                </span>
              )}
            </div>
            {displayProduct?.soldInfo?.count > 0 && (
              <span className="text-zinc-500">
                <strong className="text-red-500">
                  {displayProduct.soldInfo.count}+
                </strong>{" "}
                bought
              </span>
            )}
          </div>

          {/* Price */}
          <div className="flex items-baseline gap-2.5 pt-0.5">
            <span className="text-2xl font-extrabold text-zinc-900">
              ₹{formatPrice(salePrice)}
            </span>
            {hasDiscount && (
              <>
                <span className="text-sm text-zinc-400 line-through">
                  ₹{formatPrice(basePrice)}
                </span>
                <span className="text-xs font-bold text-emerald-600">
                  Save ₹{formatPrice(basePrice - salePrice)}
                </span>
              </>
            )}
          </div>

          {/* Variants */}
          {variants.length > 1 && (
            <div className="space-y-1.5 pt-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-zinc-500">
                Options
              </p>
              <div className="flex flex-wrap gap-1.5">
                {variants.map((v, idx) => (
                  <button
                    key={v._id || idx}
                    type="button"
                    onClick={() => setSelectedVariantIdx(idx)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                      selectedVariantIdx === idx
                        ? "border-zinc-900 bg-zinc-900 text-white"
                        : "border-zinc-200 bg-zinc-50 text-zinc-700 hover:border-zinc-400"
                    }`}
                  >
                    {getVariantLabel(v, idx)}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Variant Attributes */}
          {variantAttributes.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {variantAttributes.map(([key, val]) => (
                <span
                  key={key}
                  className="text-[11px] bg-zinc-100 text-zinc-700 px-2 py-0.5 rounded-md"
                >
                  <span className="text-zinc-400 capitalize">{key}:</span>{" "}
                  <span className="font-semibold">{String(val)}</span>
                </span>
              ))}
            </div>
          )}

          {/* Description */}
          <div className="text-xs sm:text-sm text-zinc-600 leading-relaxed border-t border-zinc-100 pt-2.5">
            {description ? (
              <p className="line-clamp-4 whitespace-pre-line">{description}</p>
            ) : hydrating ? (
              <div className="space-y-1.5 animate-pulse">
                <div className="h-3 bg-zinc-100 rounded w-full" />
                <div className="h-3 bg-zinc-100 rounded w-5/6" />
              </div>
            ) : (
              <p className="text-zinc-400 italic">
                Click &ldquo;View Full Details&rdquo; for complete
                specifications.
              </p>
            )}
          </div>

          {/* Bottom Actions */}
          <div className="mt-auto pt-3 flex flex-col gap-2">
            <div className="flex items-center gap-2">
              {!inStock ? (
                <button
                  disabled
                  className="flex-1 py-2.5 text-xs font-bold bg-zinc-100 text-zinc-400 rounded-xl cursor-not-allowed"
                >
                  Out of Stock
                </button>
              ) : !isInCart ? (
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={busy.cart}
                  className="flex-1 py-2.5 sm:py-3 rounded-xl bg-zinc-900 hover:bg-[#F7A221] text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-colors active:scale-[0.98] cursor-pointer disabled:opacity-60"
                >
                  {busy.cart ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <ShoppingCart size={15} />
                  )}
                  <span>{busy.cart ? "Adding..." : "ADD TO CART"}</span>
                </button>
              ) : (
                <div className="flex-1 flex items-center border-2 border-zinc-900 rounded-xl overflow-hidden h-10 sm:h-11">
                  <button
                    type="button"
                    onClick={() => handleQtyChange(-1)}
                    disabled={busy.cart}
                    className="w-11 h-full flex items-center justify-center bg-zinc-100 hover:bg-red-500 hover:text-white transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Minus size={14} />
                  </button>
                  <div className="flex-1 text-center text-sm font-bold text-zinc-900">
                    {busy.cart ? (
                      <Loader2 size={13} className="animate-spin mx-auto" />
                    ) : (
                      currentQty
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQtyChange(1)}
                    disabled={isAtMaxStock || busy.cart}
                    className="w-11 h-full flex items-center justify-center bg-zinc-900 text-white hover:bg-[#F7A221] transition-colors cursor-pointer disabled:opacity-40"
                  >
                    <Plus size={14} />
                  </button>
                </div>
              )}

              {inStock && (
                <button
                  type="button"
                  onClick={handleWishlist}
                  disabled={busy.wishlist}
                  aria-label="Toggle wishlist"
                  className={`w-10 h-10 sm:w-11 sm:h-11 rounded-xl border flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
                    wishlisted
                      ? "bg-red-500 border-red-500 text-white"
                      : "bg-white border-zinc-200 text-zinc-600 hover:border-red-400 hover:text-red-500"
                  }`}
                >
                  {busy.wishlist ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    <Heart
                      size={16}
                      className={wishlisted ? "fill-current" : ""}
                    />
                  )}
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleGoToProduct}
              className="w-full py-2 rounded-xl border border-zinc-200 hover:border-zinc-900 text-zinc-700 hover:text-zinc-900 text-xs font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <span>View Full Details</span>
              <ArrowRight size={13} />
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default React.memo(ProductQuickViewModal);
