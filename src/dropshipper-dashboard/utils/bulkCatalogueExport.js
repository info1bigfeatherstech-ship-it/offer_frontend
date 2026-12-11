import JSZip from "jszip";
import { jsPDF } from "jspdf";
import {
  downloadProductPDF,
  downloadProductPhotoPDF
} from "./exportUtils";
import { formatDateTime } from "./formatters";

/** Soft cap per PDF part — keeps browser memory stable with image-heavy sheets. */
export const PRODUCTS_PER_PDF = 25;

/**
 * @typedef {'full'|'photo'} CataloguePdfType
 * @typedef {'selected'|'category'|'all'} CatalogueExportScope
 */

function sanitizeFilePart(value, fallback = "Catalog") {
  const cleaned = String(value || "")
    .trim()
    .replace(/[^\w.\- ]+/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
  return cleaned.slice(0, 80) || fallback;
}

function productCategoryName(product) {
  if (!product) return "Uncategorized";
  if (typeof product.category === "object" && product.category !== null) {
    return (
      String(product.category?.name || product.category?.slug || "").trim() ||
      "Uncategorized"
    );
  }
  return String(product.category || "").trim() || "Uncategorized";
}

function chunkArray(items, size) {
  const out = [];
  const n = Math.max(1, Number(size) || PRODUCTS_PER_PDF);
  for (let i = 0; i < items.length; i += n) {
    out.push(items.slice(i, i + n));
  }
  return out;
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Delay revoke so browsers finish the download handoff
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

function assertNotAborted(signal) {
  if (signal?.aborted) {
    const err = new Error("Export cancelled");
    err.code = "EXPORT_CANCELLED";
    throw err;
  }
}

function addPartCoverPage(doc, {
  title,
  subtitle,
  partIndex,
  partTotal,
  productCount,
  rangeLabel,
  pdfType
}) {
  const brand = pdfType === "photo" ? [10, 17, 40] : [15, 23, 42];
  const muted = [100, 116, 139];
  const gold = [247, 162, 33];
  const margin = 14;

  doc.setFillColor(brand[0], brand[1], brand[2]);
  doc.rect(0, 0, 210, 297, "F");
  if (pdfType === "photo") {
    doc.setFillColor(gold[0], gold[1], gold[2]);
    doc.rect(0, 72, 210, 2, "F");
  }

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(
    pdfType === "photo" ? "PHOTO CATALOGUE" : "PRODUCT CATALOGUE",
    margin,
    40
  );

  doc.setFontSize(22);
  const titleLines = doc.splitTextToSize(String(title || "Catalog"), 180);
  doc.text(titleLines.slice(0, 3), margin, 58);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  if (subtitle) {
    doc.text(String(subtitle), margin, 78);
  }

  doc.setFontSize(12);
  doc.text(
    partTotal > 1
      ? `Part ${partIndex} of ${partTotal}`
      : "Single PDF part",
    margin,
    100
  );
  doc.setFontSize(10);
  doc.text(
    [
      `${productCount} product${productCount === 1 ? "" : "s"}`,
      rangeLabel || null,
      "Variants included when listed for dropship"
    ]
      .filter(Boolean)
      .join("  ·  "),
    margin,
    110
  );

  doc.setFontSize(8.5);
  doc.setTextColor(200, 210, 220);
  doc.text(`Generated ${formatDateTime(new Date().toISOString())}`, margin, 280);
}

/**
 * Build one multi-product PDF blob (with cover page).
 */
async function buildMultiProductPdfBlob(products, {
  pdfType,
  partIndex,
  partTotal,
  sectionTitle,
  footerLabel,
  signal,
  onProductProgress
}) {
  assertNotAborted(signal);
  if (!products.length) return null;

  const doc = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4"
  });

  const startIdx =
    (partIndex - 1) * PRODUCTS_PER_PDF + 1;
  const endIdx = startIdx + products.length - 1;
  addPartCoverPage(doc, {
    title: sectionTitle,
    subtitle:
      pdfType === "photo"
        ? "Name · Product code · Images"
        : "Full content · Specs · Images",
    partIndex,
    partTotal,
    productCount: products.length,
    rangeLabel: `Products ${startIdx}–${endIdx}`,
    pdfType
  });

  let workingDoc = doc;
  let rendered = 0;
  const append = pdfType === "photo" ? downloadProductPhotoPDF : downloadProductPDF;

  for (let i = 0; i < products.length; i++) {
    assertNotAborted(signal);
    onProductProgress?.(i + 1, products.length, products[i]);
    const result = await append(products[i], {
      includePrice: false,
      doc: workingDoc,
      startOnNewPage: true,
      output: "doc",
      footerLabel
    });
    if (!result) {
      console.warn(
        "Skipping product in catalogue PDF (render failed)",
        products[i]?.sku || products[i]?.id
      );
      continue;
    }
    workingDoc = result;
    rendered += 1;
  }

  if (!rendered) return null;
  return workingDoc.output("blob");
}

