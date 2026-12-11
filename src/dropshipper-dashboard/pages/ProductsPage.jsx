import { useState, useEffect, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { productsService } from "../services/productsService";
import { ProductCard } from "../components/common/ProductCard";
import { ProductCardSkeleton } from "../components/common/Skeletons";
import { EmptyState } from "../components/common/EmptyState";
import { CatalogueExportModal } from "../components/products/CatalogueExportModal";
import { useStore } from "../store/useStore";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Badge } from "../components/ui/badge";
import { Card } from "../components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from "../components/ui/select";
import {
  Search,
  LayoutGrid,
  List,
  PackageSearch,
  FileDown,
  CheckSquare
} from "lucide-react";

const PAGE_SIZE = 8;
const CATALOG_FETCH_LIMIT = 100;

function productCategoryName(product) {
  if (!product) return "Uncategorized";
  if (typeof product.category === "object" && product.category !== null) {
    return String(product.category?.name || product.category?.slug || "").trim() || "Uncategorized";
  }
  const name = String(product.category || "").trim();
  return name || "Uncategorized";
}

function mergeCategoryList(existing, incoming) {
  const next = new Set();
  for (const c of existing || []) {
    const v = String(c || "").trim();
    if (v && v.toLowerCase() !== "all") next.add(v);
  }
  for (const c of incoming || []) {
    const v = String(c || "").trim();
    if (v && v.toLowerCase() !== "all") next.add(v);
  }
  return ["all", ...Array.from(next)];
}

