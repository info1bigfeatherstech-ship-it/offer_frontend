import { apiFetch } from "../lib/api";
import { useStore } from "../store/useStore";
import { mockProducts } from "../data/mockProducts";
import { sanitizeSpecValue } from "../utils/shippingWeight";
function asNumber(val, fallback = 0) {
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}
function imageList(...sources) {
  const out = [];
  for (const s of sources) {
    if (typeof s === "string" && s.trim()) out.push(s.trim());
    else if (Array.isArray(s)) {
      for (const item of s) {
        if (typeof item === "string" && item.trim()) out.push(item.trim());
        else if (item && typeof item === "object") {
          const url = item.url || item.secure_url || item.src;
          if (typeof url === "string" && url.trim()) out.push(url.trim());
        }
      }
    }
  }
  return Array.from(new Set(out));
}
function normalizeProduct(raw) {
  if (!raw) return {};
  const variants = Array.isArray(raw.variants) ? raw.variants : [];
  const primaryVariant = variants[0] || {};
  let categoryName = "";
  let categoryId = "";
  if (typeof raw.category === "object" && raw.category !== null) {
    categoryName = raw.category.name || raw.category.slug || "";
    categoryId = String(raw.category.id || raw.category._id || "");
  } else if (typeof raw.category === "string" && raw.category.trim()) {
    categoryName = raw.category.trim();
    categoryId = raw.categoryId || "";
  } else if (typeof primaryVariant.category === "object" && primaryVariant.category !== null) {
    categoryName = primaryVariant.category.name || primaryVariant.category.slug || "";
    categoryId = String(primaryVariant.category.id || primaryVariant.category._id || "");
  } else if (typeof primaryVariant.category === "string" && primaryVariant.category.trim()) {
    categoryName = primaryVariant.category.trim();
  }

  const productCode = String(
    raw.productCode || primaryVariant.productCode || ""
  ).trim();
  const sku = String(
    raw.sku ||
      primaryVariant.sku ||
      productCode ||
      (raw.id ? `SKU-${String(raw.id).slice(-6).toUpperCase()}` : "")
  ).trim();

  const dropshipPrice = asNumber(
    raw.dropshipPrice ??
      primaryVariant.dropshipPrice ??
      raw.dropshipPriceMin ??
      raw.dropshipPriceMax ??
      0
  );
  const msrp = asNumber(
    raw.suggestedRetailPrice ?? primaryVariant.suggestedRetailPrice,
    0
  );

  const trackInventory = primaryVariant.trackInventory !== false && raw.trackInventory !== false;
  const stock = trackInventory
    ? asNumber(raw.stock ?? primaryVariant.quantity ?? primaryVariant.stock, 0)
    : null;
  let stockStatus = raw.stockStatus || primaryVariant.stockStatus || null;
  if (!stockStatus && trackInventory && stock != null) {
    if (stock > 5) stockStatus = "in_stock";
    else if (stock > 0) stockStatus = "low_stock";
    else stockStatus = "out_of_stock";
  } else if (!stockStatus && !trackInventory) {
    stockStatus = "in_stock";
  }

  const images = imageList(
    raw.images,
    raw.thumbnail,
    primaryVariant.images,
    primaryVariant.imageDetails,
    primaryVariant.thumbnail,
    ...(variants || []).flatMap((v) => [v?.images, v?.thumbnail, v?.imageDetails])
  );
  const thumbnail = raw.thumbnail || primaryVariant.thumbnail || images[0] || null;

  const shippingInfo =
    primaryVariant.shipping ||
    raw.shipping ||
    primaryVariant.downloadPack?.shipping ||
    {};
  const weightKg = shippingInfo?.weightKg ?? shippingInfo?.weight;
  const lengthCm = shippingInfo?.lengthCm ?? shippingInfo?.dimensions?.length;
  const widthCm = shippingInfo?.widthCm ?? shippingInfo?.dimensions?.width;
  const heightCm = shippingInfo?.heightCm ?? shippingInfo?.dimensions?.height;

  const weightStr =
    weightKg != null && weightKg !== ""
      ? `${weightKg} kg`
      : sanitizeSpecValue(raw.specs?.weight);
  const dimensionsStr =
    lengthCm != null && widthCm != null && heightCm != null
      ? `${lengthCm} x ${widthCm} x ${heightCm} cm`
      : sanitizeSpecValue(raw.specs?.dimensions);

  const specs = {
    weight: weightStr,
    dimensions: dimensionsStr,
    material: sanitizeSpecValue(raw.specs?.material),
    origin: sanitizeSpecValue(raw.specs?.origin),
    fulfillmentTime: sanitizeSpecValue(raw.specs?.fulfillmentTime),
    warranty: sanitizeSpecValue(raw.specs?.warranty),
    lengthCm: lengthCm != null ? asNumber(lengthCm, null) : null,
    widthCm: widthCm != null ? asNumber(widthCm, null) : null,
    heightCm: heightCm != null ? asNumber(heightCm, null) : null,
    weightKg: weightKg != null ? asNumber(weightKg, null) : null
  };

  const attributes = Array.isArray(raw.attributes)
    ? raw.attributes
    : Array.isArray(primaryVariant.attributes)
      ? primaryVariant.attributes
      : [];

  const id = String(raw.id || raw._id || primaryVariant.productId || "");
  const slug = raw.slug || primaryVariant.productSlug || id;
  const name = String(
    raw.name || raw.title || primaryVariant.productName || primaryVariant.title || ""
  ).trim();
  const title = String(raw.title || primaryVariant.title || name || "").trim();
  const description = String(
    raw.description || primaryVariant.description || ""
  ).trim();
  const features = Array.isArray(raw.features)
    ? raw.features.map((f) => String(f).trim()).filter(Boolean)
    : [];
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t).trim()).filter(Boolean)
    : [];

  return {
    id,
    _id: id,
    slug,
    name: name || title || "Product",
    title: title || name || "Product",
    sku: sku || productCode || id,
    productCode: productCode || null,
    brand: raw.brand || primaryVariant.brand || null,
    category: categoryName || null,
    categoryId: categoryId || null,
    dropshipPrice,
    suggestedRetailPrice: msrp,
    costEstimate: asNumber(raw.costEstimate, dropshipPrice),
    stock: stock == null ? 0 : stock,
    stockStatus: stockStatus || "out_of_stock",
    images,
    thumbnail,
    description,
    features,
    attributes: attributes
      .filter((a) => a && (a.key || a.name) && a.value != null)
      .map((a) => ({
        key: String(a.key || a.name).trim(),
        value: String(a.value).trim()
      })),
    specs,
    hsnCode: raw.hsnCode || primaryVariant.hsnCode || null,
    gstRate: raw.gstRate != null ? raw.gstRate : primaryVariant.gstRate ?? null,
    isFragile:
      raw.isFragile === true || primaryVariant.isFragile === true ? true : raw.isFragile === false ? false : null,
    tags,
    rating: raw.rating != null ? asNumber(raw.rating, null) : null,
    reviewCount: raw.reviewCount != null ? asNumber(raw.reviewCount, null) : null,
    createdAt:
      raw.createdAt ||
      raw.updatedAt ||
      primaryVariant.createdAt ||
      null
  };
}
const productsService = {
  /**
   * Fetch dropshipping products from the backend catalog API
   * Normalizes every product and provides safe fallback
   */
  async getProducts(params) {
    const query = new URLSearchParams();
    query.set("page", String(params?.page || 1));
    query.set("limit", String(params?.limit || 50));
    const searchQuery = (params?.q || params?.search)?.trim();
    if (searchQuery) {
      query.set("q", searchQuery);
    }
    const categoryParam = params?.categoryId || params?.category;
    const isObjectId = typeof categoryParam === "string" && /^[0-9a-fA-F]{24}$/.test(categoryParam);
    if (isObjectId) {
      query.set("categoryId", categoryParam);
    }
    if (params?.inStockOnly || params?.stockStatus === "in_stock") {
      query.set("inStockOnly", "true");
    }
    if (params?.sort) {
      query.set("sort", params.sort);
    }
    const queryString = query.toString();
    const primaryUrl = `/api/dropshipper/catalog/products?${queryString}`;
    const fallbackUrl = `/api/dropshipper/catalog/products?${queryString}`;
    let rawList = [];
    let apiOk = false;
    try {
      let response = await apiFetch(primaryUrl);
      if (!response.ok) {
        response = await apiFetch(fallbackUrl);
      }
      if (response.ok) {
        apiOk = true;
        const data = await response.json();
        rawList = Array.isArray(data) ? data : data.products || data.data || [];
      } else {
        console.warn("Backend catalog API responded with status:", response.status);
      }
    } catch (err) {
      console.warn("Failed to fetch from backend catalog API:", err);
    }
    let items = rawList.map(normalizeProduct);
    // Only use mocks when API is unreachable — empty catalog must stay empty
    if (items.length === 0 && !apiOk) {
      items = mockProducts.map(normalizeProduct);
    }
    if (categoryParam && categoryParam !== "all" && !isObjectId) {
      const lowerCat = categoryParam.toLowerCase();
      items = items.filter(
        (p) => p.category.toLowerCase() === lowerCat || p.categoryId === categoryParam
      );
    }
    if (params?.stockStatus && params.stockStatus !== "all") {
      items = items.filter((p) => p.stockStatus === params.stockStatus);
    }
    if (params?.sort) {
      switch (params.sort) {
        case "price_asc":
          items.sort((a, b) => a.dropshipPrice - b.dropshipPrice);
          break;
        case "price_desc":
          items.sort((a, b) => b.dropshipPrice - a.dropshipPrice);
          break;
        case "margin_desc":
          items.sort(
            (a, b) => b.suggestedRetailPrice - b.dropshipPrice - (a.suggestedRetailPrice - a.dropshipPrice)
          );
          break;
        case "name_asc":
          items.sort((a, b) => a.name.localeCompare(b.name));
          break;
        case "newest":
        default:
          items.sort(
            (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
          );
          break;
      }
    }
    if (items.length > 0) {
      const storeSetProducts = useStore.getState().setProducts;
      if (storeSetProducts) {
        storeSetProducts(items);
      }
    }
    return items;
  },
  /**
   * GET /catalog/products/:slug
   */
  async getProductBySlug(slug) {
    if (!slug) return null;
    const cleanSlug = encodeURIComponent(slug.trim());
    try {
      let response = await apiFetch(`/api/dropshipper/catalog/products/${cleanSlug}`);
      if (!response.ok) {
        response = await apiFetch(`/api/dropshipper/catalog/products/${cleanSlug}`);
      }
      if (response.ok) {
        const data = await response.json();
        const raw = data.product || data.data || data;
        if (raw) {
          return normalizeProduct(raw);
        }
      }
    } catch (e) {
      console.warn("Failed to fetch product by slug from catalog API:", e);
    }
    const storeProducts = useStore.getState().products;
    const pool = storeProducts.length > 0 ? storeProducts : mockProducts;
    const found = pool.find(
      (p) => p.id === slug || p.slug === slug || p.sku.toLowerCase() === slug.toLowerCase()
    );
    return found ? normalizeProduct(found) : null;
  },
  /**
   * Compatibility alias for getProductById
   */
  async getProductById(id) {
    return this.getProductBySlug(id);
  },
  /**
   * GET /catalog/variants/:productCode
   */
  async getVariant(productCode) {
    if (!productCode) return null;
    const cleanCode = encodeURIComponent(productCode.trim());
    try {
      let response = await apiFetch(`/api/dropshipper/catalog/variants/${cleanCode}`);
      if (!response.ok) {
        response = await apiFetch(`/api/dropshipper/catalog/variants/${cleanCode}`);
      }
      if (response.ok) {
        const data = await response.json();
        const variant = data.variant || data.data || data;
        if (!variant || typeof variant !== "object") return null;
        const v = variant;
        const images = imageList(v.images, v.thumbnail);
        return {
          productCode: String(v.productCode || productCode),
          sku: String(v.sku || v.productCode || productCode),
          name: String(v.title || v.name || ""),
          dropshipPrice: asNumber(v.dropshipPrice),
          suggestedRetailPrice: asNumber(v.suggestedRetailPrice ?? v.dropshipPrice),
          stock: asNumber(v.quantity ?? v.stock),
          images,
          attributes: void 0
        };
      }
    } catch (e) {
      console.warn("Failed to fetch variant details from catalog backend", e);
    }
    return null;
  },
  /**
   * GET /catalog/variants/:productCode/download-pack
   * Full API pack for catalogue PDF / CSV / WhatsApp — no invented fields.
   */
  async getDownloadPack(productCode) {
    if (!productCode) return null;
    const cleanCode = encodeURIComponent(productCode.trim());
    try {
      let response = await apiFetch(`/api/dropshipper/catalog/variants/${cleanCode}/download-pack`);
      if (!response.ok) {
        response = await apiFetch(`/api/dropshipper/catalog/variants/${cleanCode}/download-pack`);
      }
      if (response.ok) {
        const data = await response.json();
        const pack = data.pack || data.downloadPack || data;
        const productMeta = data.product || {};
        const shipping = pack.shipping || {};
        const images = imageList(pack.images, data.images);
        const weightKg = shipping.weightKg ?? shipping.weight;
        const lengthCm = shipping.lengthCm ?? shipping.dimensions?.length;
        const widthCm = shipping.widthCm ?? shipping.dimensions?.width;
        const heightCm = shipping.heightCm ?? shipping.dimensions?.height;
        return {
          productCode: String(pack.productCode || productCode),
          images,
          zipUrl: pack.zipUrl || null,
          name: String(pack.productName || productMeta.name || "").trim(),
          title: String(pack.title || pack.productName || productMeta.title || "").trim(),
          description: String(pack.description || productMeta.description || "").trim(),
          dropshipPrice: asNumber(pack.dropshipPrice, 0),
          suggestedRetailPrice: asNumber(pack.suggestedRetailPrice, 0),
          attributes: Array.isArray(pack.attributes)
            ? pack.attributes
                .filter((a) => a && a.key && a.value != null)
                .map((a) => ({ key: String(a.key), value: String(a.value) }))
            : [],
          shipping: {
            weightKg: weightKg != null ? asNumber(weightKg, null) : null,
            lengthCm: lengthCm != null ? asNumber(lengthCm, null) : null,
            widthCm: widthCm != null ? asNumber(widthCm, null) : null,
            heightCm: heightCm != null ? asNumber(heightCm, null) : null
          },
          brand: productMeta.brand || null,
          hsnCode: productMeta.hsnCode || null,
          gstRate: productMeta.gstRate != null ? productMeta.gstRate : null,
          isFragile: productMeta.isFragile === true ? true : productMeta.isFragile === false ? false : null
        };
      }
    } catch (e) {
      console.warn("Failed to fetch download-pack from catalog backend", e);
    }
    return null;
  },

  /**
   * Merge live download-pack / slug detail onto a list card product before export/share.
   * API-only — never invents catalogue copy or placeholder images.
   */
  async enrichProductForExport(product) {
    if (!product || typeof product !== "object") return product;
    const rawCode = String(product.productCode || product.sku || "").trim();
    const codeCandidates = Array.from(
      new Set(
        [rawCode, rawCode.replace(/^SKU-/i, ""), product.sku, product.productCode]
          .map((c) => String(c || "").trim())
          .filter(Boolean)
      )
    );
    let pack = null;
    for (const code of codeCandidates) {
      pack = await this.getDownloadPack(code);
      if (pack) break;
    }
    let detail = null;
    if (product.slug) {
      detail = await this.getProductBySlug(product.slug);
    }

    const images = imageList(
      pack?.images,
      detail?.images,
      product.images,
      product.thumbnail
    );
    const shipping = pack?.shipping || {};
    const weightKg =
      shipping.weightKg ?? detail?.specs?.weightKg ?? product.specs?.weightKg;
    const lengthCm =
      shipping.lengthCm ?? detail?.specs?.lengthCm ?? product.specs?.lengthCm;
    const widthCm =
      shipping.widthCm ?? detail?.specs?.widthCm ?? product.specs?.widthCm;
    const heightCm =
      shipping.heightCm ?? detail?.specs?.heightCm ?? product.specs?.heightCm;

    // Strip legacy invented placeholders from older FE normalizers
    const isFakeDim = (v) =>
      /^15\s*x\s*10\s*x\s*5\s*cm$/i.test(String(v || "").trim());
    const isFakeWeight = (v) => /^0\.5\s*kg$/i.test(String(v || "").trim());
    const isFakeMaterial = (v) =>
      /supplier assured grade/i.test(String(v || "").trim());
    const isFakeWarranty = (v) =>
      /^supplier assured$/i.test(String(v || "").trim());
    const weightStr =
      weightKg != null
        ? `${weightKg} kg`
        : detail?.specs?.weight && !isFakeWeight(detail.specs.weight)
          ? detail.specs.weight
          : product.specs?.weight && !isFakeWeight(product.specs.weight)
            ? product.specs.weight
            : null;
    const dimensionsStr =
      lengthCm != null && widthCm != null && heightCm != null
        ? `${lengthCm} x ${widthCm} x ${heightCm} cm`
        : detail?.specs?.dimensions && !isFakeDim(detail.specs.dimensions)
          ? detail.specs.dimensions
          : product.specs?.dimensions && !isFakeDim(product.specs.dimensions)
            ? product.specs.dimensions
            : null;

    const attributes =
      (pack?.attributes?.length ? pack.attributes : null) ||
      (detail?.attributes?.length ? detail.attributes : null) ||
      product.attributes ||
      [];

    return {
      ...product,
      ...(detail || {}),
      name: pack?.name || detail?.name || product.name,
      title: pack?.title || detail?.title || product.title || product.name,
      description:
        pack?.description || detail?.description || product.description || "",
      images,
      thumbnail: images[0] || product.thumbnail || null,
      productCode: pack?.productCode || product.productCode || code || null,
      dropshipPrice: pack?.dropshipPrice || detail?.dropshipPrice || product.dropshipPrice,
      suggestedRetailPrice:
        pack?.suggestedRetailPrice ||
        detail?.suggestedRetailPrice ||
        product.suggestedRetailPrice ||
        0,
      attributes,
      brand: pack?.brand || detail?.brand || product.brand || null,
      hsnCode: pack?.hsnCode || detail?.hsnCode || product.hsnCode || null,
      gstRate:
        pack?.gstRate != null
          ? pack.gstRate
          : detail?.gstRate != null
            ? detail.gstRate
            : product.gstRate ?? null,
      isFragile:
        pack?.isFragile != null
          ? pack.isFragile
          : detail?.isFragile != null
            ? detail.isFragile
            : product.isFragile ?? null,
      specs: {
        weight: weightStr,
        dimensions: dimensionsStr,
        material: sanitizeSpecValue(
          detail?.specs?.material && !isFakeMaterial(detail.specs.material)
            ? detail.specs.material
            : product.specs?.material && !isFakeMaterial(product.specs.material)
              ? product.specs.material
              : null
        ),
        origin: sanitizeSpecValue(
          detail?.specs?.origin || product.specs?.origin || null
        ),
        warranty: sanitizeSpecValue(
          detail?.specs?.warranty && !isFakeWarranty(detail.specs.warranty)
            ? detail.specs.warranty
            : product.specs?.warranty && !isFakeWarranty(product.specs.warranty)
              ? product.specs.warranty
              : null
        ),
        fulfillmentTime: sanitizeSpecValue(
          detail?.specs?.fulfillmentTime || product.specs?.fulfillmentTime || null
        ),
        weightKg: weightKg != null ? weightKg : null,
        lengthCm: lengthCm != null ? lengthCm : null,
        widthCm: widthCm != null ? widthCm : null,
        heightCm: heightCm != null ? heightCm : null
      },
      features: Array.isArray(detail?.features)
        ? detail.features
        : Array.isArray(product.features)
          ? product.features
          : []
    };
  },
  /**
   * Fetches unique product categories
   */
  async getCategories() {
    try {
      let response = await apiFetch('/api/dropshipper/catalog/categories');
      if (!response.ok) {
        response = await apiFetch("/api/dropshipper/catalog/categories");
      }
      if (response.ok) {
        const data = await response.json();
        const list = Array.isArray(data) ? data : data.categories || data.data || [];
        if (list.length > 0) {
          const names2 = list.map(
            (c) => typeof c === "object" && c !== null ? String(c.name || c.slug || "") : String(c)
          ).filter((s) => Boolean(s));
          const unique = Array.from(new Set(names2));
          return unique.includes("all") ? unique : ["all", ...unique];
        }
      }
    } catch (e) {
      console.warn("Backend categories endpoint unavailable, extracting from products:", e);
    }
    const storeProducts = useStore.getState().products;
    const pool = storeProducts.length > 0 ? storeProducts : mockProducts;
    const names = pool.map(
      (p) => typeof p.category === "object" ? p.category?.name : p.category
    ).filter((c) => Boolean(c && typeof c === "string"));
    const uniqueCategories = Array.from(new Set(names));
    return ["all", ...uniqueCategories];
  }
};
export {
  normalizeProduct,
  productsService
};