/**
 * Enrich list sequentially (stable for API rate limits).
 */
async function enrichProducts(products, enrichFn, { signal, onProgress } = {}) {
  const out = [];
  for (let i = 0; i < products.length; i++) {
    assertNotAborted(signal);
    onProgress?.(i + 1, products.length, products[i]);
    try {
      const enriched = await enrichFn(products[i]);
      if (enriched) out.push(enriched);
    } catch (err) {
      console.warn("Enrich failed for catalogue export", products[i]?.id, err);
      // Still include raw product so PDF can show what we have
      out.push(products[i]);
    }
  }
  return out;
}

/**
 * Build PDF part files for one flat product list (already enriched).
 * @returns {Promise<Array<{ path: string, blob: Blob }>>}
 */
async function buildPartsForProductList(products, {
  pdfType,
  folderPrefix = "",
  fileStem,
  signal,
  onProgress
}) {
  const chunks = chunkArray(products, PRODUCTS_PER_PDF);
  const parts = [];
  const typeTag = pdfType === "photo" ? "Photo" : "Full";
  const footerLabel =
    pdfType === "photo" ? "Photo Catalogue" : "Product Catalogue";

  for (let c = 0; c < chunks.length; c++) {
    assertNotAborted(signal);
    const partIndex = c + 1;
    const partTotal = chunks.length;
    onProgress?.({
      phase: "pdf",
      partIndex,
      partTotal,
      message: `Building PDF part ${partIndex} of ${partTotal}…`
    });

    const blob = await buildMultiProductPdfBlob(chunks[c], {
      pdfType,
      partIndex,
      partTotal,
      sectionTitle: fileStem,
      footerLabel: `${footerLabel} · ${fileStem}`,
      signal,
      onProductProgress: (cur, total, product) => {
        onProgress?.({
          phase: "pdf",
          partIndex,
          partTotal,
          productIndex: cur,
          productTotal: total,
          message: `Part ${partIndex}/${partTotal}: product ${cur}/${total} (${product?.sku || product?.name || "…" })`
        });
      }
    });

    if (!blob) continue;

    const partSuffix =
      partTotal > 1
        ? `_Part${partIndex}_of_${partTotal}_Products${(partIndex - 1) * PRODUCTS_PER_PDF + 1}-${(partIndex - 1) * PRODUCTS_PER_PDF + chunks[c].length}`
        : "";
    const filename = `${sanitizeFilePart(fileStem)}_${typeTag}_Catalogue${partSuffix}.pdf`;
    const path = folderPrefix
      ? `${sanitizeFilePart(folderPrefix)}/${filename}`
      : filename;
    parts.push({ path, blob });
  }

  return parts;
}

/**
 * Production catalogue export:
 * - ≤1 part and no category folders → single PDF download
 * - otherwise → one ZIP (category folders when scope=all)
 *
 * @param {object} options
 * @param {CatalogueExportScope} options.scope
 * @param {CataloguePdfType} options.pdfType
 * @param {object[]} options.products - resolved product list for the scope
 * @param {function} options.enrichProduct
 * @param {string} [options.categoryName]
 * @param {AbortSignal} [options.signal]
 * @param {function} [options.onProgress]
 */
