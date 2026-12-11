import {
  getBase64ImageFromUrl,
  downloadProductImage,
  collectProductImages
} from "./exportUtils";

/** Max photos per single variant share. */
const MAX_SHARE_IMAGES = 12;

function listDropshipVariants(product) {
  return Array.isArray(product?.variants)
    ? product.variants.filter((v) => Number(v?.dropshipPrice) > 0)
    : [];
}

function variantKey(v) {
  return String(v?.id || v?.productCode || v?.sku || "").trim();
}

function variantCode(v, fallback = "variant") {
  return String(v?.sku || v?.productCode || fallback).trim() || fallback;
}

function safeFileToken(value) {
  return (
    String(value || "item")
      .replace(/[^\w.-]+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "")
      .slice(0, 48) || "item"
  );
}

function formatVariantAttrs(variant) {
  const attrs = Array.isArray(variant?.attributes) ? variant.attributes : [];
  return attrs
    .filter(
      (a) => a && (a.key || a.name) && a.value != null && String(a.value).trim()
    )
    .map((a) => String(a.value).trim())
    .filter(Boolean)
    .join(" · ");
}

function categoryLabelOf(product) {
  if (typeof product?.category === "object" && product.category !== null) {
    return product.category?.name || "";
  }
  return product?.category || "";
}

function resolveUnitSpecs(unit, productFallback = null) {
  const specs = unit?.specs || {};
  const shipping = unit?.shipping || {};
  const fb = productFallback?.specs || {};

  const weightKg = shipping.weightKg ?? shipping.weight;
  const lengthCm = shipping.lengthCm ?? shipping.dimensions?.length;
  const widthCm = shipping.widthCm ?? shipping.dimensions?.width;
  const heightCm = shipping.heightCm ?? shipping.dimensions?.height;

  const dimensions =
    lengthCm != null && widthCm != null && heightCm != null
      ? `${lengthCm} x ${widthCm} x ${heightCm} cm`
      : specs.dimensions || fb.dimensions || null;

  const weight =
    weightKg != null && weightKg !== ""
      ? `${weightKg} kg`
      : specs.weight || fb.weight || null;

  return {
    dimensions: dimensions ? String(dimensions).trim() : null,
    weight: weight ? String(weight).trim() : null,
    material: specs.material || fb.material || null,
    origin: specs.origin || fb.origin || null,
    fulfillmentTime: specs.fulfillmentTime || fb.fulfillmentTime || null,
    warranty: specs.warranty || fb.warranty || null
  };
}

function findSelectedVariant(product, selectedVariantKey) {
  const variants = listDropshipVariants(product);
  if (!variants.length) return null;
  const key = String(selectedVariantKey || "").trim();
  if (key) {
    const match = variants.find((v) => variantKey(v) === key);
    if (match) return match;
  }
  return variants[0];
}

function buildVariantImageEntries(product, variant) {
  const code = variantCode(variant, product.sku || "variant");
  const token = safeFileToken(code);
  const urls = collectProductImages(variant);
  const entries = [];
  for (const url of urls) {
    if (!url || entries.some((e) => e.url === url)) continue;
    if (entries.length >= MAX_SHARE_IMAGES) break;
    const local = entries.length + 1;
    entries.push({
      url,
      filename: `${token}_${local}`,
      variantCode: code,
      variantKey: variantKey(variant),
      localIndex: local,
      globalIndex: local
    });
  }
  return entries;
}

/** Build image entries for one selected variant (or explicit URL list). */
function buildShareImageEntries(
  product,
  { mode = "selected", selectedVariantKey } = {}
) {
  const variants = listDropshipVariants(product);

  if (mode === "all" && variants.length > 1) {
    // All-mode share is sequential; this helper returns first variant only as safety.
    return buildVariantImageEntries(product, variants[0]);
  }

  const selected = findSelectedVariant(product, selectedVariantKey);
  if (selected) return buildVariantImageEntries(product, selected);

  const token = safeFileToken(product.sku || product.productCode || "product");
  return collectProductImages(product)
    .slice(0, MAX_SHARE_IMAGES)
    .map((url, idx) => ({
      url,
      filename: `${token}_${idx + 1}`,
      variantCode: product.sku || product.productCode || "product",
      variantKey: "",
      localIndex: idx + 1,
      globalIndex: idx + 1
    }));
}

function collectShareImages(product, { maxImages = MAX_SHARE_IMAGES } = {}) {
  return buildShareImageEntries(product, { mode: "selected" })
    .slice(0, maxImages)
    .map((e) => e.url);
}

