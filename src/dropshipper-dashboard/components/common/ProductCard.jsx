import React, { useState } from "react";
import { motion } from "framer-motion";
import { StockBadge } from "./StatusBadge";
import { formatCurrency, calculateMargin } from "../../utils/formatters";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import {
  Eye,
  PlusCircle,
  ArrowUpRight,
  MoreVertical,
  Download,
  Images,
  Layers,
  FileText,
  MessageCircle,
  Loader2
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger
} from "../ui/dropdown-menu";
import { useStore } from "../../store/useStore";
import {
  collectProductImages,
  downloadProductImage,
  downloadAllProductImages,
  downloadProductPDF,
  downloadProductPhotoPDF
} from "../../utils/exportUtils";
import {
  shareProductToWhatsApp,
  countDropshipVariants
} from "../../utils/whatsappShare";
import { productsService } from "../../services/productsService";
import { ProductImageDownloadModal } from "../products/ProductImageDownloadModal";
import { WhatsAppShareVariantModal } from "../products/WhatsAppShareVariantModal";
const ProductCard = React.memo(({
  product,
  viewMode = "grid",
  onViewDetails,
  onCreateOrder,
  selectionMode = false,
  selected = false,
  onToggleSelect
}) => {
  const [isImageModalOpen, setIsImageModalOpen] = useState(false);
  const [isSharingWhatsApp, setIsSharingWhatsApp] = useState(false);
  const [whatsAppShareProgress, setWhatsAppShareProgress] = useState(null);
  const [showWhatsAppShareModal, setShowWhatsAppShareModal] = useState(false);
  const addToast = useStore((state) => state.addToast);
  const dropshipPrice = Number(product.dropshipPrice || 0);
  const suggestedRetailPrice = Number(product.suggestedRetailPrice || 0);
  const categoryLabel =
    typeof product.category === "object" && product.category !== null
      ? product.category?.name || product.category?.slug || ""
      : product.category || "";
  const productImages = collectProductImages(product);
  const thumbnail = product.thumbnail || productImages[0] || null;
  const { profit, percentage } = calculateMargin(
    dropshipPrice,
    suggestedRetailPrice
  );
  const runWhatsAppShare = async (mode, shareOpts = {}) => {
    if (isSharingWhatsApp) return;
    setIsSharingWhatsApp(true);
    setWhatsAppShareProgress(null);
    try {
      addToast({
        type: "info",
        title: "Preparing WhatsApp Share",
        message:
          mode === "all"
            ? "Each SKU opens as its own message — tap Continue between variants."
            : "Loading catalog photos & details..."
      });
      const enriched = await productsService.enrichProductForExport(product);
      const primaryKey = String(
        enriched.variants?.[0]?.id ||
          enriched.variants?.[0]?.productCode ||
          enriched.variants?.[0]?.sku ||
          enriched.productCode ||
          enriched.sku ||
          ""
      );
      await shareProductToWhatsApp(enriched, {
        mode,
        selectedVariantKey: primaryKey,
        onToast: (toast) => addToast(toast),
        onProgress: (p) => setWhatsAppShareProgress(p),
        waitForContinue: shareOpts.waitForContinue
      });
      setShowWhatsAppShareModal(false);
    } catch (err) {
      addToast({
        type: "error",
        title: "Share Failed",
        message: err?.message || "Could not initiate WhatsApp share."
      });
    } finally {
      setIsSharingWhatsApp(false);
      setWhatsAppShareProgress(null);
    }
  };

  const handleShareWhatsApp = (e) => {
    if (e) e.stopPropagation();
    if (isSharingWhatsApp) return;
    if (countDropshipVariants(product) > 1) {
      setShowWhatsAppShareModal(true);
      return;
    }
    runWhatsAppShare("selected");
  };
  const handleDownloadPDF = async (e) => {
    if (e) e.stopPropagation();
    try {
      addToast({
        type: "info",
        title: "Generating Catalogue PDF",
        message: `Loading ${product.sku} images & specs from catalog API...`
      });
      const enriched = await productsService.enrichProductForExport(product);
      const ok = await downloadProductPDF(enriched, { includePrice: false });
      if (ok) {
        const variantN = Array.isArray(enriched.variants)
          ? enriched.variants.filter((v) => Number(v?.dropshipPrice) > 0).length
          : 0;
        addToast({
          type: "success",
          title: "PDF Downloaded",
          message:
            variantN > 1
              ? `${product.sku} catalogue saved with ${variantN} variants.`
              : `${product.sku} catalogue PDF saved (${collectProductImages(enriched).length} images).`
        });
      } else {
        addToast({
          type: "error",
          title: "PDF Generation Failed",
          message: "Could not generate product PDF."
        });
      }
    } catch {
      addToast({
        type: "error",
        title: "PDF Generation Failed",
        message: "Network error while generating product PDF."
      });
    }
  };
  const handleDownloadPhotoPDF = async (e) => {
    if (e) e.stopPropagation();
    try {
      addToast({
        type: "info",
        title: "Generating Photo Catalogue",
        message: `Loading ${product.sku || "product"} images from catalog API...`
      });
      const enriched = await productsService.enrichProductForExport(product);
      const ok = await downloadProductPhotoPDF(enriched);
      if (ok) {
        const variantN = Array.isArray(enriched.variants)
          ? enriched.variants.filter((v) => Number(v?.dropshipPrice) > 0).length
          : 0;
        addToast({
          type: "success",
          title: "Photo Catalogue Downloaded",
          message:
            variantN > 1
              ? `${enriched.sku || product.sku || "product"} photo catalogue saved with ${variantN} variants.`
              : `${enriched.sku || product.sku || "product"} photo PDF saved (${collectProductImages(enriched).length} images).`
        });
      } else {
        addToast({
          type: "error",
          title: "Photo PDF Failed",
          message: "Could not generate photo catalogue PDF."
        });
      }
    } catch {
      addToast({
        type: "error",
        title: "Photo PDF Failed",
        message: "Network error while generating photo catalogue PDF."
      });
    }
  };
  const handleDownloadMainImage = async (e) => {
    if (e) e.stopPropagation();
    try {
      addToast({
        type: "info",
        title: "Downloading Image",
        message: `Saving ${product.sku} primary image...`
      });
      const ok = await downloadProductImage(
        productImages[0],
        `${product.sku}_main`,
        thumbnail
      );
      if (ok) {
        addToast({
          type: "success",
          title: "Image Downloaded",
          message: `${product.sku} main image saved to your downloads.`
        });
      } else {
        addToast({
          type: "error",
          title: "Download Failed",
          message: "Could not download product image."
        });
      }
    } catch {
      addToast({
        type: "error",
        title: "Download Failed",
        message: "Network error while downloading image."
      });
    }
  };
  const handleDownloadAllImages = async (e) => {
    if (e) e.stopPropagation();
    try {
      addToast({
        type: "info",
        title: "Downloading All Images",
        message: `Starting download of ${productImages.length} images...`
      });
      const count = await downloadAllProductImages(product);
      if (count > 0) {
        addToast({
          type: "success",
          title: "All Images Downloaded",
          message: `Saved ${count} images for ${product.sku}.`
        });
      } else {
        addToast({
          type: "error",
          title: "Download Failed",
          message: "Could not download product images."
        });
      }
    } catch {
      addToast({
        type: "error",
        title: "Download Failed",
        message: "Network error while downloading images."
      });
    }
  };
  if (viewMode === "list") {
    const listDownloadMenu = (
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="outline"
            size="sm"
            title="Download options"
            className="h-9 w-9 p-0 rounded-xl shrink-0"
            onClick={(e) => e.stopPropagation()}
          >
            <MoreVertical className="w-4 h-4 text-slate-600" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-64 p-1.5 z-50 shadow-soft-lg">
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadMainImage(e);
            }}
            className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-slate-100"
          >
            <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <Download className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs text-slate-900">Download One Image</p>
              <p className="text-[10px] text-slate-400">Save primary main photo</p>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              setIsImageModalOpen(true);
            }}
            className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-brand-50/60"
          >
            <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
              <Images className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs text-slate-900">Download Selected Images</p>
              <p className="text-[10px] text-slate-400">
                Select & pick specific photos ({productImages.length})
              </p>
            </div>
          </DropdownMenuItem>
          {productImages.length > 1 ? (
            <DropdownMenuItem
              onClick={(e) => {
                e.stopPropagation();
                handleDownloadAllImages(e);
              }}
              className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-emerald-50/60"
            >
              <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-xs text-slate-900">Download All Images</p>
                <p className="text-[10px] text-slate-400">
                  Save all {productImages.length} gallery photos
                </p>
              </div>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadPDF(e);
            }}
            className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-brand-50/60 border-t border-slate-100 mt-1 pt-2"
          >
            <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs text-slate-900">Download Product PDF</p>
              <p className="text-[10px] text-slate-400">Photo & specs sheet (no prices)</p>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              handleDownloadPhotoPDF(e);
            }}
            className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-amber-50/60"
          >
            <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Images className="w-4 h-4" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs text-slate-900">Download Photo Catalogue PDF</p>
              <p className="text-[10px] text-slate-400">Name, product code & images only</p>
            </div>
          </DropdownMenuItem>
          <DropdownMenuItem
            onClick={(e) => {
              e.stopPropagation();
              handleShareWhatsApp(e);
            }}
            disabled={isSharingWhatsApp}
            className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-emerald-50/70 border-t border-slate-100 mt-1 pt-2"
          >
            <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              {isSharingWhatsApp ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <MessageCircle className="w-4 h-4" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-semibold text-xs text-slate-900">Share to WhatsApp</p>
              <p className="text-[10px] text-slate-400">Send photo & customer description</p>
            </div>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );

    return <>
        <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      className={`group bg-white border rounded-2xl p-3 sm:p-4 shadow-soft hover:shadow-soft-lg transition-shadow min-w-0 ${
        selected
          ? "border-brand-500 ring-2 ring-brand-500/15"
          : "border-slate-200/80"
      }`}
    >
          <div className="flex gap-3 min-w-0">
            {selectionMode ? (
              <label
                className="shrink-0 flex items-start pt-1 cursor-pointer"
                onClick={(e) => e.stopPropagation()}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => onToggleSelect?.(product)}
                  className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  aria-label={`Select ${product.name || "product"}`}
                />
              </label>
            ) : null}

            <div className="relative w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-slate-100 shrink-0">
              {thumbnail ? (
                <img
                  src={thumbnail}
                  alt={product.name || "Product"}
                  className="w-full h-full object-cover"
                  loading="lazy"
                  onError={(e) => {
                    e.target.style.display = "none";
                  }}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-400 font-medium">
                  No image
                </div>
              )}
            </div>

            <div className="min-w-0 flex-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-500 font-mono truncate">
                    {product.sku || product.productCode || "—"}
                    {categoryLabel ? (
                      <span className="text-slate-300"> · </span>
                    ) : null}
                    {categoryLabel ? (
                      <span className="text-brand-600 font-semibold capitalize">
                        {categoryLabel}
                      </span>
                    ) : null}
                  </p>
                  <h4
                    onClick={() => onViewDetails(product)}
                    className="text-sm sm:text-base font-semibold text-slate-900 line-clamp-2 leading-snug cursor-pointer hover:text-brand-600 transition-colors mt-0.5"
                  >
                    {product.name || "Product"}
                  </h4>
                </div>
                <div className="shrink-0 sm:hidden">{listDownloadMenu}</div>
              </div>
              <div className="mt-1.5">
                <StockBadge
                  status={product.stockStatus || "out_of_stock"}
                  count={product.stock}
                />
              </div>
            </div>
          </div>

          <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
            <div className="rounded-xl bg-slate-50 border border-slate-100 px-3 py-2.5 min-w-0 sm:min-w-[160px]">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    Dropship
                  </p>
                  <p className="text-base font-bold text-brand-600 tabular-nums">
                    {formatCurrency(dropshipPrice)}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[10px] text-slate-400">MSRP</p>
                  <p className="text-xs text-slate-500 line-through tabular-nums">
                    {formatCurrency(suggestedRetailPrice)}
                  </p>
                </div>
              </div>
              <p className="text-[11px] text-emerald-600 font-semibold mt-1">
                Margin +{formatCurrency(profit)} ({percentage}%)
              </p>
            </div>

            {/* Mobile actions — never overflow */}
            <div className="grid grid-cols-2 gap-2 sm:hidden">
              <Button
                size="sm"
                onClick={() => onCreateOrder(product)}
                disabled={product.stockStatus === "out_of_stock"}
                className="col-span-2 h-9 rounded-xl text-xs font-semibold gap-1.5"
              >
                <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                Create Order
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => onViewDetails(product)}
                className="h-9 rounded-xl text-xs font-semibold gap-1"
              >
                <Eye className="w-3.5 h-3.5 shrink-0 text-slate-400" />
                Details
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleShareWhatsApp}
                disabled={isSharingWhatsApp}
                className="h-9 rounded-xl text-xs font-semibold gap-1 text-emerald-700 border-emerald-200 hover:bg-emerald-50"
              >
                {isSharingWhatsApp ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
                ) : (
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                Share
              </Button>
            </div>

            {/* Desktop actions */}
            <div className="hidden sm:flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={() => onViewDetails(product)}
                title="View details"
                className="h-9 w-9 p-0 rounded-xl"
              >
                <Eye className="w-4 h-4" />
              </Button>
              {listDownloadMenu}
              <Button
                variant="outline"
                size="sm"
                onClick={handleShareWhatsApp}
                disabled={isSharingWhatsApp}
                title="Share to WhatsApp"
                className="rounded-xl text-xs font-semibold text-emerald-600 border-emerald-200 hover:bg-emerald-50 gap-1"
              >
                {isSharingWhatsApp ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <MessageCircle className="w-3.5 h-3.5" />
                )}
                <span>Share</span>
              </Button>
              <Button
                size="sm"
                onClick={() => onCreateOrder(product)}
                disabled={product.stockStatus === "out_of_stock"}
                className="rounded-xl shadow-soft gap-1"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Create Order</span>
              </Button>
            </div>
          </div>
        </motion.div>

        <ProductImageDownloadModal
      product={product}
      isOpen={isImageModalOpen}
      onClose={() => setIsImageModalOpen(false)}
    />
        <WhatsAppShareVariantModal
          isOpen={showWhatsAppShareModal}
          onClose={() => !isSharingWhatsApp && setShowWhatsAppShareModal(false)}
          product={product}
          selectedVariantKey={String(
            product.variants?.[0]?.id ||
              product.variants?.[0]?.productCode ||
              product.variants?.[0]?.sku ||
              product.productCode ||
              product.sku ||
              ""
          )}
          isSharing={isSharingWhatsApp}
          progress={whatsAppShareProgress}
          onConfirm={runWhatsAppShare}
        />
      </>;
  }
  return <>
      <motion.div
    initial={{ opacity: 0, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    whileHover={{ y: -4 }}
    transition={{ duration: 0.18, ease: "easeOut" }}
    className={`group bg-white border rounded-2xl overflow-hidden shadow-soft hover:shadow-soft-lg flex flex-col justify-between h-full min-w-0 ${
      selected
        ? "border-brand-500 ring-2 ring-brand-500/15"
        : "border-slate-200/80"
    }`}
  >
        <div>
          {
    /* Image Container with zoom */
  }
          <div
    onClick={() => {
      if (selectionMode) {
        onToggleSelect?.(product);
        return;
      }
      onViewDetails(product);
    }}
    className="relative aspect-[4/3] overflow-hidden bg-slate-100 cursor-pointer"
  >
            {thumbnail ? (
              <img
                src={thumbnail}
                alt={product.name || "Product"}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-108"
                loading="lazy"
                onError={(e) => {
                  e.target.style.display = "none";
                }}
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-xs text-slate-400 font-medium">
                No image
              </div>
            )}

            {selectionMode ? (
              <div
                className={`pointer-events-none absolute inset-0 z-[15] transition-colors ${
                  selected ? "bg-brand-600/15 ring-2 ring-inset ring-brand-600" : "bg-black/0"
                }`}
              />
            ) : null}

            {
    /* Top Left: Stock Status Badge */
  }
            <div className="absolute top-3 left-3 z-20">
              <StockBadge
                status={product.stockStatus || "out_of_stock"}
                count={product.stock}
              />
            </div>

            {selectionMode ? (
              <label
                className={`absolute bottom-3 left-3 z-30 flex h-8 w-8 items-center justify-center rounded-xl border shadow-md cursor-pointer transition-colors ${
                  selected
                    ? "bg-brand-600 border-brand-600 text-white"
                    : "bg-white/95 border-slate-200 text-slate-500 hover:border-brand-400"
                }`}
                onClick={(e) => e.stopPropagation()}
              >
                <input
                  type="checkbox"
                  checked={selected}
                  onChange={() => onToggleSelect?.(product)}
                  className="sr-only"
                  aria-label={`Select ${product.name || "product"}`}
                />
                <span
                  className={`flex h-4 w-4 items-center justify-center rounded-[4px] border-2 ${
                    selected
                      ? "border-white bg-white"
                      : "border-slate-400 bg-transparent"
                  }`}
                  aria-hidden
                >
                  {selected ? (
                    <svg viewBox="0 0 12 12" className="h-3 w-3 text-brand-600" fill="none">
                      <path
                        d="M2.5 6.2L4.8 8.5L9.5 3.5"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : null}
                </span>
              </label>
            ) : null}

            {
    /* Top Right: Three Dots Action Menu */
  }
            <div
    className="absolute top-3 right-3 z-20"
    onClick={(e) => e.stopPropagation()}
  >
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button
    type="button"
    onClick={(e) => e.stopPropagation()}
    className="w-7 h-7 rounded-lg bg-white/95 text-slate-700 hover:text-brand-600 hover:bg-white shadow-xs backdrop-blur-md flex items-center justify-center transition-all border border-black/5 cursor-pointer"
    title="Download options"
  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-64 p-1.5 z-50 shadow-soft-lg">

                  {
    /* Option 1: Download One Image */
  }
                  <DropdownMenuItem
    onClick={(e) => {
      e.stopPropagation();
      handleDownloadMainImage(e);
    }}
    className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-slate-100"
  >
                    <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
                      <Download className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-xs text-slate-900">
                        Download One Image
                      </p>
                      <p className="text-[10px] text-slate-400">Save primary main photo</p>
                    </div>
                  </DropdownMenuItem>

                  {
    /* Option 2: Download Selected Images */
  }
                  <DropdownMenuItem
    onClick={(e) => {
      e.stopPropagation();
      setIsImageModalOpen(true);
    }}
    className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-brand-50/60"
  >
                    <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                      <Images className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-xs text-slate-900">
                        Download Selected Images
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Select & pick specific photos ({productImages.length})
                      </p>
                    </div>
                  </DropdownMenuItem>

                  {
    /* Option 3: Download All (if more than 1) */
  }
                  {productImages.length > 1 && <DropdownMenuItem
    onClick={(e) => {
      e.stopPropagation();
      handleDownloadAllImages(e);
    }}
    className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-emerald-50/60"
  >
                      <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-xs text-slate-900">
                          Download All Images
                        </p>
                        <p className="text-[10px] text-slate-400">
                          Save all {productImages.length} gallery photos
                        </p>
                      </div>
                    </DropdownMenuItem>}

                  {
    /* Option: Download Product PDF (Details & Image, No Prices) */
  }
                  <DropdownMenuItem
    onClick={(e) => {
      e.stopPropagation();
      handleDownloadPDF(e);
    }}
    className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-brand-50/60 border-t border-slate-100 mt-1 pt-2"
  >
                    <div className="w-7 h-7 rounded-lg bg-brand-50 text-brand-600 flex items-center justify-center shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-xs text-slate-900">
                        Download Product PDF
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Photo & specs sheet (no prices)
                      </p>
                    </div>
                  </DropdownMenuItem>

                  <DropdownMenuItem
    onClick={(e) => {
      e.stopPropagation();
      handleDownloadPhotoPDF(e);
    }}
    className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-amber-50/60"
  >
                    <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                      <Images className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-xs text-slate-900">
                        Download Photo Catalogue PDF
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Name, product code & images only
                      </p>
                    </div>
                  </DropdownMenuItem>

                  {
    /* Option: Share to WhatsApp (Photo + Details, No Prices) */
  }
                  <DropdownMenuItem
    onClick={(e) => {
      e.stopPropagation();
      handleShareWhatsApp(e);
    }}
    disabled={isSharingWhatsApp}
    className="flex items-center gap-2.5 py-2 cursor-pointer rounded-xl hover:bg-emerald-50/70 border-t border-slate-100 mt-1 pt-2"
  >
                    <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                      {isSharingWhatsApp ? <Loader2 className="w-4 h-4 animate-spin" /> : <MessageCircle className="w-4 h-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-xs text-slate-900 flex items-center gap-1.5">
                        <span>Share to WhatsApp</span>
                        <span className="text-[9px] font-bold px-1 py-0.2 rounded bg-emerald-100 text-emerald-700">
                          Image + Specs
                        </span>
                      </p>
                      <p className="text-[10px] text-slate-400">
                        Send photo & customer description
                      </p>
                    </div>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            {
    /* Subtle hover quick view indicator */
  }
            <div className="absolute inset-0 bg-slate-900/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-white/95 text-xs font-semibold text-slate-800 backdrop-blur shadow-md transform translate-y-2 group-hover:translate-y-0 transition-transform">
                <Eye className="w-3.5 h-3.5 text-brand-600" />
                Quick Preview
              </span>
            </div>
          </div>

          {
    /* Content */
  }
          <div className="p-3.5 sm:p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-2 min-w-0">
              <Badge
                variant="secondary"
                title={categoryLabel}
                className="font-semibold text-[10px] tracking-wider uppercase px-2 py-0.5 rounded-md bg-brand-50 text-brand-700 border border-brand-200/50 truncate max-w-[55%]"
              >
                {categoryLabel}
              </Badge>
              <span
                className="text-[11px] text-slate-500 font-mono shrink-0 truncate max-w-[45%] text-right"
                title={product.sku || product.productCode || ""}
              >
                {product.sku || product.productCode || "—"}
              </span>
            </div>

            <div className="min-w-0">
              <h3
                onClick={() => onViewDetails(product)}
                className="text-[15px] sm:text-base font-semibold text-slate-900 line-clamp-2 leading-snug hover:text-brand-600 transition-colors cursor-pointer"
                title={product.name}
              >
                {product.name || "Untitled Product"}
              </h3>
              {Number(product.variantCount) > 1 ? (
                <p className="text-[11px] text-brand-600 font-medium mt-1">
                  {product.variantCount} dropship variants
                </p>
              ) : null}
              {product.description ? (
                <p className="text-xs text-slate-500 line-clamp-2 mt-1.5 leading-relaxed hidden sm:block">
                  {product.description}
                </p>
              ) : null}
            </div>

            {
    /* Pricing Highlight */
  }
            <div className="bg-slate-50 rounded-xl p-3 border border-slate-100">
              <div className="flex items-end justify-between gap-3 min-w-0">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                    Dropship
                  </span>
                  <div className="text-base sm:text-lg font-semibold text-brand-600 tabular-nums truncate">
                    {formatCurrency(dropshipPrice)}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="text-[10px] text-slate-400 uppercase font-semibold tracking-wider">
                    MSRP
                  </span>
                  <div className="text-xs font-medium text-slate-500 line-through tabular-nums">
                    {formatCurrency(suggestedRetailPrice)}
                  </div>
                </div>
              </div>

              <div className="mt-2 pt-2 border-t border-slate-200/60 flex items-center justify-between gap-2 text-xs min-w-0">
                <span className="text-slate-500 flex items-center gap-1 font-medium shrink-0">
                  <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
                  Margin
                </span>
                <span className="font-bold text-emerald-600 tabular-nums truncate text-right">
                  +{formatCurrency(profit)}
                  <span className="text-emerald-600/80 font-semibold">
                    {" "}
                    ({percentage}%)
                  </span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {
    /* Actions: Order primary full-width; Details + Share never clip on narrow cards */
  }
        <div className="px-3.5 pb-3.5 sm:px-4 sm:pb-4 pt-0 grid grid-cols-2 gap-2">
          <Button
            size="sm"
            onClick={() => onCreateOrder(product)}
            disabled={product.stockStatus === "out_of_stock"}
            className="col-span-2 h-9 rounded-xl text-xs font-semibold gap-1.5"
          >
            <PlusCircle className="w-3.5 h-3.5 shrink-0" />
            <span>Create Order</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => onViewDetails(product)}
            className="h-9 rounded-xl text-xs font-semibold gap-1 min-w-0"
          >
            <Eye className="w-3.5 h-3.5 shrink-0 text-slate-400" />
            <span className="truncate">Details</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleShareWhatsApp}
            disabled={isSharingWhatsApp}
            title="Share Product with Photo & Specs to WhatsApp"
            className="h-9 rounded-xl text-xs font-semibold gap-1 min-w-0 text-emerald-700 border-emerald-200 hover:bg-emerald-50 hover:border-emerald-300"
          >
            {isSharingWhatsApp ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <MessageCircle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate">Share</span>
          </Button>
        </div>
      </motion.div>

      <ProductImageDownloadModal
    product={product}
    isOpen={isImageModalOpen}
    onClose={() => setIsImageModalOpen(false)}
  />
      <WhatsAppShareVariantModal
        isOpen={showWhatsAppShareModal}
        onClose={() => !isSharingWhatsApp && setShowWhatsAppShareModal(false)}
        product={product}
        selectedVariantKey={String(
          product.variants?.[0]?.id ||
            product.variants?.[0]?.productCode ||
            product.variants?.[0]?.sku ||
            product.productCode ||
            product.sku ||
            ""
        )}
        isSharing={isSharingWhatsApp}
        progress={whatsAppShareProgress}
        onConfirm={runWhatsAppShare}
      />
    </>;
});
export {
  ProductCard
};
