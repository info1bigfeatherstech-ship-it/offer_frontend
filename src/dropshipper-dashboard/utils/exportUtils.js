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
      const url = v.url || v.secure_url || v.src;
      if (typeof url === "string" && url.trim()) out.push(url.trim());
    }
  };
  if (Array.isArray(product?.images)) product.images.forEach(push);
  push(product?.thumbnail);
  return Array.from(new Set(out));
}

/**
 * Draw image inside a box without stretching (letterbox / contain).
 */
function addImageContain(doc, base64, boxX, boxY, boxW, boxH) {
  if (!base64) return;
  try {
    const props = doc.getImageProperties(base64);
    const iw = Number(props?.width) || 0;
    const ih = Number(props?.height) || 0;
    if (!iw || !ih) {
      doc.addImage(base64, "JPEG", boxX, boxY, boxW, boxH);
      return;
    }
    const scale = Math.min(boxW / iw, boxH / ih);
    const w = iw * scale;
    const h = ih * scale;
    const x = boxX + (boxW - w) / 2;
    const y = boxY + (boxH - h) / 2;
    const fmt = String(props.fileType || "JPEG").toUpperCase() === "PNG" ? "PNG" : "JPEG";
    doc.addImage(base64, fmt, x, y, w, h);
  } catch (e) {
    console.warn("addImageContain failed", e);
  }
}