function appendSpecBullets(lines, specs) {
  if (specs.dimensions) lines.push(`• *Dimensions:* ${specs.dimensions}`);
  if (specs.weight) lines.push(`• *Weight:* ${specs.weight}`);
  if (specs.material) lines.push(`• *Material:* ${specs.material}`);
  if (specs.origin) lines.push(`• *Origin:* ${specs.origin}`);
  if (specs.fulfillmentTime) {
    lines.push(`• *Dispatch:* ${specs.fulfillmentTime}`);
  }
  if (specs.warranty) lines.push(`• *Warranty:* ${specs.warranty}`);
}

/**
 * Caption for a single variant share (no prices).
 * @param {{ series?: { index: number, total: number }, imageEntries?: Array, selectedVariantKey?: string }} options
 */
function formatWhatsAppProductText(product, options = {}) {
  const variants = listDropshipVariants(product);
  const selected = findSelectedVariant(product, options.selectedVariantKey);
  const unit = selected || product;
  const imageEntries =
    options.imageEntries ||
    buildShareImageEntries(product, {
      mode: "selected",
      selectedVariantKey: options.selectedVariantKey
    });

  const parentName = String(product.name || product.title || "Product").trim();
  const categoryLabel = categoryLabelOf(product);
  const features = Array.isArray(product.features) ? product.features : [];
  const code = variantCode(unit, product.sku || product.productCode || "");
  const attrs = formatVariantAttrs(unit);
  const unitSpecs = resolveUnitSpecs(unit, product);
  const series = options.series;

  const lines = [`📦 *${parentName}*`];
  if (series && series.total > 1) {
    lines.push(`_Variant ${series.index} of ${series.total}_`);
  }
  if (product.brand) lines.push(`🏭 *Brand:* ${product.brand}`);
  if (categoryLabel) lines.push(`📁 *Category:* ${categoryLabel}`);
  if (code) lines.push(`🏷️ *Item Code:* ${code}`);
  if (attrs) lines.push(`🎨 *Options:* ${attrs}`);
  lines.push("");

  if (product.description && String(product.description).trim()) {
    // Full description only on first part of a series (or single share)
    if (!series || series.index === 1) {
      lines.push("📝 *Product Description:*");
      lines.push(String(product.description).trim());
      lines.push("");
    }
  }

  if (features.length > 0 && (!series || series.index === 1)) {
    lines.push("✨ *Features:*");
    features.forEach((f) => lines.push(`• ${f}`));
    lines.push("");
  }

  const specBlock = [];
  appendSpecBullets(specBlock, unitSpecs);
  if (product.hsnCode) specBlock.push(`• *HSN:* ${product.hsnCode}`);
  if (product.gstRate != null && product.gstRate !== "") {
    specBlock.push(`• *GST:* ${product.gstRate}%`);
  }
  const fragile = unit.isFragile != null ? unit.isFragile : product.isFragile;
  if (fragile === true) specBlock.push(`• *Fragile:* Yes`);
  if (fragile === false) specBlock.push(`• *Fragile:* No`);
  const attributes = Array.isArray(unit.attributes)
    ? unit.attributes
    : Array.isArray(product.attributes)
      ? product.attributes
      : [];
  for (const a of attributes) {
    if (a?.key && a?.value != null && String(a.value).trim()) {
      specBlock.push(`• *${a.key}:* ${a.value}`);
    }
  }
  if (specBlock.length) {
    lines.push("✨ *Specifications:*");
    lines.push(...specBlock);
    lines.push("");
  }

  if (imageEntries.length > 0) {
    lines.push(
      `🖼️ *Images:* ${imageEntries.length} photo${
        imageEntries.length === 1 ? "" : "s"
      } for *${code || "this variant"}*`
    );
    lines.push("");
  }

  if (series && series.total > 1 && series.index < series.total) {
    lines.push(
      `_Next: variant ${series.index + 1} of ${series.total} will follow._`
    );
    lines.push("");
  }

  lines.push("💬 _Interested? Reply to this message._");
  return lines.join("\n");
}

