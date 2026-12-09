/**
 * Client-side address checks — keep rules aligned with backend:
 * `backend/offerWaleBaba/utils/addressValidation.js`
 *
 * Customer form:
 *   addressLine1* = House No. / Flat No. / Building Name
 *   addressLine2* = Street / Road / Colony / Area / Village (system-wide mandatory)
 * Legacy houseNumber / building / floor / area are optional.
 *
 * Shiprocket / Shipmozo street composition:
 *   line1 = houseNumber, building, floor, addressLine1
 *   line2 = addressLine2, area, landmark
 * Combined length must be ≤ MAX_COURIER_COMBINED_STREET_CHARS (190).
 */

/** Combined Line1+Line2 (no spaces) minimum — mirrors backend. */
export const ADDRESS_LINE1_MIN_LEN = 10;
/** Per-line minimum length for Address Line 1 / 2 fields. */
export const ADDRESS_LINE_FIELD_MIN_LEN = 3;
/** Per form addressLine field; courier combined cap is the hard shipping limit. */
export const ADDRESS_LINE_MAX_LEN = 200;
export const MAX_COURIER_COMBINED_STREET_CHARS = 190;
/** Align with backend MAX_FULL_NAME_LEN / Shipmozo consignee name cap (50). */
export const MAX_FULL_NAME_LEN = 50;
/** First / optional middle / optional last. */
export const MAX_FULL_NAME_WORDS = 3;

const PERSON_NAME_WORD_RE = /^[A-Za-z]+$/;

function trim(value) {
  if (value == null) return "";
  return String(value).trim();
}

/**
 * While typing: English letters + spaces only; hard-cap at MAX_FULL_NAME_WORDS.
 * Allows a trailing space after word 1 or 2 so the next name can be typed;
 * after 3 words, no further space / characters.
 */
export function sanitizeFullNameTyping(raw) {
  let s = String(raw ?? "")
    .replace(/[^A-Za-z\s]/g, "")
    .replace(/^\s+/, "")
    .replace(/\s{2,}/g, " ");

  const endsWithSpace = /\s$/.test(s);
  const words = s.trim().split(/\s+/).filter(Boolean);

  if (words.length > MAX_FULL_NAME_WORDS) {
    s = words.slice(0, MAX_FULL_NAME_WORDS).join(" ");
  } else if (words.length === MAX_FULL_NAME_WORDS) {
    // 3 words complete — do not allow a trailing space (blocks starting a 4th word).
    s = words.join(" ");
  } else if (endsWithSpace && words.length > 0 && words.length < MAX_FULL_NAME_WORDS) {
    s = `${words.join(" ")} `;
  } else {
    s = words.join(" ");
  }

  return s.slice(0, MAX_FULL_NAME_LEN);
}

/**
 * @returns {string | null} error message for UI, or null if OK
 */
export function validateFullNameClient(fullName) {
  const name = trim(fullName).replace(/\s+/g, " ");
  if (!name) return "Full Name is required";
  if (name.length < 2) return "Full name must be at least 2 characters.";
  if (name.length > MAX_FULL_NAME_LEN) {
    return `Full name is too long (max ${MAX_FULL_NAME_LEN} characters). Enter only the recipient's name — put address and phone in their own fields.`;
  }
  const words = name.split(" ").filter(Boolean);
  if (words.length > MAX_FULL_NAME_WORDS) {
    return `Enter at most ${MAX_FULL_NAME_WORDS} words (first, middle, last name).`;
  }
  for (const w of words) {
    if (!PERSON_NAME_WORD_RE.test(w)) {
      return "Name can only use English letters (A–Z). No numbers or special characters.";
    }
  }
  return null;
}

/**
 * Same composition as Shiprocket / Shipmozo push payloads.
 * City / state / pincode / country are NOT included.
 */
export function buildCourierStreetLines(addr = {}) {
  const line1 = [addr.houseNumber, addr.building, addr.floor, addr.addressLine1]
    .map(trim)
    .filter(Boolean)
    .join(", ");
  const line2 = [addr.addressLine2, addr.area, addr.landmark]
    .map(trim)
    .filter(Boolean)
    .join(", ");
  return {
    line1,
    line2,
    combinedLength: line1.length + line2.length,
  };
}

/**
 * @returns {{ combinedLength: number, max: number, remaining: number, overLimit: boolean }}
 */
export function getCourierStreetUsage(addr = {}) {
  const { combinedLength } = buildCourierStreetLines(addr);
  const max = MAX_COURIER_COMBINED_STREET_CHARS;
  return {
    combinedLength,
    max,
    remaining: Math.max(0, max - combinedLength),
    overLimit: combinedLength > max,
  };
}

/**
 * @returns {string | null} error message for UI, or null if OK
 */
export function validateCourierStreetClient(addr = {}) {
  const usage = getCourierStreetUsage(addr);
  if (usage.overLimit) {
    return `Address too long for courier (${usage.combinedLength}/${usage.max}). Shorten street details.`;
  }
  return null;
}

/**
 * @returns {string | null} error message for UI, or null if OK
 */
export function validateStreetLinesClient(addressLine1, addressLine2) {
  const line1 = trim(addressLine1);
  const line2 = trim(addressLine2);
  const combined = (line1 + line2).replace(/\s/g, "");

  if (!line1) {
    return "Address Line 1 (House No. / Flat No. / Building Name) is required.";
  }
  if (line1.length < ADDRESS_LINE_FIELD_MIN_LEN) {
    return `Address Line 1 must be at least ${ADDRESS_LINE_FIELD_MIN_LEN} characters.`;
  }
  if (!line2) {
    return "Address Line 2 (Street / Road / Colony / Area / Village) is required.";
  }
  if (line2.length < ADDRESS_LINE_FIELD_MIN_LEN) {
    return `Address Line 2 must be at least ${ADDRESS_LINE_FIELD_MIN_LEN} characters.`;
  }
  if (line1.length > ADDRESS_LINE_MAX_LEN || line2.length > ADDRESS_LINE_MAX_LEN) {
    return `Each address line must be at most ${ADDRESS_LINE_MAX_LEN} characters.`;
  }
  if (combined.length < ADDRESS_LINE1_MIN_LEN) {
    return `Please enter complete address details (at least ${ADDRESS_LINE1_MIN_LEN} characters across Address Line 1 and 2).`;
  }
  return null;
}

/**
 * @param {object} form — same shape as AddressFormModal EMPTY_FORM + filled fields
 * @returns {{ ok: true } | { ok: false, message: string }}
 */
export function validateAddressFormStep2(form) {
  if (trim(form.landmark) && trim(form.landmark).length > 150) {
    return { ok: false, message: "Landmark must be at most 150 characters." };
  }
  if (!trim(form.city)) {
    return { ok: false, message: "City / District is required." };
  }
  if (!trim(form.state)) {
    return { ok: false, message: "State is required." };
  }
  const streetErr = validateStreetLinesClient(form.addressLine1, form.addressLine2);
  if (streetErr) {
    return { ok: false, message: streetErr };
  }
  const courierErr = validateCourierStreetClient(form);
  if (courierErr) {
    return { ok: false, message: courierErr };
  }
  return { ok: true };
}
