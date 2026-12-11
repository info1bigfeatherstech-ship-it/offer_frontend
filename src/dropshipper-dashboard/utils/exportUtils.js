import { jsPDF } from "jspdf";
import { formatDateTime, calculateMargin } from "./formatters";
import { buildLogisticsRows } from "./shippingWeight";

/** jsPDF cannot reliably render ₹ — use plain Rs. amounts, right-aligned. */
function pdfMoney(amount) {
  const n = Number(amount);
  const safe = Number.isFinite(n) ? n : 0;
  return `Rs. ${safe.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`;
}

function pdfRightText(doc, text, xRight, y) {
  doc.text(String(text || ""), xRight, y, { align: "right" });
}

const downloadOrderPDF = (order) => {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });
  const ink = [30, 41, 59];
  const muted = [100, 116, 139];
  const line = [226, 232, 240];
  const accent = [37, 99, 235];
  const pageRight = 196;
  const pageLeft = 14;

  // Simple header — no heavy banner
  doc.setTextColor(ink[0], ink[1], ink[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(`Order: ${order.orderNumber}`, pageLeft, 22);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(muted[0], muted[1], muted[2]);
  doc.text(`Generated on: ${formatDateTime(new Date().toISOString())}`, pageLeft, 28);

  const statusLabel = String(order.status || "pending").toUpperCase();
  const statusColor = {
    pending: [245, 158, 11],
    approved: [16, 185, 129],
    shipped: [59, 130, 246],
    delivered: [16, 185, 129],
    cancelled: [100, 116, 139],
    rejected: [244, 63, 94]
  };
  const badgeColor = statusColor[order.status] || muted;
  doc.setFillColor(badgeColor[0], badgeColor[1], badgeColor[2]);
  const badgeW = Math.max(36, statusLabel.length * 2.6 + 10);
  doc.roundedRect(pageRight - badgeW, 16, badgeW, 9, 2, 2, "F");
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text(`STATUS: ${statusLabel}`, pageRight - badgeW + 4, 22);

  doc.setDrawColor(line[0], line[1], line[2]);
  doc.setLineWidth(0.4);
  doc.line(pageLeft, 34, pageRight, 34);

  // Customer + address
  doc.setTextColor(ink[0], ink[1], ink[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text("Customer Information", pageLeft, 44);
  doc.text("Shipping Address", 110, 44);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(muted[0], muted[1], muted[2]);
  const customer = order.customer || {};
  const addr = order.shippingAddress || {};
  doc.text(`Name: ${customer.name || "—"}`, pageLeft, 52);
  doc.text(`Email: ${customer.email || "—"}`, pageLeft, 58);
  doc.text(`Phone: ${customer.phone || "—"}`, pageLeft, 64);

  let addrY = 52;
  const addrLines = [
    addr.line1,
    addr.line2,
    [addr.city, addr.state, addr.postalCode].filter(Boolean).join(", "),
    addr.country || "India"
  ].filter(Boolean);
  addrLines.forEach((row) => {
    doc.text(String(row), 110, addrY);
    addrY += 6;
  });

  // Items table
  const tableStartY = Math.max(74, addrY + 6);
  doc.setFillColor(248, 250, 252);
  doc.rect(pageLeft, tableStartY, pageRight - pageLeft, 8, "F");
  doc.setTextColor(ink[0], ink[1], ink[2]);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("ITEM DESCRIPTION", pageLeft + 2, tableStartY + 5.5);
  doc.text("SKU", 108, tableStartY + 5.5);
  doc.text("QTY", 140, tableStartY + 5.5);
  pdfRightText(doc, "UNIT PRICE", 168, tableStartY + 5.5);
  pdfRightText(doc, "TOTAL", pageRight - 2, tableStartY + 5.5);

  const items = order.items && order.items.length > 0 ? order.items : [order.item];
  let currentY = tableStartY + 14;
  items.forEach((it) => {
    if (!it) return;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(ink[0], ink[1], ink[2]);
    doc.text(String(it.productName || "Item").substring(0, 42), pageLeft + 2, currentY);
    doc.setTextColor(muted[0], muted[1], muted[2]);
    doc.text(String(it.sku || "—"), 108, currentY);
    doc.text(String(it.quantity ?? 1), 142, currentY);
    pdfRightText(doc, pdfMoney(it.dropshipPrice), 168, currentY);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(ink[0], ink[1], ink[2]);
    pdfRightText(doc, pdfMoney(it.total), pageRight - 2, currentY);
    currentY += 8;
  });

  const shipping = Number(order.shippingCharges) || 0;
  const itemsTotal = items.reduce((acc, it) => acc + (Number(it?.total) || 0), 0);
  const grandTotal =
    Number(order.totalAmount) > 0 ? Number(order.totalAmount) : itemsTotal + shipping;

  doc.setDrawColor(line[0], line[1], line[2]);
  doc.line(pageLeft, currentY + 1, pageRight, currentY + 1);

  const totalsX = 118;
  let totalY = currentY + 10;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(muted[0], muted[1], muted[2]);
  doc.text("Subtotal (Dropship Cost)", totalsX, totalY);
  pdfRightText(doc, pdfMoney(itemsTotal), pageRight - 2, totalY);
  totalY += 7;
  doc.text("Shipping / Fulfillment", totalsX, totalY);
  pdfRightText(
    doc,
    shipping > 0 ? pdfMoney(shipping) : "Rs. 0.00 (Included)",
    pageRight - 2,
    totalY
  );
  totalY += 4;
  doc.setDrawColor(accent[0], accent[1], accent[2]);
  doc.setLineWidth(0.5);
  doc.line(totalsX, totalY, pageRight, totalY);
  totalY += 7;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(ink[0], ink[1], ink[2]);
  doc.text("Total Charged", totalsX, totalY);
  pdfRightText(doc, pdfMoney(grandTotal), pageRight - 2, totalY);

  let notesY = totalY + 14;
  if (order.adminNote || order.notes || order.trackingNumber || order.awbCode) {
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(pageLeft, notesY, pageRight - pageLeft, 28, 2, 2, "F");
    doc.setDrawColor(line[0], line[1], line[2]);
    doc.roundedRect(pageLeft, notesY, pageRight - pageLeft, 28, 2, 2, "S");
    doc.setFontSize(9);
    doc.setFont("helvetica", "bold");
    doc.setTextColor(ink[0], ink[1], ink[2]);
    doc.text("Fulfillment & Tracking", pageLeft + 4, notesY + 7);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(muted[0], muted[1], muted[2]);
    let textOffset = notesY + 14;
    const track = order.awbCode || order.trackingNumber;
    if (track) {
      doc.text(
        `AWB / Tracking: ${track}${order.shippingCarrier ? ` (${order.shippingCarrier})` : ""}`,
        pageLeft + 4,
        textOffset
      );
      textOffset += 5;
    }
    if (order.adminNote) {
      doc.text(`Admin Remark: ${String(order.adminNote).substring(0, 90)}`, pageLeft + 4, textOffset);
      textOffset += 5;
    }
    if (order.notes) {
      doc.text(`Seller Note: ${String(order.notes).substring(0, 90)}`, pageLeft + 4, textOffset);
    }
  }

  doc.setFontSize(8);
  doc.setTextColor(muted[0], muted[1], muted[2]);
  doc.text("Dropship order summary — for seller records only.", pageLeft, 285);
  doc.save(`${order.orderNumber}_Details.pdf`);
};
const downloadOrderCSV = (order) => {
  const headers = [
    "Order Number",
    "Status",
    "Created At",
    "Customer Name",
    "Customer Email",
    "Customer Phone",
    "Shipping Address",
    "Product Name",
    "Product SKU",
    "Dropship Price",
    "Quantity",
    "Total Amount",
    "Tracking Number",
    "Admin Notes"
  ];
  const addressStr = `"${order.shippingAddress.line1}${order.shippingAddress.line2 ? " " + order.shippingAddress.line2 : ""}, ${order.shippingAddress.city}, ${order.shippingAddress.state} ${order.shippingAddress.postalCode}, ${order.shippingAddress.country}"`;
  const values = [
    order.orderNumber,
    order.status,
    order.createdAt,
    `"${order.customer.name}"`,
    order.customer.email,
    `"${order.customer.phone}"`,
    addressStr,
    `"${(order.items && order.items.length > 0 ? order.items.map((i) => `${i.productName} (x${i.quantity})`).join("; ") : order.item.productName).replace(/"/g, '""')}"`,
    order.items && order.items.length > 0 ? order.items.map((i) => i.sku).join("; ") : order.item.sku,
    order.items && order.items.length > 0 ? order.items.map((i) => i.dropshipPrice.toFixed(2)).join("; ") : order.item.dropshipPrice.toFixed(2),
    order.items && order.items.length > 0 ? order.items.reduce((acc, i) => acc + i.quantity, 0) : order.item.quantity,
    (order.items && order.items.length > 0 ? order.items.reduce((acc, i) => acc + i.total, 0) : order.item.total).toFixed(2),
    order.trackingNumber || "N/A",
    `"${(order.adminNote || order.rejectionReason || "").replace(/"/g, '""')}"`
  ];
  const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), values.join(",")].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `${order.orderNumber}_export.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};
/** Unique product image URLs from API product object (thumbnail + gallery). */
function collectProductImages(product) {
  const out = [];
  const push = (v) => {
    if (typeof v === "string" && v.trim()) out.push(v.trim());
    else if (v && typeof v === "object") {
      const url = v.url || v.secure_url || v.secureUrl || v.src || v.path;
      if (typeof url === "string" && url.trim()) out.push(url.trim());
    }
  };
  const imgs = product?.images;
  if (Array.isArray(imgs)) imgs.forEach(push);
  else if (imgs) push(imgs);
  if (Array.isArray(product?.imageDetails)) product.imageDetails.forEach(push);
  push(product?.thumbnail);
  return Array.from(new Set(out));
}

/** Helvetica/WinAnsi-safe text — avoids mojibake from dashes/emoji. */
function pdfSafeText(text) {
  return String(text ?? "")
    .replace(/[\u2018\u2019\u201A\u201B]/g, "'")
    .replace(/[\u201C\u201D\u201E\u201F]/g, '"')
    .replace(/[\u2013\u2014\u2212]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/[\u00A0\u202F]/g, " ")
    .replace(/[^\t\n\r\x20-\x7E\xA0-\xFF]/g, "");
}

/** Cloudinary → JPEG so jsPDF can embed (webp often fails silently). */
function toPdfFriendlyImageUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return raw;
  if (
    /res\.cloudinary\.com\//i.test(raw) &&
    raw.includes("/upload/") &&
    !/\/upload\/(?:[^/]+,)*f_(jpg|png)/i.test(raw)
  ) {
    return raw.replace("/upload/", "/upload/f_jpg,q_auto/");
  }
  return raw;
}

/**
 * Expand a product into one export unit per dropship-listed variant.
 * Each variant sheet uses ONLY that variant's own gallery — never sibling photos.
 */
function resolveExportVariants(product) {
  if (!product || typeof product !== "object") return [];
  const listed = Array.isArray(product.variants)
    ? product.variants.filter((v) => Number(v?.dropshipPrice) > 0)
    : [];

  if (listed.length === 0) {
    return [
      {
        unit: product,
        label: String(product.sku || product.productCode || "").trim() || null,
        index: 0,
        total: 1,
        fallbackImages: []
      }
    ];
  }

  return listed.map((v, index) => {
    const images = collectProductImages({
      images: v.images,
      imageDetails: v.imageDetails,
      thumbnail: v.thumbnail
    });
    return {
      unit: {
        ...product,
        // Prevent parent merged gallery from leaking into collectProductImages(sheet)
        images,
        name: v.title || product.name,
        title: v.title || product.title || product.name,
        sku: v.sku || v.productCode || product.sku,
        productCode: v.productCode || product.productCode,
        dropshipPrice: v.dropshipPrice,
        suggestedRetailPrice:
          v.suggestedRetailPrice || product.suggestedRetailPrice,
        thumbnail: v.thumbnail || images[0] || null,
        attributes:
          Array.isArray(v.attributes) && v.attributes.length > 0
            ? v.attributes
            : product.attributes,
        description: v.description || product.description,
        specs: { ...(product.specs || {}), ...(v.specs || {}) },
        stock: v.stock ?? product.stock,
        stockStatus: v.stockStatus || product.stockStatus
      },
      label: String(v.sku || v.productCode || `Variant ${index + 1}`).trim(),
      index,
      total: listed.length,
      fallbackImages: []
    };
  });
}

function detectPdfImageFormat(base64) {
  if (typeof base64 !== "string") return "JPEG";
  if (base64.startsWith("data:image/png")) return "PNG";
  if (base64.startsWith("data:image/jpeg") || base64.startsWith("data:image/jpg")) {
    return "JPEG";
  }
  // webp/unknown — still try JPEG; caller should prefer converted data URLs
  return "JPEG";
}

/**
 * Draw image inside a box without stretching (letterbox / contain).
 */
function addImageContain(doc, base64, boxX, boxY, boxW, boxH) {
  if (!base64) return;
  const fmtHint = detectPdfImageFormat(base64);
  try {
    const props = doc.getImageProperties(base64);
    const iw = Number(props?.width) || 0;
    const ih = Number(props?.height) || 0;
    const fmt =
      String(props?.fileType || fmtHint || "JPEG").toUpperCase() === "PNG"
        ? "PNG"
        : "JPEG";
    if (!iw || !ih) {
      doc.addImage(base64, fmt, boxX, boxY, boxW, boxH);
      return;
    }
    const scale = Math.min(boxW / iw, boxH / ih);
    const w = iw * scale;
    const h = ih * scale;
    const x = boxX + (boxW - w) / 2;
    const y = boxY + (boxH - h) / 2;
    doc.addImage(base64, fmt, x, y, w, h);
  } catch (e) {
    try {
      doc.addImage(base64, fmtHint, boxX, boxY, boxW, boxH);
    } catch (e2) {
      console.warn("addImageContain failed", e2 || e);
    }
  }
}

const downloadProductImage = async (imageUrl, filename, fallbackUrl = null) => {
  const safeFilename = `${filename.replace(/[^a-zA-Z0-9_-]/g, "_")}.jpg`;
  const attemptDownload = async (url, useAuth = false) => {
    try {
      const response = await fetch(url, {
        mode: "cors",
        credentials: useAuth ? "include" : "omit",
        headers: useAuth ? dropshipAuthHeaders() : { Accept: "image/*,*/*" }
      });
      if (!response.ok) {
        return false;
      }
      const blob = await response.blob();
      const objUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = objUrl;
      link.download = safeFilename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(objUrl);
      return true;
    } catch {
      try {
        const img = new Image();
        img.crossOrigin = "anonymous";
        const canvasPromise = new Promise((resolve) => {
          img.onload = () => {
            try {
              const canvas = document.createElement("canvas");
              canvas.width = img.naturalWidth || 800;
              canvas.height = img.naturalHeight || 600;
              const ctx = canvas.getContext("2d");
              if (ctx) {
                ctx.drawImage(img, 0, 0);
                canvas.toBlob((blob) => {
                  if (blob) {
                    const blobUrl = window.URL.createObjectURL(blob);
                    const link = document.createElement("a");
                    link.href = blobUrl;
                    link.download = safeFilename;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                    window.URL.revokeObjectURL(blobUrl);
                    resolve(true);
                    return;
                  }
                  resolve(false);
                }, "image/jpeg", 0.95);
                return;
              }
              resolve(false);
            } catch {
              resolve(false);
            }
          };
          img.onerror = () => resolve(false);
          img.src = url;
        });
        const canvasSuccess = await canvasPromise;
        if (canvasSuccess) return true;
      } catch {
      }
      return false;
    }
  };

  const tryUrl = async (url) => {
    if (!url) return false;
    const proxy = toCatalogImageProxyUrl(url);
    const friendly = toPdfFriendlyImageUrl(url);
    // R2 has no CORS — proxy first with auth
    if (proxy && proxy !== url && (await attemptDownload(proxy, true))) return true;
    if (friendly && (await attemptDownload(friendly, false))) return true;
    if (friendly !== url && (await attemptDownload(url, false))) return true;
    return false;
  };

  if (await tryUrl(imageUrl)) return true;
  if (fallbackUrl && fallbackUrl !== imageUrl && (await tryUrl(fallbackUrl))) {
    return true;
  }
  return false;
};
const blobToDataUrl = (blob) =>
  new Promise((resolve) => {
    try {
      const reader = new FileReader();
      reader.onloadend = () =>
        resolve(typeof reader.result === "string" ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    } catch {
      resolve(null);
    }
  });

/** Convert a Blob to JPEG data-URL (blob: URLs must NOT set crossOrigin). */
const blobToJpegDataUrl = async (blob) => {
  if (!blob) return null;
  try {
    if (typeof createImageBitmap === "function") {
      const bitmap = await createImageBitmap(blob);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width || 600;
        canvas.height = bitmap.height || 600;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;
        ctx.drawImage(bitmap, 0, 0);
        return canvas.toDataURL("image/jpeg", 0.9);
      } finally {
        if (typeof bitmap.close === "function") bitmap.close();
      }
    }
  } catch {
    /* fall through */
  }

  const objUrl = URL.createObjectURL(blob);
  try {
    return await new Promise((resolve) => {
      const img = new Image();
      // Do NOT set crossOrigin on blob: URLs — it breaks decode in Chromium.
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || 600;
          canvas.height = img.naturalHeight || 600;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(null);
            return;
          }
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL("image/jpeg", 0.9));
        } catch {
          resolve(null);
        }
      };
      img.onerror = () => resolve(null);
      img.src = objUrl;
    });
  } finally {
    URL.revokeObjectURL(objUrl);
  }
};

const remoteUrlToJpegDataUrl = (url) =>
  new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth || 600;
        canvas.height = img.naturalHeight || 600;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.drawImage(img, 0, 0);
        resolve(canvas.toDataURL("image/jpeg", 0.9));
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });

/** Same-origin proxy — required for R2 (no CORS) and reliable for Cloudinary/WebP. */
function toCatalogImageProxyUrl(url) {
  const raw = String(url || "").trim();
  if (!raw) return null;
  if (raw.startsWith("/api/dropshipper/catalog/image-proxy")) return raw;
  try {
    const host = new URL(raw, window.location.origin).hostname.toLowerCase();
    // Same-origin already — no proxy needed
    if (host === window.location.hostname) return raw;
  } catch {
    /* still try proxy below */
  }
  return `/api/dropshipper/catalog/image-proxy?url=${encodeURIComponent(raw)}`;
}

async function decodeImageBlob(blob) {
  if (!blob) return null;
  const type = String(blob.type || "").toLowerCase();
  if (type.includes("jpeg") || type.includes("jpg") || type.includes("png")) {
    const dataUrl = await blobToDataUrl(blob);
    if (dataUrl) return dataUrl;
  }
  const jpeg = await blobToJpegDataUrl(blob);
  if (jpeg) return jpeg;
  return blobToDataUrl(blob);
}

function dropshipAuthHeaders() {
  const headers = { Accept: "image/*,*/*" };
  try {
    const token = localStorage.getItem("dropshipper_access_token");
    if (token) {
      headers.Authorization = token.startsWith("Bearer ")
        ? token
        : `Bearer ${token}`;
    }
  } catch {
    /* ignore */
  }
  return headers;
}

/**
 * Decode any raster URL to a data-URL jsPDF can embed.
 * Tries same-origin image-proxy first, then direct Cloudinary f_jpg / original.
 */
const getBase64ImageFromUrl = async (imageUrl, fallbackUrl = null) => {
  const attempt = async (url) => {
    if (!url || typeof url !== "string") return null;
    const friendly = toPdfFriendlyImageUrl(url);
    const proxyFriendly = toCatalogImageProxyUrl(friendly);
    const proxyRaw = toCatalogImageProxyUrl(url);
    const candidates = Array.from(
      new Set([proxyFriendly, proxyRaw, friendly, url].filter(Boolean))
    );

    for (const candidate of candidates) {
      const isProxy = candidate.includes("/api/dropshipper/catalog/image-proxy");
      try {
        const response = await fetch(candidate, {
          mode: "cors",
          credentials: isProxy ? "include" : "omit",
          headers: isProxy ? dropshipAuthHeaders() : { Accept: "image/*,*/*" }
        });
        if (response.ok) {
          const blob = await response.blob();
          const decoded = await decodeImageBlob(blob);
          if (decoded) return decoded;
        }
      } catch {
        /* try next / image-element path */
      }

      if (!isProxy) {
        const viaImg = await remoteUrlToJpegDataUrl(candidate);
        if (viaImg) return viaImg;
      }
    }
    return null;
  };

  const primary = await attempt(imageUrl);
  if (primary) return primary;
  if (fallbackUrl && fallbackUrl !== imageUrl) {
    return attempt(fallbackUrl);
  }
  return null;
};

/** Load gallery URLs as data-URLs; if primary set fails, try fallbacks. */
async function loadExportImageBase64(primaryUrls, fallbackUrls = []) {
  const tryUrls = async (urls) => {
    const out = [];
    const seen = new Set();
    for (const url of urls || []) {
      if (!url || seen.has(url)) continue;
      seen.add(url);
      try {
        const b64 = await getBase64ImageFromUrl(url);
        if (b64) out.push(b64);
      } catch (err) {
        console.warn("PDF image load failed", url, err);
      }
    }
    return out;
  };

  const primary = await tryUrls(primaryUrls);
  if (primary.length > 0) return primary;

  const fb = (fallbackUrls || []).filter(
    (u) => u && !(primaryUrls || []).includes(u)
  );
  return tryUrls(fb);
}
/**
 * Full product catalogue PDF.
 * @param {object} product
 * @param {object} [options]
 * @param {boolean} [options.includePrice]
 * @param {import('jspdf').jsPDF} [options.doc] - append into existing doc
 * @param {boolean} [options.startOnNewPage] - add a blank page before first sheet (multi-product)
 * @param {'download'|'blob'|'doc'} [options.output='download']
 * @param {string} [options.footerLabel] - footer left label override
 */
const downloadProductPDF = async (product, options = { includePrice: false }) => {
  try {
    if (!product || typeof product !== "object") return false;
    const units = resolveExportVariants(product);
    if (!units.length) return false;

    const output = options.output || "download";
    const existingDoc = options.doc || null;
    const doc =
      existingDoc ||
      new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });
    const brand = [15, 23, 42];
    const accent = [79, 70, 229];
    const muted = [100, 116, 139];
    const soft = [248, 250, 252];
    const border = [226, 232, 240];
    const pageW = 210;
    const margin = 14;
    const contentW = pageW - margin * 2;
    const pageBottom = 278;
    const lineH = 4;
    const footerLabel = options.footerLabel || "Product Catalogue";

    let curY = 0;
    let footerSku = "";
    const addFooter = () => {
      doc.setDrawColor(border[0], border[1], border[2]);
      doc.setLineWidth(0.3);
      doc.line(margin, 285, pageW - margin, 285);
      doc.setFontSize(7.5);
      doc.setTextColor(muted[0], muted[1], muted[2]);
      doc.setFont("helvetica", "normal");
      doc.text(
        `${footerLabel}${footerSku ? `  ·  ${footerSku}` : ""}  ·  ${formatDateTime(new Date().toISOString())}`,
        margin,
        290
      );
      doc.text(`Page ${doc.getNumberOfPages()}`, pageW - margin, 290, {
        align: "right"
      });
    };
    const newPage = () => {
      addFooter();
      doc.addPage();
      curY = margin + 6;
    };
    if (existingDoc && options.startOnNewPage) {
      doc.addPage();
      curY = margin + 6;
    }
    const ensureSpace = (needed) => {
      if (curY + needed > pageBottom) newPage();
    };
    /** Write wrapped text line-by-line so long/short copy paginates cleanly. */
    const writeWrapped = (text, { fontSize = 8.5, color = muted, bold = false, gapAfter = 4 } = {}) => {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);
      const lines = doc.splitTextToSize(pdfSafeText(text).trim(), contentW);
      for (const line of lines) {
        ensureSpace(lineH + 1);
        doc.text(line, margin, curY);
        curY += lineH;
      }
      curY += gapAfter;
    };
    const sectionTitle = (label) => {
      ensureSpace(10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(brand[0], brand[1], brand[2]);
      doc.text(pdfSafeText(label), margin, curY);
      curY += 5;
    };

    const parentName = pdfSafeText(product.name || product.title || "Product").trim();
    const categoryName =
      typeof product.category === "object" && product.category !== null
        ? product.category?.name || ""
        : product.category || "";

    for (let u = 0; u < units.length; u++) {
      const sheet = units[u].unit;
      const title = pdfSafeText(
        sheet.title || sheet.name || parentName || "Product"
      ).trim();
      const sku = String(sheet.sku || sheet.productCode || "").trim();
      footerSku = sku || footerSku;
      // Strict: only this variant's gallery (already set on sheet by resolveExportVariants)
      const images = collectProductImages(sheet);
      const specs = sheet.specs || {};
      const attributes = Array.isArray(sheet.attributes) ? sheet.attributes : [];
      const features = Array.isArray(sheet.features)
        ? sheet.features
        : Array.isArray(product.features)
          ? product.features
          : [];

      const imageBase64List = await loadExportImageBase64(images, []);
      const heroBase64 = imageBase64List[0] || null;
      if (!imageBase64List.length && images.length) {
        console.warn(
          "Catalogue PDF: image URLs present but none decoded",
          sku || title,
          images
        );
      } else if (!images.length) {
        console.warn(
          "Catalogue PDF: no image URLs on variant sheet",
          sku || title
        );
      }

      if (u > 0) newPage();

      // ── Header band ──
      doc.setFillColor(brand[0], brand[1], brand[2]);
      doc.rect(0, 0, pageW, 24, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(14);
      doc.text("PRODUCT CATALOGUE", margin, 11);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.5);
      doc.text(
        units.length > 1
          ? `Catalog sheet · Variant ${u + 1} of ${units.length}`
          : "Catalog sheet · live product data",
        margin,
        18
      );
      curY = 30;

      // ── Hero + meta (compact) ──
      const heroW = 58;
      const heroH = 58;
      doc.setFillColor(soft[0], soft[1], soft[2]);
      doc.roundedRect(margin, curY, heroW, heroH, 2.5, 2.5, "F");
      doc.setDrawColor(border[0], border[1], border[2]);
      doc.setLineWidth(0.35);
      doc.roundedRect(margin, curY, heroW, heroH, 2.5, 2.5, "S");
      if (heroBase64) {
        addImageContain(doc, heroBase64, margin + 2.5, curY + 2.5, heroW - 5, heroH - 5);
      } else {
        doc.setFontSize(8);
        doc.setTextColor(muted[0], muted[1], muted[2]);
        doc.text("No image", margin + 18, curY + 30);
      }

      const metaX = margin + heroW + 7;
      let metaY = curY + 5;
      const metaW = contentW - heroW - 7;
      if (categoryName) {
        doc.setFillColor(238, 242, 255);
        const chip = String(categoryName).toUpperCase().slice(0, 24);
        doc.roundedRect(metaX, metaY - 3.5, Math.min(metaW, chip.length * 2 + 6), 5.5, 1.2, 1.2, "F");
        doc.setTextColor(accent[0], accent[1], accent[2]);
        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.text(chip, metaX + 2, metaY);
        metaY += 7;
      }
      doc.setTextColor(brand[0], brand[1], brand[2]);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      const titleLines = doc.splitTextToSize(title, metaW);
      doc.text(titleLines.slice(0, 3), metaX, metaY);
      metaY += Math.min(titleLines.length, 3) * 5 + 2;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.setTextColor(muted[0], muted[1], muted[2]);
      const metaBits = [];
      if (sku) metaBits.push(`SKU: ${sku}`);
      if (units.length > 1 && parentName && title !== parentName) {
        metaBits.push(`Product: ${parentName}`);
      }
      if (sheet.brand || product.brand) {
        metaBits.push(`Brand: ${sheet.brand || product.brand}`);
      }
      if (sheet.stockStatus) {
        metaBits.push(
          sheet.stockStatus === "in_stock"
            ? `In stock${sheet.stock != null ? ` (${sheet.stock})` : ""}`
            : sheet.stockStatus === "low_stock"
              ? `Low stock${sheet.stock != null ? ` (${sheet.stock})` : ""}`
              : "Out of stock"
        );
      }
      if (imageBase64List.length) metaBits.push(`${imageBase64List.length} photos`);
      for (const bit of metaBits) {
        doc.text(bit, metaX, metaY);
        metaY += 4.2;
      }

      curY = Math.max(curY + heroH + 6, metaY + 4);

      if (
        options.includePrice &&
        (sheet.dropshipPrice > 0 || sheet.suggestedRetailPrice > 0)
      ) {
        ensureSpace(18);
        const { profit, percentage } = calculateMargin(
          sheet.dropshipPrice,
          sheet.suggestedRetailPrice
        );
        doc.setFillColor(soft[0], soft[1], soft[2]);
        doc.roundedRect(margin, curY, contentW, 15, 2, 2, "F");
        doc.setDrawColor(border[0], border[1], border[2]);
        doc.roundedRect(margin, curY, contentW, 15, 2, 2, "S");
        doc.setFontSize(7);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(muted[0], muted[1], muted[2]);
        doc.text("DROPSHIP", margin + 5, curY + 5);
        doc.text("MSRP", margin + 70, curY + 5);
        if (sheet.suggestedRetailPrice > 0) {
          doc.text(`MARGIN ${percentage}%`, margin + 130, curY + 5);
        }
        doc.setFontSize(10);
        doc.setTextColor(accent[0], accent[1], accent[2]);
        doc.text(pdfMoney(sheet.dropshipPrice), margin + 5, curY + 11.5);
        doc.setTextColor(brand[0], brand[1], brand[2]);
        if (sheet.suggestedRetailPrice > 0) {
          doc.text(pdfMoney(sheet.suggestedRetailPrice), margin + 70, curY + 11.5);
          doc.setTextColor(16, 185, 129);
          doc.text(`+${pdfMoney(profit)}`, margin + 130, curY + 11.5);
        }
        curY += 19;
      }

      if (sheet.description && String(sheet.description).trim()) {
        sectionTitle("DESCRIPTION");
        writeWrapped(sheet.description, { fontSize: 8.5, color: muted, gapAfter: 5 });
      }

      if (features.length > 0) {
        sectionTitle("KEY FEATURES");
        for (const feat of features) {
          writeWrapped(`• ${feat}`, {
            fontSize: 8.5,
            color: brand,
            gapAfter: 1
          });
        }
        curY += 3;
      }

      const logisticsSpecRows = buildLogisticsRows(specs).map((row) => [
        row.key === "dimensions" ? "Parcel Dimensions (L × W × H)" : row.label,
        row.value,
      ]);

      const specRows = [
        ...logisticsSpecRows,
        sheet.hsnCode || product.hsnCode
          ? ["HSN Code", String(sheet.hsnCode || product.hsnCode)]
          : null,
        (sheet.gstRate ?? product.gstRate) != null &&
        (sheet.gstRate ?? product.gstRate) !== ""
          ? ["GST Rate", `${sheet.gstRate ?? product.gstRate}%`]
          : null,
        (sheet.isFragile ?? product.isFragile) === true
          ? ["Fragile", "Yes"]
          : (sheet.isFragile ?? product.isFragile) === false
            ? ["Fragile", "No"]
            : null,
        sheet.brand || product.brand
          ? ["Brand", String(sheet.brand || product.brand)]
          : null
      ].filter(Boolean);

      for (const a of attributes) {
        if (a?.key && a?.value != null && String(a.value).trim()) {
          specRows.push([String(a.key), String(a.value)]);
        }
      }

      if (specRows.length > 0) {
        const rowH = 6;
        ensureSpace(12 + rowH);
        sectionTitle("SPECIFICATIONS");
        doc.setFillColor(241, 245, 249);
        doc.rect(margin, curY, contentW, rowH, "F");
        doc.setFontSize(7.5);
        doc.setFont("helvetica", "bold");
        doc.setTextColor(brand[0], brand[1], brand[2]);
        doc.text("PROPERTY", margin + 3, curY + 4);
        doc.text("DETAIL", margin + 96, curY + 4);
        curY += rowH;
        specRows.forEach(([prop, val], idx) => {
          ensureSpace(rowH + 1);
          if (idx % 2 === 1) {
            doc.setFillColor(soft[0], soft[1], soft[2]);
            doc.rect(margin, curY, contentW, rowH, "F");
          }
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(muted[0], muted[1], muted[2]);
          doc.text(String(prop).slice(0, 44), margin + 3, curY + 4);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(brand[0], brand[1], brand[2]);
          const valLine = doc.splitTextToSize(String(val), 82)[0] || "";
          doc.text(valLine, margin + 96, curY + 4);
          curY += rowH;
        });
        curY += 5;
      }

      // ── Gallery: compact 2-col tiles; keep heading with first row ──
      if (imageBase64List.length > 0) {
        const colGap = 6;
        const cols = 2;
        const cellW = (contentW - colGap) / cols;
        const cellH = 52;
        const galleryHeaderH = 10;
        const rowGap = 5;

        ensureSpace(galleryHeaderH + cellH + 4);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(brand[0], brand[1], brand[2]);
        doc.text(`PRODUCT IMAGES (${imageBase64List.length})`, margin, curY);
        curY += 6;

        let col = 0;
        for (let i = 0; i < imageBase64List.length; i++) {
          if (col === 0) ensureSpace(cellH + rowGap);
          const x = margin + col * (cellW + colGap);
          const y = curY;

          doc.setFillColor(255, 255, 255);
          doc.roundedRect(x, y, cellW, cellH, 2.5, 2.5, "F");
          doc.setDrawColor(border[0], border[1], border[2]);
          doc.setLineWidth(0.3);
          doc.roundedRect(x, y, cellW, cellH, 2.5, 2.5, "S");

          const pad = 3.5;
          const labelH = 5.5;
          const wellY = y + pad;
          const wellH = cellH - pad * 2 - labelH;
          doc.setFillColor(soft[0], soft[1], soft[2]);
          doc.roundedRect(x + pad, wellY, cellW - pad * 2, wellH, 1.5, 1.5, "F");

          addImageContain(
            doc,
            imageBase64List[i],
            x + pad + 1.5,
            wellY + 1.5,
            cellW - pad * 2 - 3,
            wellH - 3
          );

          doc.setFontSize(7);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(muted[0], muted[1], muted[2]);
          doc.text(`Image ${i + 1}`, x + pad, y + cellH - 2);

          col += 1;
          if (col >= cols) {
            col = 0;
            curY += cellH + rowGap;
          }
        }
        if (col !== 0) curY += cellH + rowGap;
      }
    }

    addFooter();
    if (output === "doc") return doc;
    if (output === "blob") return doc.output("blob");
    const fileSku = String(
      product.slug || product.sku || product.productCode || product.id || "product"
    ).replace(/[^\w.-]+/g, "_");
    const suffix = units.length > 1 ? `_${units.length}Variants` : "";
    doc.save(`${fileSku}_Catalogue${suffix}.pdf`);
    return true;
  } catch (err) {
    console.error("Failed to generate product PDF", err);
    return false;
  }
};

/**
 * Slim photo catalogue PDF: name + product code + images.
 * Multi-variant products get one section (new page) per dropship-listed variant.
 * @param {object} product
 * @param {object} [options]
 * @param {import('jspdf').jsPDF} [options.doc]
 * @param {boolean} [options.startOnNewPage]
 * @param {'download'|'blob'|'doc'} [options.output='download']
 * @param {string} [options.footerLabel]
 */
const downloadProductPhotoPDF = async (product, options = {}) => {
  try {
    if (!product || typeof product !== "object") return false;
    const units = resolveExportVariants(product);
    if (!units.length) return false;

    const output = options.output || "download";
    const existingDoc = options.doc || null;
    const doc =
      existingDoc ||
      new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });
    const brand = [10, 17, 40];
    const muted = [100, 116, 139];
    const soft = [248, 250, 252];
    const border = [226, 232, 240];
    const gold = [247, 162, 33];
    const pageW = 210;
    const margin = 14;
    const contentW = pageW - margin * 2;
    const pageBottom = 278;
    const footerLabel = options.footerLabel || "Photo Catalogue";

    let curY = 0;
    let footerSku = "";
    const addFooter = () => {
      doc.setDrawColor(border[0], border[1], border[2]);
      doc.setLineWidth(0.3);
      doc.line(margin, 285, pageW - margin, 285);
      doc.setFontSize(7.5);
      doc.setTextColor(muted[0], muted[1], muted[2]);
      doc.setFont("helvetica", "normal");
      doc.text(
        `${footerLabel}${footerSku ? `  ·  ${footerSku}` : ""}  ·  ${formatDateTime(new Date().toISOString())}`,
        margin,
        290
      );
      doc.text(`Page ${doc.getNumberOfPages()}`, pageW - margin, 290, {
        align: "right"
      });
    };
    const newPage = () => {
      addFooter();
      doc.addPage();
      curY = margin + 6;
    };
    if (existingDoc && options.startOnNewPage) {
      doc.addPage();
      curY = margin + 6;
    }
    const ensureSpace = (needed) => {
      if (curY + needed > pageBottom) newPage();
    };

    const parentName = pdfSafeText(product.name || product.title || "Product").trim();

    for (let u = 0; u < units.length; u++) {
      const sheet = units[u].unit;
      const title =
        pdfSafeText(sheet.title || sheet.name || parentName || "Product").trim() ||
        "Product";
      const sku = String(sheet.sku || sheet.productCode || "").trim();
      footerSku = sku || footerSku;

      if (u > 0) newPage();

      // Header band (each variant starts on a fresh page)
      doc.setFillColor(brand[0], brand[1], brand[2]);
      doc.rect(0, 0, pageW, 22, "F");
      doc.setFillColor(gold[0], gold[1], gold[2]);
      doc.rect(0, 22, pageW, 1.2, "F");
      doc.setTextColor(255, 255, 255);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.text("PHOTO CATALOGUE", margin, 10);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(
        units.length > 1
          ? `Name · Product code · Images  ·  Variant ${u + 1} of ${units.length}`
          : "Name · Product code · Images only",
        margin,
        16.5
      );
      curY = 30;

      // Parent product name when variant title differs
      if (units.length > 1 && parentName && title !== parentName) {
        doc.setFont("helvetica", "normal");
        doc.setFontSize(8);
        doc.setTextColor(muted[0], muted[1], muted[2]);
        ensureSpace(6);
        doc.text(parentName, margin, curY);
        curY += 5;
      }

      doc.setFont("helvetica", "bold");
      doc.setFontSize(13);
      doc.setTextColor(brand[0], brand[1], brand[2]);
      const titleLines = doc.splitTextToSize(title, contentW);
      for (const line of titleLines.slice(0, 4)) {
        ensureSpace(7);
        doc.text(line, margin, curY);
        curY += 6;
      }
      curY += 2;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(muted[0], muted[1], muted[2]);
      ensureSpace(8);
      doc.text(sku ? `Product code: ${sku}` : "Product code: —", margin, curY);
      curY += 5;

      const images = collectProductImages(sheet);
      const imageBase64List = await loadExportImageBase64(images, []);

      doc.text(
        imageBase64List.length
          ? `${imageBase64List.length} photo${imageBase64List.length === 1 ? "" : "s"}`
          : "No photos available",
        margin,
        curY
      );
      curY += 8;

      if (imageBase64List.length === 0) {
        ensureSpace(24);
        doc.setFillColor(soft[0], soft[1], soft[2]);
        doc.roundedRect(margin, curY, contentW, 28, 2.5, 2.5, "F");
        doc.setDrawColor(border[0], border[1], border[2]);
        doc.roundedRect(margin, curY, contentW, 28, 2.5, 2.5, "S");
        doc.setFontSize(9);
        doc.setTextColor(muted[0], muted[1], muted[2]);
        doc.text(
          "No product images could be loaded for this variant.",
          margin + 6,
          curY + 16
        );
        curY += 34;
      } else {
        const count = imageBase64List.length;
        const colGap = 5;
        const rowGap = 5;
        const pad = 2.5;
        const labelH = 5;
        const minCellH = 72;

        const drawPhotoFrame = (b64, x, y, w, h, label) => {
          doc.setFillColor(255, 255, 255);
          doc.roundedRect(x, y, w, h, 2.5, 2.5, "F");
          doc.setDrawColor(border[0], border[1], border[2]);
          doc.setLineWidth(0.35);
          doc.roundedRect(x, y, w, h, 2.5, 2.5, "S");

          const wellY = y + pad;
          const wellH = Math.max(20, h - pad * 2 - labelH);
          const wellW = w - pad * 2;
          doc.setFillColor(soft[0], soft[1], soft[2]);
          doc.roundedRect(x + pad, wellY, wellW, wellH, 1.5, 1.5, "F");

          try {
            addImageContain(
              doc,
              b64,
              x + pad + 1,
              wellY + 1,
              wellW - 2,
              wellH - 2
            );
          } catch {
            doc.setFontSize(8);
            doc.setTextColor(muted[0], muted[1], muted[2]);
            doc.text("Unavailable", x + pad + 10, wellY + wellH / 2);
          }

          doc.setFontSize(7.5);
          doc.setFont("helvetica", "bold");
          doc.setTextColor(muted[0], muted[1], muted[2]);
          doc.text(label, x + pad, y + h - 1.5);
        };

        doc.setFont("helvetica", "bold");
        doc.setFontSize(9.5);
        doc.setTextColor(brand[0], brand[1], brand[2]);
        ensureSpace(12);
        doc.text(`IMAGES (${count})`, margin, curY);
        curY += 6;

        // Layout fills the page: leftover single image goes full-width + uses remaining height
        let i = 0;
        while (i < count) {
          const left = count - i;
          let avail = pageBottom - curY;
          if (avail < minCellH) {
            newPage();
            avail = pageBottom - curY;
          }

          if (left === 1) {
            // One image left → full width, stretch to cover remaining page
            const h = Math.max(minCellH, avail - 1);
            drawPhotoFrame(
              imageBase64List[i],
              margin,
              curY,
              contentW,
              h,
              `Image ${i + 1}`
            );
            curY += h + rowGap;
            i += 1;
            continue;
          }

          // Two-up row; if these are the last two, grow height to fill the page
          const cellW = (contentW - colGap) / 2;
          const lastPair = left === 2;
          let cellH = lastPair
            ? Math.max(minCellH, avail - 1)
            : Math.min(110, Math.max(minCellH, (avail - rowGap) / 2));

          if (avail < cellH) {
            newPage();
            continue;
          }

          drawPhotoFrame(
            imageBase64List[i],
            margin,
            curY,
            cellW,
            cellH,
            `Image ${i + 1}`
          );
          drawPhotoFrame(
            imageBase64List[i + 1],
            margin + cellW + colGap,
            curY,
            cellW,
            cellH,
            `Image ${i + 2}`
          );
          curY += cellH + rowGap;
          i += 2;
        }
      }
    }

    addFooter();
    if (output === "doc") return doc;
    if (output === "blob") return doc.output("blob");
    const fileSku = String(
      product.slug || product.sku || product.productCode || product.id || "product"
    ).replace(/[^\w.-]+/g, "_");
    const suffix = units.length > 1 ? `_${units.length}Variants` : "";
    doc.save(`${fileSku}_Photo_Catalogue${suffix}.pdf`);
    return true;
  } catch (err) {
    console.error("Failed to generate photo catalogue PDF", err);
    return false;
  }
};

const downloadProductCSV = (product) => {
  const images = collectProductImages(product);
  const specs = product.specs || {};
  const features = Array.isArray(product.features) ? product.features : [];
  const attributes = Array.isArray(product.attributes) ? product.attributes : [];
  const { profit, percentage } = calculateMargin(
    product.dropshipPrice,
    product.suggestedRetailPrice
  );
  const escapeCsv = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;
  const headers = [
    "SKU",
    "Product Code",
    "Product Name",
    "Title",
    "Brand",
    "Category",
    "Dropship Price (INR)",
    "Suggested MSRP (INR)",
    "Profit Margin (INR)",
    "Margin Percentage (%)",
    "Stock Status",
    "Inventory Count",
    "HSN Code",
    "GST Rate",
    "Fragile",
    "Dimensions",
    "Volumetric Weight",
    "Weight",
    "Material",
    "Origin",
    "Dispatch Turnaround",
    "Warranty",
    "Description",
    "Features",
    "Attributes",
    "Primary Image",
    "All Image URLs",
    "Image Count"
  ];
  const values = [
    escapeCsv(product.sku),
    escapeCsv(product.productCode),
    escapeCsv(product.name),
    escapeCsv(product.title),
    escapeCsv(product.brand),
    escapeCsv(
      typeof product.category === "object" ? product.category?.name : product.category
    ),
    Number(product.dropshipPrice || 0).toFixed(2),
    Number(product.suggestedRetailPrice || 0).toFixed(2),
    profit.toFixed(2),
    String(percentage),
    escapeCsv(product.stockStatus),
    product.stock != null ? String(product.stock) : "",
    escapeCsv(product.hsnCode),
    product.gstRate != null ? String(product.gstRate) : "",
    product.isFragile === true ? "Yes" : product.isFragile === false ? "No" : "",
    escapeCsv(specs.dimensions),
    escapeCsv(
      buildLogisticsRows(specs).find((r) => r.key === "volumetricWeight")?.value || ""
    ),
    escapeCsv(specs.weight),
    escapeCsv(specs.material),
    escapeCsv(specs.origin),
    escapeCsv(specs.fulfillmentTime),
    escapeCsv(specs.warranty),
    escapeCsv(product.description),
    escapeCsv(features.join(" | ")),
    escapeCsv(attributes.map((a) => `${a.key}: ${a.value}`).join(" | ")),
    escapeCsv(product.thumbnail || images[0] || ""),
    escapeCsv(images.join("; ")),
    String(images.length)
  ];
  const csvContent =
    "data:text/csv;charset=utf-8," + [headers.join(","), values.join(",")].join("\n");
  const encodedUri = encodeURI(csvContent);
  const link = document.createElement("a");
  link.setAttribute("href", encodedUri);
  link.setAttribute("download", `${product.sku || "product"}_catalogue.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const downloadProductJSON = (product) => {
  const images = collectProductImages(product);
  const payload = {
    ...product,
    images,
    thumbnail: product.thumbnail || images[0] || null,
    imageCount: images.length,
    exportedAt: new Date().toISOString()
  };
  const dataStr =
    "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2));
  const link = document.createElement("a");
  link.setAttribute("href", dataStr);
  link.setAttribute("download", `${product.sku || "product"}_catalogue.json`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
};

const downloadProductText = (product) => {
  const images = collectProductImages(product);
  const specs = product.specs || {};
  const features = Array.isArray(product.features) ? product.features : [];
  const attributes = Array.isArray(product.attributes) ? product.attributes : [];
  const { profit, percentage } = calculateMargin(
    product.dropshipPrice,
    product.suggestedRetailPrice
  );
  const lines = [
    "PRODUCT CATALOGUE SHEET",
    "=============================================",
    `Product Name: ${product.name || ""}`,
    product.title && product.title !== product.name ? `Title: ${product.title}` : null,
    `SKU: ${product.sku || ""}`,
    product.productCode ? `Product Code: ${product.productCode}` : null,
    product.brand ? `Brand: ${product.brand}` : null,
    product.category
      ? `Category: ${typeof product.category === "object" ? product.category?.name : product.category}`
      : null,
    product.stockStatus
      ? `Status: ${String(product.stockStatus).toUpperCase()}${product.stock != null ? ` (${product.stock} units)` : ""}`
      : null,
    "",
    "PRICING",
    "---------------------------------------------",
    `Dropship Price: ₹${Number(product.dropshipPrice || 0).toFixed(2)}`,
    product.suggestedRetailPrice
      ? `Suggested MSRP: ₹${Number(product.suggestedRetailPrice).toFixed(2)}`
      : null,
    product.suggestedRetailPrice
      ? `Est. Margin: +₹${profit.toFixed(2)} (${percentage}%)`
      : null,
    "",
    product.description ? "DESCRIPTION" : null,
    product.description ? "---------------------------------------------" : null,
    product.description || null,
    product.description ? "" : null,
    features.length ? "FEATURES" : null,
    features.length ? "---------------------------------------------" : null,
    ...features.map((f) => `* ${f}`),
    features.length ? "" : null,
    "SPECIFICATIONS",
    "---------------------------------------------",
    specs.dimensions ? `Dimensions: ${specs.dimensions}` : null,
    specs.weight ? `Weight: ${specs.weight}` : null,
    specs.material ? `Material: ${specs.material}` : null,
    specs.origin ? `Origin: ${specs.origin}` : null,
    specs.fulfillmentTime ? `Dispatch: ${specs.fulfillmentTime}` : null,
    specs.warranty ? `Warranty: ${specs.warranty}` : null,
    product.hsnCode ? `HSN: ${product.hsnCode}` : null,
    product.gstRate != null ? `GST: ${product.gstRate}%` : null,
    product.isFragile === true
      ? "Fragile: Yes"
      : product.isFragile === false
        ? "Fragile: No"
        : null,
    ...attributes.map((a) => `${a.key}: ${a.value}`),
    "",
    `IMAGES (${images.length})`,
    "---------------------------------------------",
    ...images.map((img, i) => `Image ${i + 1}: ${img}`),
    "============================================="
  ].filter((line) => line != null);

  const blob = new Blob([lines.join("\n")], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${product.sku || "product"}_catalogue.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

const downloadAllProductImages = async (product) => {
  const images = collectProductImages(product);
  let count = 0;
  for (let i = 0; i < images.length; i++) {
    const success = await downloadProductImage(
      images[i],
      `${product.sku || "product"}_image_${i + 1}`,
      null
    );
    if (success) count++;
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
  return count;
};

export {
  collectProductImages,
  downloadAllProductImages,
  downloadOrderCSV,
  downloadOrderPDF,
  downloadProductCSV,
  downloadProductImage,
  downloadProductJSON,
  downloadProductPDF,
  downloadProductPhotoPDF,
  downloadProductText,
  getBase64ImageFromUrl
};