export async function exportCatalogueBundle(options = {}) {
  const {
    scope = "selected",
    pdfType = "full",
    products = [],
    enrichProduct,
    categoryName = "",
    signal,
    onProgress
  } = options;

  if (!Array.isArray(products) || products.length === 0) {
    const err = new Error("No products to export.");
    err.code = "EXPORT_EMPTY";
    throw err;
  }
  if (typeof enrichProduct !== "function") {
    throw new Error("enrichProduct is required");
  }

  assertNotAborted(signal);

  onProgress?.({
    phase: "enrich",
    current: 0,
    total: products.length,
    message: `Preparing ${products.length} products…`
  });

  const enriched = await enrichProducts(products, enrichProduct, {
    signal,
    onProgress: (current, total, product) => {
      onProgress?.({
        phase: "enrich",
        current,
        total,
        message: `Loading product ${current} of ${total}: ${product?.name || product?.sku || ""}`
      });
    }
  });

  if (!enriched.length) {
    const err = new Error("Could not prepare any products for export.");
    err.code = "EXPORT_EMPTY";
    throw err;
  }

  const typeTag = pdfType === "photo" ? "Photo" : "Full";
  const stamp = new Date().toISOString().slice(0, 10);
  /** @type {Array<{ path: string, blob: Blob }>} */
  let files = [];

  if (scope === "all") {
    // Category folders inside ZIP
    const byCat = new Map();
    for (const p of enriched) {
      const cat = productCategoryName(p);
      if (!byCat.has(cat)) byCat.set(cat, []);
      byCat.get(cat).push(p);
    }
    const catNames = Array.from(byCat.keys()).sort((a, b) =>
      a.localeCompare(b)
    );
    for (let ci = 0; ci < catNames.length; ci++) {
      assertNotAborted(signal);
      const cat = catNames[ci];
      onProgress?.({
        phase: "pdf",
        message: `Category ${ci + 1}/${catNames.length}: ${cat}`
      });
      const catFiles = await buildPartsForProductList(byCat.get(cat), {
        pdfType,
        folderPrefix: cat,
        fileStem: cat,
        signal,
        onProgress
      });
      files = files.concat(catFiles);
    }
  } else {
    const stem =
      scope === "category" && categoryName
        ? categoryName
        : scope === "selected"
          ? `Selected_${enriched.length}`
          : "Catalog";
    files = await buildPartsForProductList(enriched, {
      pdfType,
      folderPrefix: "",
      fileStem: stem,
      signal,
      onProgress
    });
  }

  if (!files.length) {
    const err = new Error("PDF generation produced no files.");
    err.code = "EXPORT_EMPTY";
    throw err;
  }

  // Single PDF when only one file and not forced into multi-category zip layout
  const forceZip = scope === "all" || files.length > 1;

  if (!forceZip) {
    onProgress?.({
      phase: "download",
      message: "Downloading PDF…"
    });
    triggerDownload(files[0].blob, files[0].path.split("/").pop());
    return {
      mode: "pdf",
      fileCount: 1,
      productCount: enriched.length,
      filename: files[0].path.split("/").pop()
    };
  }

  onProgress?.({
    phase: "zip",
    message: `Packing ${files.length} PDF files into ZIP…`
  });

  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.path, file.blob);
  }

  // README so users understand Part naming without counting
  const readme = [
    "Dropship Catalogue Export",
    "=========================",
    `Generated: ${formatDateTime(new Date().toISOString())}`,
    `Type: ${typeTag}`,
    `Scope: ${scope}`,
    `Products: ${enriched.length}`,
    `PDF parts: ${files.length}`,
    "",
    `Each PDF part holds up to ${PRODUCTS_PER_PDF} products (all dropship variants included).`,
    "Part filenames include the product range, e.g. Part1_of_3_Products1-25.",
    scope === "all"
      ? "Folders are named by category."
      : "",
    "",
    "Files:"
  ]
    .concat(files.map((f) => ` - ${f.path}`))
    .filter(Boolean)
    .join("\n");

  zip.file("README.txt", readme);

  assertNotAborted(signal);
  const zipBlob = await zip.generateAsync(
    { type: "blob", compression: "DEFLATE", compressionOptions: { level: 6 } },
    (meta) => {
      onProgress?.({
        phase: "zip",
        message: `Compressing ZIP… ${Math.round(meta.percent || 0)}%`
      });
    }
  );

  const zipName =
    scope === "all"
      ? `Catalog_All_Categories_${typeTag}_${stamp}.zip`
      : scope === "category"
        ? `Catalog_${sanitizeFilePart(categoryName || "Category")}_${typeTag}_${stamp}.zip`
        : `Catalog_Selected_${enriched.length}_${typeTag}_${stamp}.zip`;

  onProgress?.({ phase: "download", message: `Downloading ${zipName}…` });
  triggerDownload(zipBlob, zipName);

  return {
    mode: "zip",
    fileCount: files.length,
    productCount: enriched.length,
    filename: zipName
  };
}

export {
  productCategoryName,
  sanitizeFilePart,
  chunkArray,
  triggerDownload
};
