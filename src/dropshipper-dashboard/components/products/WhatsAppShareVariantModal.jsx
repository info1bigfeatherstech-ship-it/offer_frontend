import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, X, Layers, Tag, Loader2, ArrowRight } from "lucide-react";
import { Button } from "../ui/button";
import { listDropshipVariants } from "../../utils/whatsappShare";

/**
 * Choose WhatsApp share scope for multi-variant catalog products.
 * mode: "selected" | "all"
 * "all" = one message per SKU; between SKUs user must tap Continue (fresh gesture).
 *
 * onConfirm(mode, { waitForContinue })
 */
const WhatsAppShareVariantModal = ({
  isOpen,
  onClose,
  product,
  selectedVariantKey = "",
  isSharing = false,
  progress = null,
  onConfirm
}) => {
  const variants = useMemo(() => listDropshipVariants(product), [product]);
  const [mode, setMode] = useState("selected");
  const continueResolverRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode("selected");
    // Resolve any pending waiter as stopped if modal remounts/opens fresh
    if (continueResolverRef.current) {
      continueResolverRef.current(false);
      continueResolverRef.current = null;
    }
  }, [isOpen, product?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !isSharing) onClose?.();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, isSharing, onClose]);

  // Cleanup pending continue promise on unmount / close
  useEffect(() => {
    return () => {
      if (continueResolverRef.current) {
        continueResolverRef.current(false);
        continueResolverRef.current = null;
      }
    };
  }, []);

  if (!isOpen || !product) return null;

  const selected =
    variants.find(
      (v) =>
        String(v.id || v.productCode || v.sku) === String(selectedVariantKey)
    ) || variants[0];
  const selectedLabel = selected
    ? [selected.sku || selected.productCode, formatAttrs(selected)]
        .filter(Boolean)
        .join(" · ")
    : "Current variant";

  const awaitingContinue = progress?.status === "awaiting_continue";
  const isBusySharing = isSharing && progress?.status === "sharing";

  const waitForContinue = () =>
    new Promise((resolve) => {
      continueResolverRef.current = (value) => {
        continueResolverRef.current = null;
        resolve(Boolean(value));
      };
    });

  const handleConfirm = () => {
    if (isSharing) return;
    onConfirm?.(mode, { waitForContinue });
  };

  const handleContinue = () => {
    if (continueResolverRef.current) {
      continueResolverRef.current(true);
    }
  };

  const handleStopSeries = () => {
    if (continueResolverRef.current) {
      continueResolverRef.current(false);
    }
  };

  const progressLabel = (() => {
    if (!isSharing || !progress?.total) return null;
    if (progress.status === "awaiting_continue") {
      return `Shared ${progress.current} of ${progress.total}${
        progress.justShared ? ` · ${progress.justShared}` : ""
      }. Continue for ${progress.nextVariantCode || "next SKU"}.`;
    }
    if (progress.status === "sharing") {
      return `Sharing ${progress.current} of ${progress.total}${
        progress.variantCode ? ` · ${progress.variantCode}` : ""
      }…`;
    }
    if (progress.status === "complete") {
      return `Done · ${progress.total} variants`;
    }
    return null;
  })();

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="wa-share-variant-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        aria-label="Close"
        disabled={isSharing}
        onClick={() => {
          if (isSharing) return;
          onClose?.();
        }}
      />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-slate-100">
          <div>
            <div className="inline-flex items-center gap-1.5 text-emerald-700 text-[11px] font-semibold uppercase tracking-wide mb-1">
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp share
            </div>
            <h2
              id="wa-share-variant-title"
              className="text-base font-bold text-slate-900 leading-snug"
            >
              {awaitingContinue
                ? "Continue to next variant?"
                : "Which variants should we share?"}
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              {product.name || product.title || "Product"} · {variants.length}{" "}
              dropship SKUs
            </p>
          </div>
          <button
            type="button"
            disabled={isSharing && !awaitingContinue}
            onClick={() => {
              if (awaitingContinue) {
                handleStopSeries();
                return;
              }
              if (!isSharing) onClose?.();
            }}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3">
          {!isSharing ? (
            <>
              <ModeCard
                active={mode === "selected"}
                disabled={isSharing}
                onSelect={() => setMode("selected")}
                icon={<Tag className="w-4 h-4" />}
                title="This variant only"
                description={selectedLabel}
                hint="One WhatsApp message with this SKU’s specs & photos."
              />
              <ModeCard
                active={mode === "all"}
                disabled={isSharing}
                onSelect={() => setMode("all")}
                icon={<Layers className="w-4 h-4" />}
                title={`All ${variants.length} variants`}
                description="One message per SKU — tap Continue between each"
                hint="Browsers require a fresh tap before each share sheet, so mixed albums stay accurate."
              />
            </>
          ) : (
            <div className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 space-y-2">
              <p className="text-sm font-semibold text-slate-900">
                {awaitingContinue
                  ? "Ready for the next SKU"
                  : "Share sheet in progress"}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {awaitingContinue
                  ? `Finish pasting/sending ${progress?.justShared || "the last variant"} in WhatsApp, then tap Continue so the browser allows the next share.`
                  : `Complete the WhatsApp share for ${progress?.variantCode || "this variant"}, then you’ll get a Continue button here.`}
              </p>
              {progress?.nextVariantCode && awaitingContinue ? (
                <p className="text-xs font-medium text-emerald-800">
                  Next up: {progress.nextVariantCode}
                </p>
              ) : null}
            </div>
          )}

          {progressLabel ? (
            <div className="rounded-xl bg-emerald-50 border border-emerald-100 px-3 py-2.5 text-xs text-emerald-800 font-medium flex items-center gap-2">
              {isBusySharing ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{progressLabel}</span>
            </div>
          ) : null}
        </div>

        <div className="px-4 pb-5 pt-1 flex gap-2">
          {awaitingContinue ? (
            <>
              <Button
                type="button"
                variant="outline"
                className="flex-1 rounded-xl"
                onClick={handleStopSeries}
              >
                Stop here
              </Button>
              <Button
                type="button"
                className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                onClick={handleContinue}
              >
                Continue
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                className="flex-1 rounded-xl"
                disabled={isSharing}
                onClick={() => onClose?.()}
              >
                Cancel
              </Button>
              <Button
                type="button"
                className="flex-1 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white"
                disabled={isSharing}
                onClick={handleConfirm}
              >
                {isSharing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                    Sharing…
                  </>
                ) : (
                  <>
                    <MessageCircle className="w-4 h-4 mr-1.5" />
                    Share
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};

function formatAttrs(variant) {
  const attrs = Array.isArray(variant?.attributes) ? variant.attributes : [];
  return attrs
    .filter((a) => a?.value != null && String(a.value).trim())
    .map((a) => String(a.value).trim())
    .join(" · ");
}

function ModeCard({
  active,
  disabled,
  onSelect,
  icon,
  title,
  description,
  hint
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={`w-full text-left rounded-xl border-2 p-3.5 transition-all disabled:opacity-60 ${
        active
          ? "border-emerald-600 bg-emerald-50/80 ring-2 ring-emerald-600/15"
          : "border-slate-200 hover:border-slate-300 bg-white"
      }`}
    >
      <div className="flex gap-3">
        <div
          className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center ${
            active
              ? "bg-emerald-600 text-white"
              : "bg-slate-100 text-slate-500"
          }`}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-bold text-slate-900">{title}</span>
            <span
              className={`w-4 h-4 rounded-full border-2 shrink-0 ${
                active
                  ? "border-emerald-600 bg-emerald-600 shadow-[inset_0_0_0_2px_white]"
                  : "border-slate-300"
              }`}
            />
          </div>
          <p className="text-xs font-medium text-slate-700 mt-0.5 truncate">
            {description}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 leading-snug">{hint}</p>
        </div>
      </div>
    </button>
  );
}

export { WhatsAppShareVariantModal };
export default WhatsAppShareVariantModal;