const ProductsPage = () => {
  const navigate = useNavigate();
  const { setSelectedProductForCreate, setActiveOrderTab, addToast } = useStore();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  /** Stable full list — never shrink when a single category is selected. */
  const [categories, setCategories] = useState(["all"]);
  const [sortBy, setSortBy] = useState("newest");
  const [stockFilter, setStockFilter] = useState("all");
  const [viewMode, setViewMode] = useState("grid");
  /** Per-category visible count for Load More */
  const [visibleByCategory, setVisibleByCategory] = useState({});
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [showCatalogueExport, setShowCatalogueExport] = useState(false);
  const [exportForcedCategory, setExportForcedCategory] = useState(null);
  const [exportInitialScope, setExportInitialScope] = useState(null);

  // Load category names once (and keep them even when filters change)
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const cats = await productsService.getCategories();
        if (!cancelled) {
          setCategories((prev) => mergeCategoryList(prev, cats));
        }
      } catch {
        /* keep current list */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    const loadData = async () => {
      setLoading(true);
      try {
        // Always fetch the full filtered catalog (no category shrink on the request
        // when browsing "all"). Single-category selection filters client-side from
        // the same pool so other category chips/dropdown stay available.
        const prods = await productsService.getProducts({
          search,
          category: "all",
          sort: sortBy,
          stockStatus: stockFilter,
          limit: CATALOG_FETCH_LIMIT,
          page: 1
        });
        if (!isMounted) return;

        const prodCats = Array.from(
          new Set(prods.map((p) => productCategoryName(p)).filter((c) => c && c !== "Uncategorized"))
        );
        setCategories((prev) => mergeCategoryList(prev, prodCats));
        setProducts(Array.isArray(prods) ? prods : []);
        setVisibleByCategory({});
      } catch (err) {
        console.error("Failed to load products:", err);
        if (isMounted) setProducts([]);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    loadData();
    return () => {
      isMounted = false;
    };
  }, [search, sortBy, stockFilter]);

  const filteredProducts = useMemo(() => {
    if (selectedCategory === "all") return products;
    const lower = selectedCategory.toLowerCase();
    return products.filter((p) => productCategoryName(p).toLowerCase() === lower);
  }, [products, selectedCategory]);

  const categorySections = useMemo(() => {
    if (selectedCategory !== "all") {
      return [
        {
          name: selectedCategory,
          products: filteredProducts
        }
      ];
    }

    const map = new Map();
    for (const p of products) {
      const name = productCategoryName(p);
      if (!map.has(name)) map.set(name, []);
      map.get(name).push(p);
    }

    const orderedNames = [];
    for (const c of categories) {
      if (c === "all") continue;
      if (map.has(c)) orderedNames.push(c);
    }
    for (const name of map.keys()) {
      if (!orderedNames.includes(name)) orderedNames.push(name);
    }

    return orderedNames
      .map((name) => ({ name, products: map.get(name) || [] }))
      .filter((section) => section.products.length > 0);
  }, [products, filteredProducts, selectedCategory, categories]);

  const handleLoadMore = useCallback((categoryName) => {
    setVisibleByCategory((prev) => {
      const current = prev[categoryName] || PAGE_SIZE;
      return { ...prev, [categoryName]: current + PAGE_SIZE };
    });
  }, []);

  const handleCreateOrder = (product) => {
    setSelectedProductForCreate(product);
    setActiveOrderTab("create");
    navigate("/dropshipper/orders/create");
  };

  const handleResetFilters = () => {
    setSearch("");
    setSelectedCategory("all");
    setStockFilter("all");
    setSortBy("newest");
    setVisibleByCategory({});
  };

  const handleToggleSelect = useCallback((product) => {
    const id = String(product?.id || "");
    if (!id) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  }, []);

  const handleSelectVisible = useCallback(() => {
    const ids = filteredProducts.map((p) => String(p.id)).filter(Boolean);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
    setSelectionMode(true);
  }, [filteredProducts]);

  const handleClearSelection = useCallback(() => {
    setSelectedIds([]);
  }, []);

  const handleSelectCategoryProducts = useCallback((categoryProducts) => {
    const ids = (categoryProducts || []).map((p) => String(p.id)).filter(Boolean);
    if (!ids.length) return;
    setSelectionMode(true);
    setSelectedIds((prev) => Array.from(new Set([...prev, ...ids])));
  }, []);

  const openCatalogueExport = useCallback((opts = {}) => {
    setExportForcedCategory(opts.forcedCategory || null);
    setExportInitialScope(opts.initialScope || null);
    setShowCatalogueExport(true);
  }, []);

  const closeCatalogueExport = useCallback(() => {
    setShowCatalogueExport(false);
    setExportForcedCategory(null);
    setExportInitialScope(null);
  }, []);

  const totalVisible = filteredProducts.length;

  return (
    <div className="space-y-4 sm:space-y-6">
      <div className="flex flex-col gap-3 sm:gap-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl sm:text-[1.35rem] font-semibold tracking-tight text-slate-900">
              Sourcing Catalog
            </h2>
            <Badge
              variant="secondary"
              className="font-semibold text-brand-700 bg-brand-50 border-brand-200 shrink-0"
            >
              {totalVisible}
            </Badge>
          </div>
          <p className="text-sm text-slate-500 mt-1 hidden sm:block">
            Supplier verified items ready for on-demand dispatch with guaranteed
            dropship wholesale pricing.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="rounded-xl gap-1.5 h-9"
            onClick={() => openCatalogueExport({})}
            title="Download multi-product catalogue PDF / ZIP"
          >
            <FileDown className="w-4 h-4" />
            <span className="hidden sm:inline">Export catalogue</span>
            <span className="sm:hidden">Export</span>
          </Button>
          <Button
            type="button"
            variant={selectionMode ? "default" : "outline"}
            size="sm"
            className={`rounded-xl gap-1.5 h-9 ${
              selectionMode ? "bg-brand-600 hover:bg-brand-700 text-white" : ""
            }`}
            onClick={() => {
              setSelectionMode((v) => {
                if (v) setSelectedIds([]);
                return !v;
              });
            }}
            title="Select products for catalogue export"
          >
            <CheckSquare className="w-4 h-4" />
            <span className="hidden sm:inline">
              {selectionMode ? "Done selecting" : "Select"}
            </span>
          </Button>
          <div className="flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80 ml-auto sm:ml-0">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setViewMode("grid")}
              className={`h-8 w-8 rounded-lg ${viewMode === "grid" ? "bg-white text-brand-600 shadow-xs" : "text-slate-500 hover:text-slate-900"}`}
              title="Grid View"
            >
              <LayoutGrid className="w-4 h-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setViewMode("list")}
              className={`h-8 w-8 rounded-lg ${viewMode === "list" ? "bg-white text-brand-600 shadow-xs" : "text-slate-500 hover:text-slate-900"}`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </div>

      {selectionMode || selectedIds.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-brand-100 bg-brand-50/60 px-3 py-2.5">
          <span className="text-xs font-semibold text-brand-800">
            {selectedIds.length} selected
          </span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs rounded-lg"
            onClick={handleSelectVisible}
          >
            Select loaded
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 text-xs rounded-lg"
            onClick={handleClearSelection}
            disabled={selectedIds.length === 0}
          >
            Clear
          </Button>
          <Button
            type="button"
            size="sm"
            className="h-7 text-xs rounded-lg bg-brand-600 hover:bg-brand-700 text-white ml-auto"
            disabled={selectedIds.length === 0}
            onClick={() =>
              openCatalogueExport({ initialScope: "selected" })
            }
          >
            Export selected
          </Button>
        </div>
      ) : null}

      <Card className="p-3 sm:p-4 shadow-soft space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <Input
            type="text"
            placeholder="Search name, SKU or tag…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9 pr-8 h-10"
          />
          {search ? (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600"
            >
              ✕
            </button>
          ) : null}
        </div>

        {/* Mobile: chips are the category control. Desktop: keep dropdown too. */}
        <div className="hidden sm:grid sm:grid-cols-3 gap-3">
          <Select value={selectedCategory} onValueChange={setSelectedCategory}>
            <SelectTrigger className="w-full capitalize">
              <SelectValue placeholder="Category" />
            </SelectTrigger>
            <SelectContent>
              {categories.map((cat) => (
                <SelectItem key={cat} value={cat} className="capitalize">
                  {cat === "all" ? "All Categories" : cat}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select value={stockFilter} onValueChange={setStockFilter}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Availability" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Availability</SelectItem>
              <SelectItem value="in_stock">In Stock Only</SelectItem>
              <SelectItem value="low_stock">Low Stock Alerts</SelectItem>
            </SelectContent>
          </Select>

          <Select value={sortBy} onValueChange={(val) => setSortBy(val)}>
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Sort by" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest Arrival</SelectItem>
              <SelectItem value="price_asc">Price (Low to High)</SelectItem>
              <SelectItem value="price_desc">Price (High to Low)</SelectItem>
              <SelectItem value="margin_desc">Highest Margin (₹)</SelectItem>
              <SelectItem value="name_asc">Product Title (A-Z)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-2 gap-2 sm:hidden">
          <Select value={stockFilter} onValueChange={setStockFilter}>
            <SelectTrigger className="w-full h-10 text-xs">
              <SelectValue placeholder="Stock" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stock</SelectItem>
              <SelectItem value="in_stock">In stock</SelectItem>
              <SelectItem value="low_stock">Low stock</SelectItem>
            </SelectContent>
          </Select>
          <Select value={sortBy} onValueChange={(val) => setSortBy(val)}>
            <SelectTrigger className="w-full h-10 text-xs">
              <SelectValue placeholder="Sort" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="newest">Newest</SelectItem>
              <SelectItem value="price_asc">Price ↑</SelectItem>
              <SelectItem value="price_desc">Price ↓</SelectItem>
              <SelectItem value="margin_desc">Best margin</SelectItem>
              <SelectItem value="name_asc">Name A–Z</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
            Categories
          </p>
          <div
            className="flex gap-2 overflow-x-auto pb-1 -mx-0.5 px-0.5"
            style={{
              scrollbarWidth: "none",
              msOverflowStyle: "none"
            }}
          >
            {categories.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`text-xs px-3 py-1.5 rounded-full shrink-0 transition-colors capitalize whitespace-nowrap ${
                  selectedCategory === cat
                    ? "bg-brand-600 text-white font-semibold shadow-xs"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {cat === "all" ? "All" : cat}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {loading ? (
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5">
          {Array.from({ length: 8 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      ) : totalVisible === 0 ? (
        <EmptyState
          icon={<PackageSearch className="w-8 h-8 text-brand-600" />}
          title="No Products Found"
          description="We couldn't find any products matching your active filters. Try searching with different keywords or clearing filters."
          actionLabel="Clear All Filters"
          onAction={handleResetFilters}
        />
      ) : (
        <div className="space-y-5 sm:space-y-6">
          {selectedCategory !== "all" ? (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs text-slate-500">Showing</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 border border-brand-200 px-2.5 py-1 text-xs font-semibold text-brand-800 capitalize">
                {selectedCategory}
              </span>
              <button
                type="button"
                onClick={() => setSelectedCategory("all")}
                className="text-xs font-semibold text-brand-700 hover:underline"
              >
                Show all categories
              </button>
            </div>
          ) : null}

          {categorySections.map((section) => {
            const visibleCount = visibleByCategory[section.name] || PAGE_SIZE;
            const visibleProducts = section.products.slice(0, visibleCount);
            const hasMore = section.products.length > visibleCount;
            const isFilteredHere =
              selectedCategory.toLowerCase() === section.name.toLowerCase();

            return (
              <section
                key={section.name}
                className="rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-soft"
              >
                <div className="flex items-center gap-2 px-3 sm:px-4 py-3 bg-gradient-to-r from-brand-50 to-slate-50 border-b border-brand-100/80">
                  <button
                    type="button"
                    onClick={() => setSelectedCategory(section.name)}
                    className="min-w-0 flex-1 flex items-center gap-2 text-left rounded-lg -ml-1 pl-1 pr-2 py-0.5 hover:bg-white/70 transition-colors"
                    title={`Show only ${section.name} products`}
                  >
                    <span className="w-1.5 h-8 rounded-full bg-brand-500 shrink-0" aria-hidden />
                    <span className="min-w-0">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-600/80">
                        Category
                      </span>
                      <span className="flex items-center gap-2 min-w-0">
                        <span className="text-sm sm:text-base font-bold text-slate-900 capitalize truncate">
                          {section.name}
                        </span>
                        <Badge
                          variant="secondary"
                          className="shrink-0 font-semibold text-brand-800 bg-white border border-brand-200"
                        >
                          {section.products.length}
                        </Badge>
                      </span>
                      {!isFilteredHere ? (
                        <span className="hidden sm:block text-[11px] text-brand-700/80 font-medium mt-0.5">
                          Tap name to view only this category
                        </span>
                      ) : (
                        <span className="hidden sm:block text-[11px] text-emerald-700 font-medium mt-0.5">
                          Viewing this category only
                        </span>
                      )}
                    </span>
                  </button>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {selectionMode ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleSelectCategoryProducts(section.products)
                        }
                        className="text-xs font-semibold text-brand-700 px-1.5 py-1 hover:underline"
                      >
                        Select all
                      </button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-9 rounded-xl text-xs gap-1.5 px-2.5 border-brand-200 bg-white text-brand-800 hover:bg-brand-50"
                      onClick={() =>
                        openCatalogueExport({
                          forcedCategory: section.name,
                          initialScope: "category"
                        })
                      }
                      title={`Download PDF catalogue for all products in ${section.name}`}
                    >
                      <FileDown className="w-3.5 h-3.5 shrink-0" />
                      <span className="font-semibold">
                        <span className="sm:hidden">PDF</span>
                        <span className="hidden sm:inline">Category PDF</span>
                      </span>
                    </Button>
                  </div>
                </div>

                <div className="p-3 sm:p-4 space-y-4 bg-slate-50/40">
                  <p className="text-[11px] text-slate-500 sm:hidden -mt-1">
                    {isFilteredHere
                      ? "Only this category"
                      : "Tap category name to filter · PDF = whole category catalogue"}
                  </p>

                  <motion.div
                    key={`${section.name}-${viewMode}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.2, ease: "easeOut" }}
                    className={
                      viewMode === "grid"
                        ? "grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4 lg:gap-5"
                        : "space-y-3"
                    }
                  >
                    {visibleProducts.map((product) => (
                      <ProductCard
                        key={`${product.id}-${viewMode}`}
                        product={product}
                        viewMode={viewMode}
                        onViewDetails={(p) =>
                          navigate(`/dropshipper/products/${p.id}`)
                        }
                        onCreateOrder={handleCreateOrder}
                        selectionMode={selectionMode}
                        selected={selectedIds.includes(String(product.id))}
                        onToggleSelect={handleToggleSelect}
                      />
                    ))}
                  </motion.div>

                  {hasMore ? (
                    <div className="flex justify-center pt-1">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => handleLoadMore(section.name)}
                        className="min-w-[160px] rounded-xl bg-white"
                      >
                        Load more
                        <span className="text-slate-400 font-normal ml-1">
                          ({section.products.length - visibleCount} left)
                        </span>
                      </Button>
                    </div>
                  ) : null}
                </div>
              </section>
            );
          })}
        </div>
      )}

      <CatalogueExportModal
        isOpen={showCatalogueExport}
        onClose={closeCatalogueExport}
        products={products}
        selectedIds={selectedIds}
        selectedCategory={selectedCategory}
        forcedCategory={exportForcedCategory}
        initialScope={exportInitialScope}
        listFilters={{
          search,
          sort: sortBy,
          stockStatus: stockFilter
        }}
        onToast={(toast) => addToast?.(toast)}
      />
    </div>
  );
};

export { ProductsPage };
export default ProductsPage;