async function fetchProductImageFile(imageUrl, filename) {
  if (!imageUrl) return null;
  const safeFilename = `${safeFileToken(filename)}.jpg`;
  try {
    const base64 = await getBase64ImageFromUrl(imageUrl);
    if (base64) {
      const res = await fetch(base64);
      const blob = await res.blob();
      if (blob && blob.size > 0) {
        return new File([blob], safeFilename, { type: "image/jpeg" });
      }
    }
  } catch (err) {
    console.warn("WhatsApp image encode failed:", err);
  }
  return null;
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Share one variant bundle (caption + that SKU's photos only).
 * @returns {Promise<'shared'|'aborted'|'fallback'|'failed'>}
 */
async function shareSingleVariantBundle(product, options = {}) {
  const onToast = options.onToast;
  const selected = findSelectedVariant(product, options.selectedVariantKey);
  const code = variantCode(
    selected || product,
    product.sku || product.productCode || "product"
  );

  let imageEntries;
  if (options.images && options.images.length > 0) {
    const token = safeFileToken(code);
    imageEntries = Array.from(new Set(options.images.filter(Boolean))).map(
      (url, idx) => ({
        url,
        filename: `${token}_${idx + 1}`,
        variantCode: code,
        variantKey: selected ? variantKey(selected) : "",
        localIndex: idx + 1,
        globalIndex: idx + 1
      })
    );
  } else {
    imageEntries = buildShareImageEntries(product, {
      mode: "selected",
      selectedVariantKey: options.selectedVariantKey
    });
  }

  const messageText = formatWhatsAppProductText(product, {
    selectedVariantKey: options.selectedVariantKey,
    imageEntries,
    series: options.series
  });

  const fetchedFiles = await Promise.all(
    imageEntries.map((entry) =>
      fetchProductImageFile(entry.url, entry.filename)
    )
  );
  const imageFiles = fetchedFiles.filter(Boolean);

  if (
    typeof navigator !== "undefined" &&
    navigator.canShare &&
    imageFiles.length > 0 &&
    navigator.canShare({ files: imageFiles })
  ) {
    try {
      await navigator.share({
        title: `${product.name || product.title || "Product"} · ${code}`,
        text: messageText,
        files: imageFiles
      });
      return "shared";
    } catch (err) {
      if (err?.name === "AbortError") return "aborted";
      console.warn("Native Web Share failed, falling back:", err);
    }
  }

  try {
    if (navigator.clipboard) {
      await navigator.clipboard.writeText(messageText);
    }
  } catch {
    /* ignore */
  }

  for (let i = 0; i < imageEntries.length; i++) {
    await downloadProductImage(
      imageEntries[i].url,
      imageEntries[i].filename,
      null
    );
    if (i < imageEntries.length - 1) await delay(200);
  }

  const openWa = options.openWhatsApp !== false;
  if (openWa) {
    const waUrl = `https://web.whatsapp.com/send?text=${encodeURIComponent(messageText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  }

  onToast?.({
    type: "success",
    title: openWa ? "WhatsApp ready" : "Variant packaged",
    message: openWa
      ? `${code}: ${imageEntries.length || 0} photo(s) downloaded & caption copied — paste into chat.`
      : `${code}: caption copied & ${imageEntries.length || 0} photo(s) downloaded — paste into the same chat.`
  });

  return "fallback";
}

/**
 * Share all dropship variants as separate WhatsApp messages (one SKU at a time).
 *
 * Between SKUs we MUST wait for a fresh user gesture (`waitForContinue`) before the
 * next navigator.share() — browsers revoke transient activation after the first sheet.
 *
 * @param {function} [options.waitForContinue] - async ({ completed, total, justShared, next }) => boolean
 *   Resolve true to continue, false to stop the series.
 */
async function shareAllVariantsSequentially(product, options = {}) {
  const onToast = options.onToast;
  const onProgress = options.onProgress;
  const waitForContinue = options.waitForContinue;
  const variants = listDropshipVariants(product);

  if (variants.length === 0) {
    return shareSingleVariantBundle(product, {
      ...options,
      mode: "selected",
      openWhatsApp: true
    }).then((r) => r === "shared" || r === "fallback");
  }

  if (typeof waitForContinue !== "function" && variants.length > 1) {
    console.warn(
      "shareAllVariantsSequentially: waitForContinue missing — next shares may fail without a user gesture"
    );
  }

  let completed = 0;
  let usedFallback = false;

  for (let i = 0; i < variants.length; i++) {
    const v = variants[i];
    const code = variantCode(v, `Variant ${i + 1}`);
    const key = variantKey(v);
    const series = { index: i + 1, total: variants.length };
    const nextCode =
      i < variants.length - 1
        ? variantCode(variants[i + 1], `Variant ${i + 2}`)
        : null;

    onProgress?.({
      current: i + 1,
      total: variants.length,
      variantCode: code,
      nextVariantCode: nextCode,
      status: "sharing"
    });

    onToast?.({
      type: "info",
      title: `Sharing variant ${i + 1} of ${variants.length}`,
      message: nextCode
        ? `${code} — send this WhatsApp message, then tap Continue for ${nextCode}.`
        : `${code} — send this WhatsApp message to finish.`
    });

    const result = await shareSingleVariantBundle(product, {
      onToast,
      selectedVariantKey: key,
      series,
      // First opens WA on fallback; later SKUs copy+download only (same chat)
      openWhatsApp: !usedFallback && i === 0
    });

    if (result === "aborted") {
      onProgress?.({
        current: i + 1,
        total: variants.length,
        variantCode: code,
        nextVariantCode: nextCode,
        status: "cancelled"
      });
      // If user cancelled the sheet but we already have a continue gate, offer retry via continue
      if (completed > 0 && nextCode && typeof waitForContinue === "function") {
        onToast?.({
          type: "info",
          title: "Sheet cancelled",
          message: `Skipped ${code}. Tap Continue to try ${nextCode}, or Stop to end.`
        });
        onProgress?.({
          current: completed,
          total: variants.length,
          variantCode: code,
          nextVariantCode: nextCode,
          status: "awaiting_continue",
          justShared: null,
          skipped: code
        });
        const cont = await waitForContinue({
          completed,
          total: variants.length,
          justShared: code,
          next: nextCode,
          skipped: true
        });
        if (!cont) {
          onToast?.({
            type: "info",
            title: "Share stopped",
            message: `Sent ${completed} of ${variants.length} variants.`
          });
          return true;
        }
        // User wants to continue — skip failed one and proceed to next iteration
        continue;
      }
      onToast?.({
        type: "info",
        title: "Share stopped",
        message:
          completed > 0
            ? `Sent ${completed} of ${variants.length} variants. Remaining skipped.`
            : "WhatsApp share was cancelled."
      });
      return completed > 0;
    }

    if (result === "failed") {
      onToast?.({
        type: "error",
        title: "Share Failed",
        message: `Could not share ${code}.`
      });
      return completed > 0;
    }

    if (result === "fallback") usedFallback = true;
    completed += 1;

    onProgress?.({
      current: i + 1,
      total: variants.length,
      variantCode: code,
      nextVariantCode: nextCode,
      status: "done"
    });

    if (i < variants.length - 1) {
      // Critical: wait for explicit Continue click (fresh user gesture for next share)
      onProgress?.({
        current: i + 1,
        total: variants.length,
        variantCode: code,
        nextVariantCode: nextCode,
        status: "awaiting_continue",
        justShared: code
      });

      if (typeof waitForContinue === "function") {
        const cont = await waitForContinue({
          completed: i + 1,
          total: variants.length,
          justShared: code,
          next: nextCode,
          usedFallback
        });
        if (!cont) {
          onToast?.({
            type: "info",
            title: "Share stopped",
            message: `Sent ${completed} of ${variants.length} variants. Remaining skipped.`
          });
          return true;
        }
      } else {
        await delay(usedFallback ? 600 : 400);
      }
    }
  }

  onProgress?.({
    current: variants.length,
    total: variants.length,
    status: "complete"
  });

  onToast?.({
    type: "success",
    title: "All variants shared",
    message: usedFallback
      ? `${completed} SKU packages ready (captions + photos). Paste each into chat in order.`
      : `Shared ${completed} separate WhatsApp messages (one per SKU).`
  });

  return completed > 0;
}

/**
 * @param {object} product
 * @param {object} options
 * @param {'selected'|'all'} [options.mode]
 * @param {string} [options.selectedVariantKey]
 * @param {string[]} [options.images]
 * @param {function} [options.onToast]
 * @param {function} [options.onProgress]
 * @param {function} [options.waitForContinue] - required for mode "all" with 2+ SKUs
 */
async function shareProductToWhatsApp(product, options = {}) {
  if (!product || typeof product !== "object") {
    options?.onToast?.({
      type: "error",
      title: "Share Failed",
      message: "No product available to share."
    });
    return false;
  }

  const variants = listDropshipVariants(product);
  const mode =
    options.mode === "all" && variants.length > 1 && !options.images
      ? "all"
      : "selected";

  try {
    if (mode === "all") {
      return await shareAllVariantsSequentially(product, options);
    }

    const result = await shareSingleVariantBundle(product, {
      ...options,
      openWhatsApp: true
    });

    if (result === "aborted") return false;
    if (result === "shared") {
      options?.onToast?.({
        type: "success",
        title: "Shared to WhatsApp",
        message: "Variant details and photos shared."
      });
      return true;
    }
    if (result === "fallback") return true;
    return false;
  } catch (error) {
    console.error("Error sharing to WhatsApp:", error);
    options?.onToast?.({
      type: "error",
      title: "Share Failed",
      message: error?.message || "Could not initiate WhatsApp share."
    });
    return false;
  }
}

function countDropshipVariants(product) {
  return listDropshipVariants(product).length;
}

export {
  listDropshipVariants,
  findSelectedVariant,
  buildShareImageEntries,
  fetchProductImageFile,
  formatWhatsAppProductText,
  collectShareImages,
  countDropshipVariants,
  shareProductToWhatsApp
};
