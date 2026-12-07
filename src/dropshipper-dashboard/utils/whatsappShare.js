import { getBase64ImageFromUrl, downloadProductImage } from "./exportUtils";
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
function formatWhatsAppProductText(product) {
  const categoryLabel = typeof product.category === "object" && product.category !== null ? product.category?.name || "General" : product.category || "General";
  const specs = product.specs || {};
  const specLines = [];
  if (specs.material) specLines.push(`\u2022 *Material:* ${specs.material}`);
  if (specs.dimensions) specLines.push(`\u2022 *Dimensions:* ${specs.dimensions}`);
  if (specs.weight) specLines.push(`\u2022 *Weight:* ${specs.weight}`);
  if (specs.origin) specLines.push(`\u2022 *Origin:* ${specs.origin}`);
  if (specs.fulfillmentTime) specLines.push(`\u2022 *Dispatch:* ${specs.fulfillmentTime}`);
  if (specs.warranty) specLines.push(`\u2022 *Warranty:* ${specs.warranty}`);
  const lines = [
    `\u{1F4E6} *${product.name || "Product Details"}*`,
    `\u{1F3F7}\uFE0F *Item Code:* ${product.sku || "SKU-INVENTORY"}`,
    `\u{1F4C1} *Category:* ${categoryLabel}`,
    ""
  ];
  if (product.description) {
    lines.push("\u{1F4DD} *Product Description:*");
    lines.push(product.description.trim());
    lines.push("");
  }
  if (specLines.length > 0) {
    lines.push("\u2728 *Specifications:*");
    lines.push(...specLines);
    lines.push("");
  }
  lines.push("\u{1F69A} *Delivery:* Pan-India Express Delivery Available");
  lines.push("");
  lines.push("\u{1F4AC} _Interested in this product or have questions? Reply directly to this message!_");
  return lines.join("\n");
}
async function shareProductToWhatsApp(product, options) {
  const onToast = options?.onToast;
  const targetImages = options?.images && options.images.length > 0 ? options.images : Array.from(
    new Set(
      [
        product.thumbnail,
        ...Array.isArray(product.images) ? product.images : []
      ].filter(Boolean)
    )
  );
  const messageText = formatWhatsAppProductText(product);
  const filePrefix = product.sku ? product.sku : "product";
  try {
    const filePromises = targetImages.map(
      (url, idx) => fetchProductImageFile(url, `${filePrefix}_photo_${idx + 1}`)
    );
    const fetchedFiles = await Promise.all(filePromises);
    const imageFiles = fetchedFiles.filter(Boolean);
    if (typeof navigator !== "undefined" && navigator.canShare && imageFiles.length > 0 && navigator.canShare({ files: imageFiles })) {
      try {
        await navigator.share({
          title: product.name,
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
      downloadProductImage(
        targetImages[i],
        `${filePrefix}_photo_${i + 1}`,
        product.thumbnail
      );
      if (i < targetImages.length - 1) {
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    const waUrl = `https://web.whatsapp.com/send?text=${encodeURIComponent(messageText)}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
    onToast?.({
      type: "success",
      title: "Opening WhatsApp Web",
      message: `${targetImages.length} photo${targetImages.length > 1 ? "s" : ""} downloaded & details copied! Paste directly into chat.`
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
