import { getBase64ImageFromUrl, downloadProductImage, collectProductImages } from "./exportUtils";

async function fetchProductImageFile(imageUrl, filename) {
  if (!imageUrl) return null;
  const safeFilename = `${filename.replace(/[^a-zA-Z0-9_-]/g, "_")}.jpg`;
  try {
    const res = await fetch(imageUrl, { mode: "cors" });
    if (res.ok) {
      const blob = await res.blob();
      if (blob && blob.size > 0) {
        return new File([blob], safeFilename, { type: blob.type || "image/jpeg" });
      }
    }
  } catch {
  }
  try {
    const base64 = await getBase64ImageFromUrl(imageUrl);
    if (base64) {
      const res = await fetch(base64);
      const blob = await res.blob();
      return new File([blob], safeFilename, { type: "image/jpeg" });
    }
  } catch (err) {
    console.warn("Canvas fallback failed to create image file:", err);
  }
  return null;
}

/** WhatsApp caption — only fields present on the API product. */
function formatWhatsAppProductText(product) {
  const categoryLabel =
    typeof product.category === "object" && product.category !== null
      ? product.category?.name || ""
      : product.category || "";
  const specs = product.specs || {};
  const attributes = Array.isArray(product.attributes) ? product.attributes : [];
  const features = Array.isArray(product.features) ? product.features : [];
  const images = collectProductImages(product);

  const specLines = [];
  if (specs.material) specLines.push(`• *Material:* ${specs.material}`);
  if (specs.dimensions) specLines.push(`• *Dimensions:* ${specs.dimensions}`);
  if (specs.weight) specLines.push(`• *Weight:* ${specs.weight}`);
  if (specs.origin) specLines.push(`• *Origin:* ${specs.origin}`);
  if (specs.fulfillmentTime) specLines.push(`• *Dispatch:* ${specs.fulfillmentTime}`);
  if (specs.warranty) specLines.push(`• *Warranty:* ${specs.warranty}`);
  if (product.hsnCode) specLines.push(`• *HSN:* ${product.hsnCode}`);
  if (product.gstRate != null && product.gstRate !== "") {
    specLines.push(`• *GST:* ${product.gstRate}%`);
  }
  if (product.isFragile === true) specLines.push(`• *Fragile:* Yes`);
  if (product.isFragile === false) specLines.push(`• *Fragile:* No`);
  for (const a of attributes) {
    if (a?.key && a?.value != null && String(a.value).trim()) {
      specLines.push(`• *${a.key}:* ${a.value}`);
    }
  }

  const lines = [
    `📦 *${product.title || product.name || "Product"}*`,
  ];
  if (product.sku || product.productCode) {
    lines.push(`🏷️ *Item Code:* ${product.sku || product.productCode}`);
  }
  if (product.brand) lines.push(`🏭 *Brand:* ${product.brand}`);
  if (categoryLabel) lines.push(`📁 *Category:* ${categoryLabel}`);
  lines.push("");

  if (product.description && String(product.description).trim()) {
    lines.push("📝 *Product Description:*");
    lines.push(String(product.description).trim());
    lines.push("");
  }

  if (features.length > 0) {
    lines.push("✨ *Features:*");
    features.forEach((f) => lines.push(`• ${f}`));
    lines.push("");
  }

  if (specLines.length > 0) {
    lines.push("✨ *Specifications:*");
    lines.push(...specLines);
    lines.push("");
  }

  if (images.length > 0) {
    lines.push(`🖼️ *Images:* ${images.length} photo${images.length > 1 ? "s" : ""} attached / downloaded`);
    lines.push("");
  }

  lines.push("💬 _Interested? Reply to this message._");
  return lines.join("\n");
}

async function shareProductToWhatsApp(product, options) {
  const onToast = options?.onToast;
  const targetImages =
    options?.images && options.images.length > 0
      ? Array.from(new Set(options.images.filter(Boolean)))
      : collectProductImages(product);
  const messageText = formatWhatsAppProductText(product);
  const filePrefix = product.sku || product.productCode || "product";

  try {
    const filePromises = targetImages.map((url, idx) =>
      fetchProductImageFile(url, `${filePrefix}_photo_${idx + 1}`)
    );
    const fetchedFiles = await Promise.all(filePromises);
    const imageFiles = fetchedFiles.filter(Boolean);

    if (
      typeof navigator !== "undefined" &&
      navigator.canShare &&
      imageFiles.length > 0 &&
      navigator.canShare({ files: imageFiles })
    ) {
      try {
        await navigator.share({
          title: product.title || product.name,
          text: messageText,
          files: imageFiles
        });
        onToast?.({
          type: "success",
          title: "Shared to WhatsApp",
          message: `Shared ${imageFiles.length} photo${imageFiles.length > 1 ? "s" : ""} and product details successfully.`
        });
        return true;
      } catch (err) {
        if (err?.name === "AbortError") {
          return false;
        }
        console.warn("Native Web Share failed, falling back to WhatsApp Web:", err);
      }
    }

    try {
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(messageText);
      }
    } catch {
    }

    for (let i = 0; i < targetImages.length; i++) {
      await downloadProductImage(targetImages[i], `${filePrefix}_photo_${i + 1}`, null);
      if (i < targetImages.length - 1) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }

    const waUrl = `https://web.whatsapp.com/send?text=${encodeURIComponent(messageText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    onToast?.({
      type: "success",
      title: "Opening WhatsApp Web",
      message: targetImages.length
        ? `${targetImages.length} photo${targetImages.length > 1 ? "s" : ""} downloaded & details copied! Paste into chat.`
        : "Product details copied! Paste into chat."
    });
    return true;
  } catch (error) {
    console.error("Error sharing to WhatsApp:", error);
    onToast?.({
      type: "error",
      title: "Share Failed",
      message: error?.message || "Could not initiate WhatsApp share."
    });
    return false;
  }
}

export {
  fetchProductImageFile,
  formatWhatsAppProductText,
  shareProductToWhatsApp
};
