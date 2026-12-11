import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X,
  FileText,
  Images,
  Layers,
  FolderOpen,
  CheckSquare,
  Loader2,
  Package
} from "lucide-react";
import { Button } from "../ui/button";
import { productsService } from "../../services/productsService";
import {
  exportCatalogueBundle,
  PRODUCTS_PER_PDF,
  productCategoryName
} from "../../utils/bulkCatalogueExport";

/**
 * Bulk catalogue export: Selected | Current category | All categories
 * × Full PDF | Photo PDF. Large sets auto-split into ZIP of PDF parts.
 */
const CatalogueExportModal = ({
  isOpen,
  onClose,
  products = [],
  selectedIds = [],
  selectedCategory = "all",
  /** When set (e.g. section "Export category"), forces category scope for that name. */
  forcedCategory = null,
  initialScope = null,
  listFilters = {},
  onToast
}) => {
  const [scope, setScope] = useState("selected");
  const [pdfType, setPdfType] = useState("full");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(null);
  const abortRef = useRef(null);

  const selectedCount = selectedIds.length;
  const categoryLabel =
    (forcedCategory && String(forcedCategory).trim()) ||
    (selectedCategory && selectedCategory !== "all" ? selectedCategory : null);

  const categoryCount = useMemo(() => {
    if (!categoryLabel) return 0;
    const lower = categoryLabel.toLowerCase();
    return products.filter(
      (p) => productCategoryName(p).toLowerCase() === lower
    ).length;
  }, [products, categoryLabel]);

  useEffect(() => {
    if (!isOpen) return;
    if (initialScope === "category" && categoryLabel) setScope("category");
    else if (initialScope === "all") setScope("all");
    else if (initialScope === "selected" && selectedCount > 0) setScope("selected");
    else if (forcedCategory && categoryLabel) setScope("category");
    else if (selectedCount > 0) setScope("selected");
    else if (categoryLabel) setScope("category");
    else setScope("all");
    setPdfType("full");
    setProgress(null);
    setBusy(false);
  }, [isOpen, selectedCount, categoryLabel, forcedCategory, initialScope]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape" && !busy) onClose?.();
    };
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, busy, onClose]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (!isOpen) return null;

  const resolveProductsForScope = async () => {
    if (scope === "selected") {
      const idSet = new Set(selectedIds.map(String));
      const list = products.filter((p) => idSet.has(String(p.id)));
      if (!list.length) {
        throw Object.assign(new Error("Select at least one product first."), {
          code: "EXPORT_EMPTY"
        });
      }
      return { list, categoryName: "" };
    }

    if (scope === "category") {
      if (!categoryLabel) {
        throw Object.assign(
          new Error("Choose a category chip/filter first, or use All categories."),
          { code: "EXPORT_EMPTY" }
        );
      }
      // Prefer full catalog fetch for this category so Load More / page limit
      // does not silently drop products.
      const list = await productsService.getAllCatalogProducts(
        {
          ...listFilters,
          category: categoryLabel,
          limit: 100
        },
        {
          signal: abortRef.current?.signal,
          onPage: ({ page, totalPages, loaded }) => {
            setProgress({
              message: `Fetching ${categoryLabel}: page ${page}/${totalPages || "?"} (${loaded} loaded)`
            });
          }
        }
      );
      if (!list.length) {
        throw Object.assign(
          new Error(`No products found in “${categoryLabel}”.`),
          { code: "EXPORT_EMPTY" }
        );
      }
      return { list, categoryName: categoryLabel };
    }

    // all categories — ignore current category filter; keep search/stock/sort
    const list = await productsService.getAllCatalogProducts(
      {
        ...listFilters,
        category: "all",
        limit: 100
      },
      {
        signal: abortRef.current?.signal,
        onPage: ({ page, totalPages, loaded }) => {
          setProgress({
            message: `Fetching catalog: page ${page}/${totalPages || "?"} (${loaded} loaded)`
          });
        }
      }
    );
    if (!list.length) {
      throw Object.assign(new Error("Catalog is empty."), {
        code: "EXPORT_EMPTY"
      });
    }
    return { list, categoryName: "" };
  };

  const handleStart = async () => {
    if (busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setProgress({ message: "Starting export…" });

    try {
      const { list, categoryName } = await resolveProductsForScope();

      onToast?.({
        type: "info",
        title: "Building catalogue",
        message:
          list.length > PRODUCTS_PER_PDF || scope === "all"
            ? `${list.length} products — large sets download as a ZIP of PDF parts (max ${PRODUCTS_PER_PDF}/file).`
            : `${list.length} products — preparing PDF…`
      });

      const result = await exportCatalogueBundle({
        scope,
        pdfType,
        products: list,
        categoryName,
        enrichProduct: (p) => productsService.enrichProductForExport(p),
        signal: controller.signal,
        onProgress: (p) => setProgress(p)
      });

      onToast?.({
        type: "success",
        title: result.mode === "zip" ? "ZIP downloaded" : "PDF downloaded",
        message:
          result.mode === "zip"
            ? `${result.filename} · ${result.fileCount} PDF parts · ${result.productCount} products`
            : `${result.filename} · ${result.productCount} products`
      });
      onClose?.();
    } catch (err) {
      if (err?.code === "EXPORT_CANCELLED") {
        onToast?.({
          type: "info",
          title: "Export cancelled",
          message: "Catalogue download was stopped."
        });
      } else {
        onToast?.({
          type: "error",
          title: "Export failed",
          message: err?.message || "Could not build catalogue."
        });
      }
    } finally {
      setBusy(false);
      setProgress(null);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    if (busy) {
      abortRef.current?.abort();
      return;
    }
    onClose?.();
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="catalogue-export-title"
    >
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        aria-label="Close"
        disabled={busy}
        onClick={() => {
          if (!busy) onClose?.();
        }}
      />
      <div className="relative w-full sm:max-w-lg bg-white rounded-t-2xl sm:rounded-2xl shadow-xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-start justify-between gap-3 px-5 pt-5 pb-3 border-b border-slate-100 shrink-0">
          <div>
            <div className="inline-flex items-center gap-1.5 text-brand-700 text-[11px] font-semibold uppercase tracking-wide mb-1">
              <Package className="w-3.5 h-3.5" />
              Bulk catalogue
            </div>
            <h2
              id="catalogue-export-title"
              className="text-base font-bold text-slate-900 leading-snug"
            >
              Download catalogue PDF
            </h2>
            <p className="text-xs text-slate-500 mt-1 leading-relaxed">
              Full or photo catalogues. Variants included. Large sets → ZIP of
              PDF parts (max {PRODUCTS_PER_PDF} products each).
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={handleCancel}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-50"
            aria-label="Close dialog"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-4 overflow-y-auto">
          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
              Scope
            </p>
            <div className="space-y-2">
              <ScopeCard
                active={scope === "selected"}
                disabled={busy || selectedCount === 0}
                onSelect={() => setScope("selected")}
                icon={<CheckSquare className="w-4 h-4" />}
                title="Selected products"
                description={
                  selectedCount > 0
                    ? `${selectedCount} selected on this page`
                    : "Select products with checkboxes first"
                }
              />
              <ScopeCard
                active={scope === "category"}
                disabled={busy || !categoryLabel}
                onSelect={() => setScope("category")}
                icon={<FolderOpen className="w-4 h-4" />}
                title={forcedCategory ? "This category" : "Current category"}
                description={
                  categoryLabel
                    ? `${categoryLabel} · all products in this category (20 / 400 / any count — auto ZIP if large). ${categoryCount ? `${categoryCount}+ loaded locally.` : ""}`
                    : "Use “Export category” on a section, or pick a category filter first"
                }
              />
              <ScopeCard
                active={scope === "all"}
                disabled={busy}
                onSelect={() => setScope("all")}
                icon={<Layers className="w-4 h-4" />}
                title="All categories"
                description="Entire catalog → ZIP with a folder per category"
              />
            </div>
          </div>

          <div>
            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mb-2">
              PDF type
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <ScopeCard
                active={pdfType === "full"}
                disabled={busy}
                onSelect={() => setPdfType("full")}
                icon={<FileText className="w-4 h-4" />}
                title="Full catalogue"
                description="Content, specs & images"
              />
              <ScopeCard
                active={pdfType === "photo"}
                disabled={busy}
                onSelect={() => setPdfType("photo")}
                icon={<Images className="w-4 h-4" />}
                title="Photo catalogue"
                description="Name, product code & images"
              />
            </div>
          </div>

          {progress ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2.5 text-xs text-slate-700 flex items-start gap-2">
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0 mt-0.5 text-brand-600" />
              <span className="leading-relaxed">{progress.message}</span>
            </div>
          ) : null}
        </div>

        <div className="px-4 pb-5 pt-1 flex gap-2 border-t border-slate-100 shrink-0">
          <Button
            type="button"
            variant="outline"
            className="flex-1 rounded-xl"
            onClick={handleCancel}
          >
            {busy ? "Stop" : "Cancel"}
          </Button>
          <Button
            type="button"
            className="flex-1 rounded-xl bg-brand-600 hover:bg-brand-700 text-white"
            disabled={
              busy ||
              (scope === "selected" && selectedCount === 0) ||
              (scope === "category" && !categoryLabel)
            }
            onClick={handleStart}
          >
            {busy ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin mr-1.5" />
                Building…
              </>
            ) : (
              "Download"
            )}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
};

function ScopeCard({ active, disabled, onSelect, icon, title, description }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onSelect}
      className={`w-full text-left rounded-xl border-2 p-3 transition-all disabled:opacity-45 ${
        active
          ? "border-brand-600 bg-brand-50/80 ring-2 ring-brand-600/15"
          : "border-slate-200 hover:border-slate-300 bg-white"
      }`}
    >
      <div className="flex gap-3">
        <div
          className={`shrink-0 w-9 h-9 rounded-lg flex items-center justify-center ${
            active
              ? "bg-brand-600 text-white"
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
                  ? "border-brand-600 bg-brand-600 shadow-[inset_0_0_0_2px_white]"
                  : "border-slate-300"
              }`}
            />
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
            {description}
          </p>
        </div>
      </div>
    </button>
  );
}

export { CatalogueExportModal };
export default CatalogueExportModal;
