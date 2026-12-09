/**
 * Shipping weight helpers for dropshipper catalog UI (JS only).
 * Dimensions string examples: "19 x 7 x 7 cm", "30×20×5"
 * Weight string examples: "0.3 kg", "300 g"
 *
 * Volumetric (India courier): (L × W × H) / 5000 → kg when dims are in cm.
 * Display-only — does not persist values.
 */

export const VOLUMETRIC_DIVISOR_CM_TO_KG = 5000;

/** True when value is meaningful for a logistics row (not empty / dash placeholder). */
export const hasDisplayValue = (value) => {
  if (value == null) return false;
  const s = String(value).trim();
  if (!s) return false;
  const normalized = s.toLowerCase();
  // Any dash-only placeholder: -, –, —, −, etc.
  if (/^[\-–—−‒―]+$/u.test(s)) return false;
  if (
    normalized === "n/a" ||
    normalized === "na" ||
    normalized === "null" ||
    normalized === "undefined" ||
    normalized === "none"
  ) {
    return false;
  }
  return true;
};

/** Coerce API/spec placeholders to null so empty rows are never built. */
export const sanitizeSpecValue = (value) => {
  if (!hasDisplayValue(value)) return null;
  return String(value).trim();
};

export const parsePositiveNumber = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
};

/**
 * @param {unknown} dimensionsStr
 * @returns {{ length: number, width: number, height: number } | null}
 */
export const parseDimensionsCm = (dimensionsStr) => {
  if (!hasDisplayValue(dimensionsStr)) return null;
  const cleaned = String(dimensionsStr)
    .replace(/cm\.?/gi, " ")
    .replace(/,/g, " ")
    .trim();
  const parts = cleaned
    .split(/\s*[x×*/]\s*/i)
    .map((part) => parseFloat(String(part).trim()))
    .filter((n) => Number.isFinite(n) && n > 0);
  if (parts.length < 3) return null;
  return { length: parts[0], width: parts[1], height: parts[2] };
};

/**
 * @param {unknown} weightStr
 * @returns {number|null} weight in kg
 */
export const parseWeightToKg = (weightStr) => {
  if (!hasDisplayValue(weightStr)) return null;
  const s = String(weightStr).trim().toLowerCase();
  const n = parseFloat(s);
  if (!Number.isFinite(n) || n <= 0) return null;
  if (/\bg\b/.test(s) && !/\bkg\b/.test(s)) return n / 1000;
  return n;
};

export const calculateVolumetricWeightKg = (
  lengthCm,
  widthCm,
  heightCm,
  divisor = VOLUMETRIC_DIVISOR_CM_TO_KG
) => {
  const length = parsePositiveNumber(lengthCm);
  const width = parsePositiveNumber(widthCm);
  const height = parsePositiveNumber(heightCm);
  const d = Number(divisor);
  if (length == null || width == null || height == null) return null;
  if (!Number.isFinite(d) || d <= 0) return null;
  return (length * width * height) / d;
};

export const formatWeightKg = (value, digits = 3) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return String(Number(n.toFixed(digits)));
};

/**
 * Build logistics rows; omit empty/placeholder values.
 * Inserts Volumetric Weight after Parcel Dimensions when dims are parseable.
 *
 * @param {object|null|undefined} specs
 * @returns {Array<{ key: string, label: string, value: string, icon?: 'truck'|'box'|'shield', emphasize?: boolean }>}
 */
export const buildLogisticsRows = (specs = {}) => {
  const rows = [];
  const push = (key, label, value, extra = {}) => {
    const cleaned = sanitizeSpecValue(value);
    if (cleaned == null) return;
    rows.push({ key, label, value: cleaned, ...extra });
  };

  push("fulfillmentTime", "Dispatch Turnaround", specs?.fulfillmentTime, { icon: "truck" });
  push("origin", "Fulfillment Origin Hub", specs?.origin, { icon: "box" });
  push("dimensions", "Parcel Dimensions", specs?.dimensions);

  const fromNums =
    parsePositiveNumber(specs?.lengthCm) != null &&
    parsePositiveNumber(specs?.widthCm) != null &&
    parsePositiveNumber(specs?.heightCm) != null
      ? {
          length: parsePositiveNumber(specs.lengthCm),
          width: parsePositiveNumber(specs.widthCm),
          height: parsePositiveNumber(specs.heightCm),
        }
      : null;
  const dims = fromNums || parseDimensionsCm(specs?.dimensions);

  if (dims) {
    const volumetricKg = calculateVolumetricWeightKg(dims.length, dims.width, dims.height);
    if (volumetricKg != null) {
      const label = formatWeightKg(volumetricKg);
      if (label != null) {
        push("volumetricWeight", "Volumetric Weight", `${label} kg`);
      }
    }
  }

  push("weight", "Gross Weight", specs?.weight);
  push("material", "Material Composition", specs?.material);
  push("warranty", "Supplier Warranty", specs?.warranty, { icon: "shield", emphasize: true });

  return rows;
};