const downloadProductImage = async (imageUrl, filename, fallbackUrl = null) => {
  const safeFilename = `${filename.replace(/[^a-zA-Z0-9_-]/g, "_")}.jpg`;
  const attemptDownload = async (url) => {
    try {
      const response = await fetch(url, { mode: "cors" });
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
  const success = await attemptDownload(imageUrl);
  if (success) return true;
  if (fallbackUrl && fallbackUrl !== imageUrl) {
    const fallbackSuccess = await attemptDownload(fallbackUrl);
    if (fallbackSuccess) return true;
  }
  return false;
};
const getBase64ImageFromUrl = async (imageUrl, fallbackUrl = null) => {
  const attemptFetch = async (url) => {
    try {
      const response = await fetch(url, { mode: "cors" });
      if (response.ok) {
        const blob = await response.blob();
        return await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => resolve(reader.result);
          reader.readAsDataURL(blob);
        });
      }
    } catch {
    }
    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || 600;
          canvas.height = img.naturalHeight || 600;
          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL("image/jpeg", 0.9));
            return;
          }
        } catch {
        }
        resolve(null);
      };
      img.onerror = () => resolve(null);
      img.src = url;
    });
  };
  const primaryResult = await attemptFetch(imageUrl);
  if (primaryResult) return primaryResult;
  if (fallbackUrl && fallbackUrl !== imageUrl) {
    return await attemptFetch(fallbackUrl);
  }
  return null;
};
const downloadProductPDF = async (product, options = { includePrice: false }) => {
  try {
    const doc = new jsPDF({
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

    const categoryName =
      typeof product.category === "object" && product.category !== null
        ? product.category?.name || ""
        : product.category || "";
    const title = String(product.title || product.name || "Product").trim();
    const sku = String(product.sku || product.productCode || "").trim();
    const images = collectProductImages(product);
    const specs = product.specs || {};
    const attributes = Array.isArray(product.attributes) ? product.attributes : [];
    const features = Array.isArray(product.features) ? product.features : [];

    // Preload gallery so we know what fits and avoid empty reserved slots
    const imageBase64List = [];
    for (let i = 0; i < images.length; i++) {
      const b64 = await getBase64ImageFromUrl(images[i]);
      if (b64) imageBase64List.push(b64);
    }
    const heroBase64 = imageBase64List[0] || null;

    let curY = 0;
    const addFooter = () => {
      doc.setDrawColor(border[0], border[1], border[2]);
      doc.setLineWidth(0.3);
      doc.line(margin, 285, pageW - margin, 285);
      doc.setFontSize(7.5);
      doc.setTextColor(muted[0], muted[1], muted[2]);
      doc.setFont("helvetica", "normal");
      doc.text(
        `Product Catalogue${sku ? `  ·  ${sku}` : ""}  ·  ${formatDateTime(new Date().toISOString())}`,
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
    const ensureSpace = (needed) => {
      if (curY + needed > pageBottom) newPage();
    };
    /** Write wrapped text line-by-line so long/short copy paginates cleanly. */
    const writeWrapped = (text, { fontSize = 8.5, color = muted, bold = false, gapAfter = 4 } = {}) => {
      doc.setFont("helvetica", bold ? "bold" : "normal");
      doc.setFontSize(fontSize);
      doc.setTextColor(color[0], color[1], color[2]);
      const lines = doc.splitTextToSize(String(text || "").trim(), contentW);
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
      doc.text(label, margin, curY);
      curY += 5;
    };

    // ── Header band ──
    doc.setFillColor(brand[0], brand[1], brand[2]);
    doc.rect(0, 0, pageW, 24, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text("PRODUCT CATALOGUE", margin, 11);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.text("Catalog sheet · live product data", margin, 18);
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
    if (product.brand) metaBits.push(`Brand: ${product.brand}`);
    if (product.stockStatus) {
      metaBits.push(
        product.stockStatus === "in_stock"
          ? `In stock${product.stock != null ? ` (${product.stock})` : ""}`
          : product.stockStatus === "low_stock"
            ? `Low stock${product.stock != null ? ` (${product.stock})` : ""}`
            : "Out of stock"
      );
    }
    if (imageBase64List.length) metaBits.push(`${imageBase64List.length} photos`);
    for (const bit of metaBits) {
      doc.text(bit, metaX, metaY);
      metaY += 4.2;
    }

    curY = Math.max(curY + heroH + 6, metaY + 4);

    if (options.includePrice && (product.dropshipPrice > 0 || product.suggestedRetailPrice > 0)) {
      ensureSpace(18);
      const { profit, percentage } = calculateMargin(
        product.dropshipPrice,
        product.suggestedRetailPrice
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
      if (product.suggestedRetailPrice > 0) {
        doc.text(`MARGIN ${percentage}%`, margin + 130, curY + 5);
      }
      doc.setFontSize(10);
      doc.setTextColor(accent[0], accent[1], accent[2]);
      doc.text(pdfMoney(product.dropshipPrice), margin + 5, curY + 11.5);
      doc.setTextColor(brand[0], brand[1], brand[2]);
      if (product.suggestedRetailPrice > 0) {
        doc.text(pdfMoney(product.suggestedRetailPrice), margin + 70, curY + 11.5);
        doc.setTextColor(16, 185, 129);
        doc.text(`+${pdfMoney(profit)}`, margin + 130, curY + 11.5);
      }
      curY += 19;
    }

    if (product.description && String(product.description).trim()) {
      sectionTitle("DESCRIPTION");
      writeWrapped(product.description, { fontSize: 8.5, color: muted, gapAfter: 5 });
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
      product.hsnCode ? ["HSN Code", String(product.hsnCode)] : null,
      product.gstRate != null && product.gstRate !== ""
        ? ["GST Rate", `${product.gstRate}%`]
        : null,
      product.isFragile === true
        ? ["Fragile", "Yes"]
        : product.isFragile === false
          ? ["Fragile", "No"]
          : null,
      product.brand ? ["Brand", String(product.brand)] : null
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
      const cellH = 52; // compact — avoids orphan heading + empty page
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

    addFooter();
    const fileSku = sku || product.id || "product";
    doc.save(`${fileSku}_Catalogue.pdf`);
    return true;
  } catch (err) {
    console.error("Failed to generate product PDF", err);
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
  downloadProductText,
  getBase64ImageFromUrl
};
